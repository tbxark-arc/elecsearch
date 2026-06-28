import { describe, expect, it } from 'vitest'
import {
  ADAPTERS,
  BingAdapter,
  BaiduAdapter,
  FALLBACK_CHAIN,
  GoogleAdapter,
  SogouWechatAdapter,
  getAdapter
} from '../src/main/search/adapters.js'
import type { SearchParams } from '../src/main/types.js'

const baseParams = (overrides?: Partial<SearchParams>): SearchParams => ({
  query: 'test query',
  engine: 'google',
  count: 10,
  safeSearch: true,
  ...overrides
})

describe('adapter registry', () => {
  it('contains four adapters', () => {
    expect(ADAPTERS.length).toBe(4)
    expect(ADAPTERS.map((a) => a.id)).toEqual(['google', 'bing', 'baidu', 'sogou-wechat'])
  })

  it('getAdapter returns correct adapter', () => {
    expect(getAdapter('google')?.name).toBe('Google')
    expect(getAdapter('bing')?.name).toBe('Bing')
    expect(getAdapter('unknown')).toBeUndefined()
  })
})

describe('GoogleAdapter', () => {
  it('builds URL with query and freshness', () => {
    const adapter = new GoogleAdapter()
    const url = adapter.buildUrl(
      baseParams({ engine: 'google', freshness: 'day', region: 'en-US' })
    )
    expect(url).toContain('https://www.google.com/search')
    expect(url).toContain('q=test+query')
    expect(url).toContain('tbs=qdr%3Ad')
    expect(url).toContain('safe=active')
  })

  it('sets hl from region', () => {
    const adapter = new GoogleAdapter()
    const url = adapter.buildUrl(baseParams({ engine: 'google', region: 'zh-CN' }))
    expect(url).toContain('hl=zh')
  })
})

describe('BingAdapter', () => {
  it('builds URL with freshness filter', () => {
    const adapter = new BingAdapter()
    const url = adapter.buildUrl(
      baseParams({ engine: 'bing', freshness: 'week', region: 'en-US' })
    )
    expect(url).toContain('https://www.bing.com/search')
    expect(url).toContain('q=test+query')
    expect(url).toContain('filters=ex1%3A%22ez3%22')
  })
})

describe('BaiduAdapter', () => {
  it('builds URL without freshness', () => {
    const adapter = new BaiduAdapter()
    const url = adapter.buildUrl(baseParams({ engine: 'baidu' }))
    expect(url).toContain('https://www.baidu.com/s')
    expect(url).toContain('wd=test+query')
    expect(url).not.toContain('freshness')
  })
})

describe('SogouWechatAdapter', () => {
  it('builds URL with type=1', () => {
    const adapter = new SogouWechatAdapter()
    const url = adapter.buildUrl(baseParams({ engine: 'sogou-wechat' }))
    expect(url).toContain('https://weixin.sogou.com/weixin')
    expect(url).toContain('query=test+query')
    expect(url).toContain('type=1')
  })
})

describe('FALLBACK_CHAIN', () => {
  it('defines fallback engines', () => {
    expect(FALLBACK_CHAIN.google).toContain('bing')
    expect(FALLBACK_CHAIN.bing).toContain('google')
  })
})
