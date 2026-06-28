import { app, BrowserWindow, ipcMain, Menu, nativeImage, Tray } from 'electron'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { BrowserManager } from './browser/BrowserManager.js'
import { startServer } from './server/index.js'
import { SettingsStore } from './config/SettingsStore.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

let tray: Tray | null = null
let settingsWindow: BrowserWindow | null = null
let testWindow: BrowserWindow | null = null
let browserManager: BrowserManager | null = null
let server: Awaited<ReturnType<typeof startServer>> | null = null

async function createSettingsWindow(store: SettingsStore) {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.focus()
    return
  }

  settingsWindow = new BrowserWindow({
    width: 520,
    height: 560,
    resizable: false,
    title: 'Local Search API Settings',
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  const settingsUrl =
    process.env.NODE_ENV === 'development'
      ? 'http://localhost:5173/#/'
      : `file://${path.join(__dirname, '../renderer/index.html')}#/`

  await settingsWindow.loadURL(settingsUrl)
  settingsWindow.webContents.send('settings:load', store.getAll())
}

async function createTestWindow() {
  if (testWindow && !testWindow.isDestroyed()) {
    testWindow.focus()
    return
  }

  testWindow = new BrowserWindow({
    width: 720,
    height: 720,
    resizable: true,
    title: 'API Test Console',
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  const testUrl =
    process.env.NODE_ENV === 'development'
      ? 'http://localhost:5173/#/test'
      : `file://${path.join(__dirname, '../renderer/index.html')}#/test`

  await testWindow.loadURL(testUrl)
}

function createTray(store: SettingsStore, baseUrl: string) {
  const iconPath = path.join(__dirname, '../../resources/tray.png')
  const icon = nativeImage.createFromPath(iconPath)
  tray = new Tray(icon.isEmpty() ? nativeImage.createFromNamedImage('NSStatusItemNoneTemplate', [0, 0, 16, 16]) : icon)
  const contextMenu = Menu.buildFromTemplate([
    { label: `API: ${baseUrl}`, enabled: false },
    { type: 'separator' },
    {
      label: 'Open Settings',
      click: () => void createSettingsWindow(store)
    },
    {
      label: 'Open API Test Console',
      click: () => void createTestWindow()
    },
    {
      label: 'Copy API URL',
      click: () => {
        if (tray) {
          // Use electron clipboard if needed; skipped to keep minimal
        }
      }
    },
    { type: 'separator' },
    {
      label: 'Restart Server',
      click: () => void restart(store)
    },
    {
      label: 'Quit',
      click: () => {
        app.quit()
      }
    }
  ])
  tray.setToolTip('Local Search API')
  tray.setContextMenu(contextMenu)
}

async function start(store: SettingsStore) {
  const settings = store.getAll()
  browserManager = new BrowserManager(settings.browser.maxContexts)
  server = await startServer(browserManager, settings.server, settings.browser.proxy)
  const baseUrl = `http://${settings.server.host}:${settings.server.port}`
  createTray(store, baseUrl)
}

async function restart(store: SettingsStore) {
  if (server) {
    await server.close()
    server = null
  }
  if (browserManager) {
    await browserManager.destroy()
    browserManager = null
  }
  if (tray) {
    tray.destroy()
    tray = null
  }
  await start(store)
}

async function bootstrap() {
  await app.whenReady()

  const store = new SettingsStore()
  const settings = store.getAll()
  const baseUrl = `http://${settings.server.host}:${settings.server.port}`

  ipcMain.handle('settings:get', () => store.getAll())
  ipcMain.handle('settings:set', (_event, patch) => {
    store.set(patch)
    return store.getAll()
  })
  ipcMain.handle('settings:restart', () => void restart(store))

  ipcMain.handle('api:getBaseUrl', () => baseUrl)
  ipcMain.handle('api:request', async (_event, method: string, requestPath: string, body?: unknown) => {
    if (!server) {
      throw new Error('Server is not running')
    }
    const response = await server.inject({
      method: method as 'GET' | 'POST',
      url: requestPath,
      payload: body as Record<string, unknown> | undefined
    })
    return JSON.parse(response.payload)
  })

  await start(store)
  await createSettingsWindow(store)

  app.on('window-all-closed', () => {
    // Keep tray running
  })

  app.on('before-quit', async () => {
    if (server) await server.close()
    if (browserManager) await browserManager.destroy()
  })
}

bootstrap().catch((error) => {
  console.error('Failed to bootstrap app:', error)
  process.exit(1)
})
