import type { BrowserWindow } from 'electron'
import type { SearchParams, SearchResult } from '../types.js'
import type { BrowserManager } from '../browser/BrowserManager.js'

export interface SearchEngineAdapter {
  id: string
  name: string
  maxCount: number
  supportsFreshness: boolean
  buildUrl(params: SearchParams): string
  waitForReady(browser: BrowserManager, win: BrowserWindow): Promise<void>
  detectBlock(browser: BrowserManager, win: BrowserWindow): Promise<boolean>
  extractResults(browser: BrowserManager, win: BrowserWindow, count: number): Promise<SearchResult[]>
}

function extractHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

function buildFavicon(url: string): string {
  try {
    const u = new URL(url)
    return `${u.protocol}//${u.host}/favicon.ico`
  } catch {
    return ''
  }
}

function normalizeUrl(href: string): string {
  if (href.startsWith('/url?')) {
    try {
      const u = new URL(`https://www.google.com${href}`)
      const real = u.searchParams.get('url')
      if (real) return real
    } catch {
      // fall through
    }
  }
  return href
}

function freshnessToGoogleTbs(freshness?: string): string {
  switch (freshness) {
    case 'hour':
      return 'qdr:h'
    case 'day':
      return 'qdr:d'
    case 'week':
      return 'qdr:w'
    case 'month':
      return 'qdr:m'
    case 'year':
      return 'qdr:y'
    default:
      return ''
  }
}

function parsePublished(text: string): string | undefined {
  const match = text.match(/(\d{1,2}\s+(hours?|days?|weeks?|months?|years?)\s+ago|[A-Za-z]{3}\s+\d{1,2},?\s+\d{4})/)
  return match ? match[0] : undefined
}

export class GoogleAdapter implements SearchEngineAdapter {
  id = 'google'
  name = 'Google'
  maxCount = 20
  supportsFreshness = true

  buildUrl(params: SearchParams): string {
    const u = new URL('https://www.google.com/search')
    u.searchParams.set('q', params.query)
    u.searchParams.set('hl', params.region?.split('-')[0] || 'en')
    if (params.safeSearch) u.searchParams.set('safe', 'active')
    const tbs = freshnessToGoogleTbs(params.freshness)
    if (tbs) u.searchParams.set('tbs', tbs)
    return u.toString()
  }

  async waitForReady(browser: BrowserManager, win: BrowserWindow): Promise<void> {
    await browser.waitForSelector(win, '#search, #rso, #center_col', 12000)
  }

  async detectBlock(browser: BrowserManager, win: BrowserWindow): Promise<boolean> {
    const url = win.webContents.getURL()
    const title = win.webContents.getTitle().toLowerCase()
    if (url.includes('/sorry') || url.includes('recaptcha') || url.includes('unusualtraffic')) {
      return true
    }
    if (
      title.includes('captcha') ||
      title.includes('unusual traffic') ||
      title.includes('verification')
    ) {
      return true
    }
    const body = await browser.extractText(win)
    const lowered = body.toLowerCase()
    return (
      lowered.includes('unusual traffic') ||
      lowered.includes('captcha') ||
      lowered.includes('verify you are human')
    )
  }

  async extractResults(
    browser: BrowserManager,
    win: BrowserWindow,
    count: number
  ): Promise<SearchResult[]> {
    const script = `
      (function extract() {
        const containers =
          document.querySelectorAll('#search #rso .g, #rso > div, #search div[data-ved], div[data-header-feature="0"] + div > div')
        const results = []
        for (const el of containers) {
          const link = el.querySelector('a[href]:not([href^="#"])')
          const title = el.querySelector('h3')?.innerText?.trim()
          if (!link || !title) continue
          const snippetEl =
            el.querySelector('div[data-sncf]') ||
            el.querySelector('div.VwiC3b') ||
            el.querySelector('span:not(:has(*))') ||
            el.querySelector('div[style*="-webkit-line-clamp"]')
          const snippet = snippetEl?.innerText?.trim() || ''
          const siteName =
            el.querySelector('span.VuuXrf, div.y150Ub span')?.innerText?.trim() || ''
          const dateEl = el.querySelector('span.fgdwQy, span.MUxGbd, span')?.innerText?.trim() || ''
          results.push({
            title,
            url: link.href,
            snippet,
            siteName,
            publishedAt: dateEl
          })
        }
        return results
      })()
    `
    const raw = await browser.evaluate<Array<Pick<SearchResult, 'title' | 'url' | 'snippet' | 'siteName' | 'publishedAt'>>>(
      win,
      script
    )

    return raw
      .map((r, i) => ({
        rank: i + 1,
        title: r.title,
        url: normalizeUrl(r.url),
        snippet: r.snippet,
        siteName: r.siteName || extractHostname(r.url),
        favicon: buildFavicon(r.url),
        publishedAt: parsePublished(r.publishedAt || '')
      }))
      .filter((r) => r.title && r.url.startsWith('http'))
      .slice(0, count)
  }
}

export class BingAdapter implements SearchEngineAdapter {
  id = 'bing'
  name = 'Bing'
  maxCount = 20
  supportsFreshness = true

  buildUrl(params: SearchParams): string {
    const u = new URL('https://www.bing.com/search')
    u.searchParams.set('q', params.query)
    if (params.region) u.searchParams.set('setmkt', params.region)
    if (params.safeSearch) u.searchParams.set('adlt', 'strict')
    if (params.freshness) {
      const map: Record<string, string> = {
        hour: 'ex1:"ez1"',
        day: 'ex1:"ez2"',
        week: 'ex1:"ez3"',
        month: 'ex1:"ez4"',
        year: 'ex1:"ez5"'
      }
      const filter = map[params.freshness]
      if (filter) u.searchParams.set('filters', filter)
    }
    return u.toString()
  }

  async waitForReady(browser: BrowserManager, win: BrowserWindow): Promise<void> {
    await browser.waitForSelector(win, '#b_content, .b_results', 12000)
  }

  async detectBlock(browser: BrowserManager, win: BrowserWindow): Promise<boolean> {
    const url = win.webContents.getURL()
    const title = win.webContents.getTitle().toLowerCase()
    if (url.includes('/challenge') || title.includes('captcha')) return true
    const body = await browser.extractText(win)
    const lowered = body.toLowerCase()
    return lowered.includes('captcha') || lowered.includes('verify you are human')
  }

  async extractResults(
    browser: BrowserManager,
    win: BrowserWindow,
    count: number
  ): Promise<SearchResult[]> {
    const script = `
      Array.from(document.querySelectorAll('.b_algo')).map((el) => {
        const link = el.querySelector('a')
        const title = el.querySelector('h2 a')?.innerText?.trim() || link?.innerText?.trim()
        const url = link?.href
        const snippet =
          el.querySelector('.b_caption p')?.innerText?.trim() ||
          el.querySelector('p')?.innerText?.trim() ||
          ''
        const siteName = el.querySelector('.b_attribution cite')?.innerText?.trim() || ''
        const dateText = el.querySelector('.news_dt, .ftrB')?.innerText?.trim() || ''
        if (!url || !title) return null
        return { title, url, snippet, siteName, publishedAt: dateText }
      }).filter(Boolean)
    `
    const raw = await browser.evaluate<
      Array<Pick<SearchResult, 'title' | 'url' | 'snippet' | 'siteName' | 'publishedAt'>>
    >(win, script)
    return raw
      .map((r, i) => ({
        rank: i + 1,
        title: r.title,
        url: r.url,
        snippet: r.snippet,
        siteName: r.siteName || extractHostname(r.url),
        favicon: buildFavicon(r.url),
        publishedAt: parsePublished(r.publishedAt || '')
      }))
      .filter((r) => r.title && r.url.startsWith('http'))
      .slice(0, count)
  }
}

export class BaiduAdapter implements SearchEngineAdapter {
  id = 'baidu'
  name = 'Baidu'
  maxCount = 20
  supportsFreshness = false

  buildUrl(params: SearchParams): string {
    const u = new URL('https://www.baidu.com/s')
    u.searchParams.set('wd', params.query)
    if (params.safeSearch) u.searchParams.set('sf', '1')
    return u.toString()
  }

  async waitForReady(browser: BrowserManager, win: BrowserWindow): Promise<void> {
    await browser.waitForSelector(win, '#content_left, .result', 12000)
  }

  async detectBlock(browser: BrowserManager, win: BrowserWindow): Promise<boolean> {
    const url = win.webContents.getURL()
    return url.includes('verify')
  }

  async extractResults(
    browser: BrowserManager,
    win: BrowserWindow,
    count: number
  ): Promise<SearchResult[]> {
    const script = `
      Array.from(document.querySelectorAll('#content_left .result, .result')).map((el) => {
        const link = el.querySelector('a[href]')
        const title = el.querySelector('h3')?.innerText?.trim() || link?.innerText?.trim()
        const url = link?.href
        const snippet =
          el.querySelector('span[class*="content"]')?.innerText?.trim() ||
          el.querySelector('div[class*="abstract"]')?.innerText?.trim() ||
          el.querySelector('span')?.innerText?.trim() ||
          ''
        if (!url || !title) return null
        return { title, url, snippet }
      }).filter(Boolean)
    `
    const raw = await browser.evaluate<Array<Pick<SearchResult, 'title' | 'url' | 'snippet'>>>(
      win,
      script
    )
    return raw
      .map((r, i) => ({
        rank: i + 1,
        title: r.title,
        url: r.url,
        snippet: r.snippet,
        siteName: extractHostname(r.url),
        favicon: buildFavicon(r.url)
      }))
      .filter((r) => r.title && r.url.startsWith('http'))
      .slice(0, count)
  }
}

export class SogouWechatAdapter implements SearchEngineAdapter {
  id = 'sogou-wechat'
  name = 'Sogou WeChat Official Accounts'
  maxCount = 10
  supportsFreshness = false

  buildUrl(params: SearchParams): string {
    const u = new URL('https://weixin.sogou.com/weixin')
    u.searchParams.set('query', params.query)
    u.searchParams.set('type', '1')
    return u.toString()
  }

  async waitForReady(browser: BrowserManager, win: BrowserWindow): Promise<void> {
    await browser.waitForSelector(win, '.news-list, .results', 12000)
  }

  async detectBlock(browser: BrowserManager, win: BrowserWindow): Promise<boolean> {
    const body = await browser.extractText(win)
    return body.includes('验证码') || body.toLowerCase().includes('captcha')
  }

  async extractResults(
    browser: BrowserManager,
    win: BrowserWindow,
    count: number
  ): Promise<SearchResult[]> {
    const script = `
      Array.from(document.querySelectorAll('.news-list li, .results .result')).map((el) => {
        const link = el.querySelector('a[href]')
        const title = el.querySelector('h3 a, .tit a')?.innerText?.trim() || link?.innerText?.trim()
        const url = link?.href
        const snippet = el.querySelector('p')?.innerText?.trim() || ''
        if (!url || !title) return null
        return { title, url, snippet }
      }).filter(Boolean)
    `
    const raw = await browser.evaluate<Array<Pick<SearchResult, 'title' | 'url' | 'snippet'>>>(
      win,
      script
    )
    return raw
      .map((r, i) => ({
        rank: i + 1,
        title: r.title,
        url: r.url,
        snippet: r.snippet,
        siteName: 'weixin.sogou.com',
        favicon: 'https://weixin.sogou.com/favicon.ico'
      }))
      .filter((r) => r.title && r.url.startsWith('http'))
      .slice(0, count)
  }
}

export const ADAPTERS: SearchEngineAdapter[] = [
  new GoogleAdapter(),
  new BingAdapter(),
  new BaiduAdapter(),
  new SogouWechatAdapter()
]

export function getAdapter(engine: string): SearchEngineAdapter | undefined {
  return ADAPTERS.find((a) => a.id === engine)
}

export const FALLBACK_CHAIN: Record<string, string[]> = {
  google: ['bing', 'baidu'],
  bing: ['google', 'baidu'],
  baidu: ['sogou-wechat'],
  'sogou-wechat': ['baidu']
}
