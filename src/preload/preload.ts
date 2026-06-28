import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (patch: unknown) => ipcRenderer.invoke('settings:set', patch),
  restartServer: () => ipcRenderer.invoke('settings:restart'),
  onSettingsLoad: (callback: (settings: unknown) => void) => {
    ipcRenderer.on('settings:load', (_event, value) => callback(value))
  },
  getBaseUrl: () => ipcRenderer.invoke('api:getBaseUrl'),
  apiRequest: (method: string, path: string, body?: unknown) =>
    ipcRenderer.invoke('api:request', method, path, body)
})
