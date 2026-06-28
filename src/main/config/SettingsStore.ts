import { app } from 'electron'
import fs from 'node:fs'
import path from 'node:path'

export interface AppSettings {
  server: {
    host: string
    port: number
    corsOrigins: string[]
    rateLimitPerMinute: number
  }
  browser: {
    headless: boolean
    userAgent: string
    viewport: { width: number; height: number }
    proxy: string | null
    maxContexts: number
  }
  defaultEngine: string
}

const DEFAULTS: AppSettings = {
  server: {
    host: '127.0.0.1',
    port: 3780,
    corsOrigins: ['*'],
    rateLimitPerMinute: 30
  },
  browser: {
    headless: true,
    userAgent: 'auto',
    viewport: { width: 1366, height: 768 },
    proxy: null,
    maxContexts: 2
  },
  defaultEngine: 'google'
}

export class SettingsStore {
  private filePath: string

  constructor() {
    const dir = app.getPath('userData')
    this.filePath = path.join(dir, 'settings.json')
  }

  getAll(): AppSettings {
    try {
      const raw = fs.readFileSync(this.filePath, 'utf-8')
      const parsed = JSON.parse(raw) as Partial<AppSettings>
      return this.merge(DEFAULTS, parsed)
    } catch {
      return DEFAULTS
    }
  }

  set(patch: Partial<AppSettings>): void {
    const current = this.getAll()
    const next = this.merge(current, patch)
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true })
    fs.writeFileSync(this.filePath, JSON.stringify(next, null, 2))
  }

  private merge(base: AppSettings, patch: Partial<AppSettings> | undefined): AppSettings {
    if (!patch) return base
    return {
      server: { ...base.server, ...patch.server },
      browser: { ...base.browser, ...patch.browser },
      defaultEngine: patch.defaultEngine ?? base.defaultEngine
    }
  }
}
