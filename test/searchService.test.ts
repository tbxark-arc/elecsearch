import { describe, expect, it } from 'vitest'
import { SearchService } from '../src/main/search/SearchService.js'
import type { BrowserManager } from '../src/main/browser/BrowserManager.js'
import type { BrowserWindow } from 'electron'

function createMockBrowserManager(results: Array<{ title: string; url: string; snippet: string }>): BrowserManager {
  let callCount = 0
  return {
    loadUrl: async () => ({}) as BrowserWindow,
    waitForSelector: async () => {},
    extractText: async () => 'results',
    evaluate: async (_win, script) => {
      callCount++
      return results as unknown[] as never
    },
    destroy: async () => {}
  } as unknown as BrowserManager
}

describe('SearchService', () => {
  it('returns unsupported_engine for unknown engine', async () => {
    const service = new SearchService(createMockBrowserManager([]))
    const result = await service.search({
      query: 'x',
      engine: 'duckduckgo',
      count: 5,
      safeSearch: true
    })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.code).toBe('unsupported_engine')
    }
  })

  it('returns invalid_count when count exceeds engine max', async () => {
    const service = new SearchService(createMockBrowserManager([]))
    const result = await service.search({
      query: 'x',
      engine: 'google',
      count: 100,
      safeSearch: true
    })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.code).toBe('invalid_count')
    }
  })
})
