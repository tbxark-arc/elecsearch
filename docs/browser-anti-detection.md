# Browser Anti-Detection Reference

This document copies the key ideas used by DeepChat's YoBrowser to make an embedded Chromium instance look like a normal desktop browser when loading search engine result pages.

## 1. User-Agent per Platform

```ts
export function getUserAgent(platform?: string): string {
  const p = platform ?? process.platform
  if (p === 'darwin') {
    return 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36'
  }
  if (p === 'win32') {
    return 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36'
  }
  return 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36'
}
```

## 2. WebDriver Flag Removal

In a `webContents`, execute before navigation:

```ts
await contents.executeJavaScript(`
  Object.defineProperty(navigator, 'webdriver', {
    get: () => undefined
  })
`)
```

This prevents pages from detecting `navigator.webdriver === true`.

## 3. Session Isolation

Create a new session partition for each request to avoid cookie/localStorage leakage:

```ts
const ses = session.fromPartition(`persist:search-${nanoid()}`, { cache: false })
ses.setUserAgent(getUserAgent())
```

## 4. Viewport

Use a realistic desktop viewport:

```ts
{ width: 1366, height: 768 }
```

## 5. Wait Strategy

Do not wait for full `loadURL` promise on Google/Baidu because result pages may keep loading analytics. Instead:

- Wait for DOM ready via `webContents.on('dom-ready', ...)`.
- Then wait for a known result container selector (`#search`, `#rso`, `#b_content`, `#content_left`, etc.).
- Cap total wait at ~10 seconds.

## 6. DOM Extraction

Use `webContents.executeJavaScript` to extract results in-page:

```ts
const results = await contents.executeScript(`
  Array.from(document.querySelectorAll('div[data-header-feature]')).map((el, i) => ({
    rank: i + 1,
    title: el.querySelector('h3')?.innerText ?? '',
    url: el.querySelector('a')?.href ?? '',
    snippet: el.querySelector('span')?.innerText ?? ''
  }))
`)
```

Keep selectors small and prefer fallback extraction if the primary selector fails.

## 7. Block Detection

Check for common block signals:

- URL contains `/sorry`, `recaptcha`, `unusualtraffic`.
- Page title contains "CAPTCHA", "unusual traffic", "Verification".
- Expected result container is missing after the wait timeout.

When detected, return `engine_blocked` and optionally retry with a different engine.

## 8. Proxy (Optional)

Set proxy per session:

```ts
await ses.setProxy({ proxyRules: 'http://proxy:8080' })
```

## Source

Adapted from:

- `src/main/presenter/browser/yoBrowserSession.ts` — User-Agent generation
- `src/main/presenter/browser/BrowserTab.ts` — navigation, DOM evaluation, wait logic
- `src/main/presenter/browser/YoBrowserPresenter.ts` — session browser lifecycle

Licensed under Apache-2.0.
