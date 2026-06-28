# Local Search API

A self-hosted, Electron-based web search API that uses an embedded Chromium browser to fetch results from public search engines and return structured JSON over HTTP.

## Features

- Local HTTP API for web search (works across LAN when enabled)
- Embedded Chromium with anti-detection patches
- Supports Google, Bing, Baidu, Sogou WeChat Official Accounts
- Automatic fallback to another engine if the primary engine is blocked
- Per-request isolated browser sessions
- Optional proxy support
- Tray app with minimal settings window
- Structured logging with Pino

## Quick Start

```bash
pnpm install
pnpm dev
```

Then test from another terminal:

```bash
curl -X POST http://127.0.0.1:3780/search \
  -H "Content-Type: application/json" \
  -d '{"query":"electron api","engine":"google","count":5}'
```

## API

### `POST /search`

Request body:

```json
{
  "query": "electron api",
  "engine": "google",
  "count": 5,
  "freshness": "day",
  "region": "en-US",
  "safeSearch": true
}
```

Response:

```json
{
  "success": true,
  "meta": {
    "query": "electron api",
    "engine": "google",
    "requestedCount": 5,
    "returnedCount": 5,
    "durationMs": 3200,
    "searchUrl": "https://www.google.com/search?q=electron+api"
  },
  "results": [
    {
      "rank": 1,
      "title": "Electron | Build cross-platform desktop apps",
      "url": "https://www.electronjs.org/",
      "snippet": "Electron is an open source framework ...",
      "siteName": "electronjs.org",
      "favicon": "https://www.electronjs.org/favicon.ico"
    }
  ]
}
```

### `GET /engines`

Returns supported engines and their capabilities.

### `GET /health`

Returns service health and uptime.

## Scripts

| Command | Description |
|---|---|
| `pnpm dev` | Start Electron in development mode |
| `pnpm build` | Build main/preload/renderer |
| `pnpm test` | Run unit tests |
| `pnpm lint` | Run oxlint |
| `pnpm format` | Run oxfmt |
| `pnpm typecheck` | Run TypeScript check |
| `pnpm dist` | Package the app |

## Configuration

Settings are stored in `settings.json` under the Electron user data directory.

Default server binds to `127.0.0.1:3780`. To expose to LAN, change `host` to `0.0.0.0` in the settings window.

## Development Notes

- The result extraction selectors target current Google/Bing/Baidu/Sogou DOMs and may need updating if the engines change their layouts.
- Google frequently blocks headless Chromium. Use a proxy, lower request rates, or rely on fallback engines.
- Run with `LOG_LEVEL=debug` to see detailed request logs.

## License

Apache-2.0. Portions of the browser automation approach are adapted from DeepChat's YoBrowser implementation.
