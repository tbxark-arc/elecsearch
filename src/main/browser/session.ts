import { session } from 'electron'
import { platform } from 'node:process'

export function getUserAgent(): string {
  switch (platform) {
    case 'darwin':
      return 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36'
    case 'win32':
      return 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36'
    default:
      return 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36'
  }
}

export function createIsolatedSession(partition: string, proxy?: string | null) {
  const ses = session.fromPartition(partition, { cache: false })
  ses.setUserAgent(getUserAgent())
  if (proxy) {
    void ses.setProxy({ proxyRules: proxy })
  }
  return ses
}

export const ANTI_DETECTION_SCRIPT = `
(function () {
  const proto = Navigator.prototype
  Object.defineProperty(proto, 'webdriver', { get: () => undefined })
  Object.defineProperty(proto, 'plugins', { get: () => [1, 2, 3, 4, 5] })
  Object.defineProperty(proto, 'languages', { get: () => ['en-US', 'en'] })
  Object.defineProperty(proto, 'permissions', {
    get: () => ({ query: () => Promise.resolve({ state: 'prompt' }) })
  })
  Object.defineProperty(proto, 'maxTouchPoints', { get: () => 0 })

  window.chrome = window.chrome || {}
  window.chrome.runtime = window.chrome.runtime || {}

  const originalQuery = window.navigator.permissions?.query
  if (originalQuery) {
    window.navigator.permissions.query = (parameters) =>
      parameters.name === 'notifications'
        ? Promise.resolve({ state: Notification.permission })
        : originalQuery(parameters)
  }

  Object.defineProperty(Document.prototype, 'hidden', { get: () => false })
  Object.defineProperty(Document.prototype, 'visibilityState', { get: () => 'visible' })
})()
`
