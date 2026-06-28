import { BrowserWindow } from 'electron'
import { nanoid } from 'nanoid'
import { ANTI_DETECTION_SCRIPT, createIsolatedSession } from './session.js'

export interface BrowserContext {
  id: string
  window: BrowserWindow
  createdAt: number
  lastUsedAt: number
  active: boolean
}

export interface LoadOptions {
  url: string
  timeoutMs?: number
  waitSelector?: string
  proxy?: string | null
}

const DEFAULT_VIEWPORT = { width: 1366, height: 768 }
const DEFAULT_TIMEOUT_MS = 30000
const IDLE_TTL_MS = 5 * 60 * 1000

export class BrowserManager {
  private contexts: BrowserContext[] = []
  private maxContexts: number

  constructor(maxContexts = 2) {
    this.maxContexts = maxContexts
  }

  async createContext(proxy?: string | null): Promise<BrowserContext> {
    const id = nanoid()
    const partition = `persist:search-${id}`
    const ses = createIsolatedSession(partition, proxy)

    const win = new BrowserWindow({
      width: DEFAULT_VIEWPORT.width,
      height: DEFAULT_VIEWPORT.height,
      show: false,
      webPreferences: {
        session: ses,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        offscreen: true
      }
    })

    win.webContents.on('did-finish-load', () => {
      win.webContents.executeJavaScript(ANTI_DETECTION_SCRIPT).catch(() => {
        // ignore
      })
    })

    const context: BrowserContext = {
      id,
      window: win,
      createdAt: Date.now(),
      lastUsedAt: Date.now(),
      active: false
    }

    this.contexts.push(context)
    this.trimContexts()
    return context
  }

  async acquireContext(proxy?: string | null): Promise<BrowserContext> {
    const idle = this.contexts.find((c) => !c.active)
    if (idle) {
      idle.active = true
      idle.lastUsedAt = Date.now()
      return idle
    }
    if (this.contexts.length < this.maxContexts) {
      const context = await this.createContext(proxy)
      context.active = true
      return context
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
    return this.acquireContext(proxy)
  }

  releaseContext(context: BrowserContext): void {
    context.active = false
    context.lastUsedAt = Date.now()
  }

  async loadUrl(options: LoadOptions): Promise<BrowserWindow> {
    const context = await this.acquireContext(options.proxy)
    const { url, timeoutMs = DEFAULT_TIMEOUT_MS, waitSelector } = options

    try {
      const contents = context.window.webContents
      await contents.loadURL(url, {
        userAgent: contents.session.getUserAgent()
      })

      if (waitSelector) {
        await this.waitForSelector(context.window, waitSelector, timeoutMs)
      } else {
        await this.waitForDomReady(contents, timeoutMs)
      }

      return context.window
    } finally {
      this.releaseContext(context)
    }
  }

  async evaluate<T = unknown>(window: BrowserWindow, script: string): Promise<T> {
    const result = await window.webContents.executeJavaScript(script, true)
    return result as T
  }

  async extractText(window: BrowserWindow, selector?: string): Promise<string> {
    const script = selector
      ? `document.querySelector(${JSON.stringify(selector)})?.innerText || ''`
      : `document.body?.innerText || ''`
    return this.evaluate<string>(window, script)
  }

  async waitForSelector(window: BrowserWindow, selector: string, timeoutMs = 30000): Promise<void> {
    await this.waitForSelectorInternal(window.webContents, selector, timeoutMs)
  }

  async destroy(): Promise<void> {
    for (const context of this.contexts) {
      if (!context.window.isDestroyed()) {
        context.window.destroy()
      }
    }
    this.contexts = []
  }

  private waitForDomReady(contents: Electron.WebContents, timeoutMs: number): Promise<void> {
    return new Promise((resolve, reject) => {
      if (contents.isDestroyed()) {
        reject(new Error('WebContents destroyed'))
        return
      }
      const timer = setTimeout(() => {
        cleanup()
        reject(new Error(`Timeout waiting for dom-ready: ${timeoutMs}ms`))
      }, timeoutMs)

      const handler = () => {
        cleanup()
        resolve()
      }

      const cleanup = () => {
        clearTimeout(timer)
        contents.off('dom-ready', handler)
      }

      contents.once('dom-ready', handler)
    })
  }

  private waitForSelectorInternal(
    contents: Electron.WebContents,
    selector: string,
    timeoutMs: number
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      if (contents.isDestroyed()) {
        reject(new Error('WebContents destroyed'))
        return
      }
      const deadline = Date.now() + timeoutMs
      const intervalMs = 250

      const timer = setInterval(async () => {
        if (contents.isDestroyed()) {
          cleanup()
          reject(new Error('WebContents destroyed'))
          return
        }
        try {
          const found = await contents.executeJavaScript(
            `document.querySelector(${JSON.stringify(selector)}) !== null`
          )
          if (found) {
            cleanup()
            resolve()
            return
          }
        } catch {
          // ignore
        }
        if (Date.now() >= deadline) {
          cleanup()
          reject(new Error(`Timeout waiting for selector "${selector}"`))
        }
      }, intervalMs)

      const cleanup = () => clearInterval(timer)
    })
  }

  private trimContexts(): void {
    const now = Date.now()
    const idle = this.contexts.filter((c) => !c.active)
    for (const context of idle) {
      if (now - context.lastUsedAt > IDLE_TTL_MS) {
        if (!context.window.isDestroyed()) {
          context.window.destroy()
        }
      }
    }
    this.contexts = this.contexts.filter((c) => !c.window.isDestroyed())
  }
}
