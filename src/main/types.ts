export interface SearchResult {
  rank: number
  title: string
  url: string
  snippet: string
  siteName?: string
  favicon?: string
  publishedAt?: string
}

export interface SearchParams {
  query: string
  engine: string
  count: number
  freshness?: string
  region?: string
  safeSearch: boolean
}

export interface SearchMeta {
  query: string
  engine: string
  requestedCount: number
  returnedCount: number
  durationMs: number
  searchUrl: string
  fallbackEngine?: string
}

export interface SearchResponse {
  success: true
  meta: SearchMeta
  results: SearchResult[]
}

export interface SearchErrorResponse {
  success: false
  error: {
    code: string
    message: string
  }
}

export interface RetryOptions {
  fallbackEngines?: string[]
  timeoutMs?: number
}
