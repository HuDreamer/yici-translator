import { contextBridge, ipcRenderer } from 'electron'
import type { OpenWithPayload, PreloadApi, Settings, TranslateRequest } from '../shared/types'

const api: PreloadApi = {
  translate: (req: TranslateRequest) => ipcRenderer.invoke('translate', req),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (patch: Partial<Settings>) => ipcRenderer.invoke('settings:save', patch),
  getHistory: () => ipcRenderer.invoke('history:all'),
  deleteHistory: (id: string) => ipcRenderer.invoke('history:delete', id),
  clearHistory: () => ipcRenderer.invoke('history:clear'),
  copyText: (text: string) => ipcRenderer.invoke('clipboard:write', text),
  readClipboard: () => ipcRenderer.invoke('clipboard:read'),
  hideSearch: () => ipcRenderer.invoke('search:hide'),
  resizeSearch: (height: number) => ipcRenderer.invoke('search:resize', height),
  showMainWindow: () => ipcRenderer.invoke('main:show'),
  openMainWith: (payload: OpenWithPayload) => ipcRenderer.invoke('main:open-with', payload),
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  quitApp: () => ipcRenderer.invoke('app:quit'),
  onSearchFill: (cb: (text: string) => void) => {
    const listener = (_: unknown, text: string): void => cb(text)
    ipcRenderer.on('search:fill', listener)
    return () => ipcRenderer.removeListener('search:fill', listener)
  },
  onOpenWith: (cb: (payload: OpenWithPayload) => void) => {
    const listener = (_: unknown, payload: OpenWithPayload): void => cb(payload)
    ipcRenderer.on('main:open-with', listener)
    return () => ipcRenderer.removeListener('main:open-with', listener)
  }
}

contextBridge.exposeInMainWorld('api', api)