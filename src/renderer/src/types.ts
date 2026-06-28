export interface Settings {
  server: {
    host: string
    port: number
    rateLimitPerMinute: number
  }
  browser: {
    proxy: string | null
    maxContexts: number
  }
  defaultEngine: string
}

export interface ElectronAPI {
  getSettings: () => Promise<Settings>
  setSettings: (patch: Partial<Settings>) => Promise<Settings>
  restartServer: () => Promise<void>
  onSettingsLoad: (cb: (settings: Settings) => void) => void
  getBaseUrl: () => Promise<string>
  apiRequest: (method: 'GET' | 'POST', path: string, body?: unknown) => Promise<unknown>
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}
