import type { BrowserManager } from '../browser/BrowserManager.js'
import type {
  SearchErrorResponse,
  SearchMeta,
  SearchParams,
  SearchResponse,
  SearchResult,
  RetryOptions
} from '../types.js'
import { FALLBACK_CHAIN, getAdapter } from './adapters.js'

export class SearchService {
  private browser: BrowserManager
  private proxy?: string | null

  constructor(browser: BrowserManager, proxy?: string | null) {
    this.browser = browser
    this.proxy = proxy
  }

  async search(
    params: SearchParams,
    retryOptions: RetryOptions = {}
  ): Promise<SearchResponse | SearchErrorResponse> {
    const start = Date.now()
    const fallbackEngines = retryOptions.fallbackEngines ?? FALLBACK_CHAIN[params.engine] ?? []
    const enginesToTry = [params.engine, ...fallbackEngines]

    let lastError: SearchErrorResponse | null = null

    for (const engineId of enginesToTry) {
      const adapter = getAdapter(engineId)
      if (!adapter) continue

      if (params.count < 1 || params.count > adapter.maxCount) {
        return {
          success: false,
          error: {
            code: 'invalid_count',
            message: `count must be between 1 and ${adapter.maxCount}`
          }
        }
      }

      if (params.freshness && !adapter.supportsFreshness) {
        // Silently ignore freshness on engines that do not support it
      }

      const searchUrl = adapter.buildUrl(params)

      try {
        const win = await this.browser.loadUrl({
          url: searchUrl,
          timeoutMs: retryOptions.timeoutMs ?? 30000,
          waitSelector: undefined,
          proxy: this.proxy
        })

        await adapter.waitForReady(this.browser, win)

        if (await adapter.detectBlock(this.browser, win)) {
          lastError = {
            success: false,
            error: {
              code: 'engine_blocked',
              message: `Search engine "${adapter.name}" returned a block/CAPTCHA page.`
            }
          }
          continue
        }

        const results = await adapter.extractResults(this.browser, win, params.count)
        const meta: SearchMeta = {
          query: params.query,
          engine: engineId,
          requestedCount: params.count,
          returnedCount: results.length,
          durationMs: Date.now() - start,
          searchUrl,
          fallbackEngine: engineId !== params.engine ? engineId : undefined
        }
        return { success: true, meta, results }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        if (message.toLowerCase().includes('timeout')) {
          lastError = {
            success: false,
            error: { code: 'timeout', message: `Request timed out: ${message}` }
          }
        } else {
          lastError = {
            success: false,
            error: { code: 'internal_error', message }
          }
        }
      }
    }

    return (
      lastError ?? {
        success: false,
        error: {
          code: 'unsupported_engine',
          message: `Engine "${params.engine}" is not supported and no fallback succeeded`
        }
      }
    )
  }
}
