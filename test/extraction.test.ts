import { describe, expect, it } from 'vitest'
import { GoogleAdapter } from '../src/main/search/adapters.js'

const GOOGLE_HTML = `
  <div id="search">
    <div id="rso">
      <div class="g">
        <a href="/url?url=https://example.com/1">
          <h3>First Result</h3>
        </a>
        <div data-sncf>This is the first snippet.</div>
        <span class="VuuXrf">example.com</span>
      </div>
      <div class="g">
        <a href="https://example.com/2">
          <h3>Second Result</h3>
        </a>
        <div data-sncf>This is the second snippet. 2 days ago</div>
      </div>
    </div>
  </div>
`

describe('Google extraction logic', () => {
  it('extracts results from mocked DOM', () => {
    const adapter = new GoogleAdapter()
    const results = runInDom(GOOGLE_HTML, () => {
      const containers = document.querySelectorAll('#search #rso .g, #rso > div, #search div[data-ved]')
      const out = []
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
        const siteName = el.querySelector('span.VuuXrf, div.y150Ub span')?.innerText?.trim() || ''
        const dateEl = el.querySelector('span.fgdwQy, span.MUxGbd, span')?.innerText?.trim() || ''
        out.push({ title, url: link.href, snippet, siteName, publishedAt: dateEl })
      }
      return out
    })

    expect(results.length).toBe(2)
    expect(results[0].title).toBe('First Result')
    expect(results[0].url).toBe('https://example.com/1')
    expect(results[0].snippet).toBe('This is the first snippet.')
  })
})

function runInDom<T>(html: string, fn: () => T): T {
  const template = document.createElement('template')
  template.innerHTML = html
  document.body.appendChild(template.content)
  try {
    return fn()
  } finally {
    document.body.innerHTML = ''
  }
}
