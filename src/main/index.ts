import {
  app,
  BrowserWindow,
  clipboard,
  globalShortcut,
  ipcMain,
  Menu,
  screen,
  shell,
  Tray
} from 'electron'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { getSettings, saveSettings } from './settings'
import { addHistory, clearHistory, deleteHistory, getHistory } from './history'
import { translateText } from './translator'
import type { OpenWithPayload, Settings, TranslateRequest } from '../shared/types'
import trayIcon from '../../resources/tray.png?asset'
import appIcon from '../../resources/icon.png?asset'

if (process.env.YICI_USER_DATA_DIR) {
  app.setPath('userData', process.env.YICI_USER_DATA_DIR)
}

const isDev = Boolean(process.env.ELECTRON_RENDERER_URL)
const SEARCH_WIDTH = 680
const SEARCH_MIN_HEIGHT = 88
const SEARCH_MAX_HEIGHT = 640

let mainWindow: BrowserWindow | null = null
let searchWindow: BrowserWindow | null = null
let tray: Tray | null = null
let isQuitting = false
let lastClipboardText = ''

function loadPage(win: BrowserWindow, hash?: string): void {
  const devUrl = process.env.ELECTRON_RENDERER_URL
  if (isDev && devUrl) {
    win.loadURL(hash ? `${devUrl}#${hash}` : devUrl)
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'), hash ? { hash } : undefined)
  }
}

function createMainWindow(): void {
  mainWindow = new BrowserWindow({
    width: 980,
    height: 680,
    minWidth: 840,
    minHeight: 560,
    show: false,
    autoHideMenuBar: true,
    title: '译词',
    backgroundColor: '#f5f6f8',
    icon: appIcon,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  loadPage(mainWindow)

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('close', (event) => {
    if (!isQuitting && getSettings().closeToTray) {
      event.preventDefault()
      mainWindow?.hide()
    }
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })
}

function positionSearchWindow(): void {
  if (!searchWindow) return
  const cursor = screen.getCursorScreenPoint()
  const display = screen.getDisplayNearestPoint(cursor)
  const area = display.workArea
  const [width] = searchWindow.getSize()
  const x = Math.round(area.x + (area.width - width) / 2)
  const y = Math.round(area.y + Math.max(56, area.height * 0.13))
  searchWindow.setPosition(x, y, false)
}

function createSearchWindow(): void {
  searchWindow = new BrowserWindow({
    width: SEARCH_WIDTH,
    height: SEARCH_MIN_HEIGHT,
    frame: false,
    transparent: true,
    resizable: false,
    movable: true,
    alwaysOnTop: getSettings().searchAlwaysOnTop,
    skipTaskbar: true,
    show: false,
    hasShadow: true,
    roundedCorners: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  loadPage(searchWindow, 'search')

  searchWindow.setAlwaysOnTop(getSettings().searchAlwaysOnTop, 'floating')

  searchWindow.on('blur', () => {
    if (isQuitting || !getSettings().hideOnBlur) return
    setTimeout(() => {
      if (
        searchWindow &&
        !searchWindow.isDestroyed() &&
        !searchWindow.isFocused() &&
        !searchWindow.webContents.isDevToolsOpened()
      ) {
        searchWindow.hide()
      }
    }, 140)
  })

  searchWindow.on('closed', () => {
    searchWindow = null
  })
}

async function showSearchWindow(prefill?: string): Promise<void> {
  if (!searchWindow || searchWindow.isDestroyed()) createSearchWindow()
  if (!searchWindow) return
  positionSearchWindow()
  searchWindow.setSize(SEARCH_WIDTH, SEARCH_MIN_HEIGHT, false)
  positionSearchWindow()
  searchWindow.show()
  searchWindow.focus()
  searchWindow.webContents.focus()
  setTimeout(() => {
    if (searchWindow && !searchWindow.isDestroyed() && searchWindow.isVisible()) {
      searchWindow.focus()
      searchWindow.webContents.focus()
    }
  }, 120)

  let text = prefill ?? ''
  if (prefill === undefined && getSettings().translateClipboardOnShow) {
    const clip = (await clipboard.readText()).trim()
    if (clip && clip.length <= 8000 && clip !== lastClipboardText) {
      text = clip
      lastClipboardText = clip
    }
  }
  const sendFill = (value: string): void => {
    if (!searchWindow || searchWindow.isDestroyed()) return
    searchWindow.webContents.send('search:fill', value)
  }
  if (searchWindow.webContents.isLoading()) {
    searchWindow.webContents.once('did-finish-load', () => sendFill(text))
  } else {
    sendFill(text)
  }
}

function toggleSearchWindow(): void {
  if (searchWindow && searchWindow.isVisible()) {
    searchWindow.hide()
    return
  }
  void showSearchWindow()
}

function showMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) createMainWindow()
  if (!mainWindow) return
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

function registerHotkey(): void {
  globalShortcut.unregisterAll()
  const hotkey = getSettings().hotkey || 'Control+Alt+D'
  try {
    const ok = globalShortcut.register(hotkey, () => toggleSearchWindow())
    if (!ok) console.warn(`快捷键注册失败，可能已被其他程序占用：${hotkey}`)
  } catch (error) {
    console.warn('快捷键格式无效', error)
  }
}

function refreshTrayMenu(): void {
  if (!tray) return
  const settings = getSettings()
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: '查词翻译', click: () => showSearchWindow() },
      { label: '打开主界面', click: () => showMainWindow() },
      { type: 'separator' },
      {
        label: '开机自启',
        type: 'checkbox',
        checked: settings.launchAtLogin,
        click: (item) => {
          const next = saveSettings({ launchAtLogin: item.checked })
          app.setLoginItemSettings({ openAtLogin: next.launchAtLogin })
          refreshTrayMenu()
        }
      },
      { type: 'separator' },
      {
        label: '退出',
        click: () => {
          isQuitting = true
          app.quit()
        }
      }
    ])
  )
}

function createTray(): void {
  tray = new Tray(trayIcon)
  tray.setToolTip('译词 · 翻译查词')
  tray.on('click', () => toggleSearchWindow())
  refreshTrayMenu()
}

function registerIpc(): void {
  ipcMain.handle('translate', async (_event, req: TranslateRequest) => {
    const result = await translateText(req)
    const sourceText = (req.text || '').trim()
    if (sourceText && !req.skipHistory) {
      addHistory({
        id: randomUUID(),
        sourceText,
        translatedText: result.text,
        from: result.actualFrom || req.from,
        to: result.actualTo || req.to,
        detectedLang: result.detectedLang,
        engine: result.engine,
        engineLabel: result.engineLabel,
        createdAt: Date.now()
      })
    }
    return result
  })

  ipcMain.handle('settings:get', () => getSettings())

  ipcMain.handle('settings:save', (_event, patch: Partial<Settings>) => {
    const prev = getSettings()
    const next = saveSettings(patch)
    if (patch.hotkey !== undefined && prev.hotkey !== next.hotkey) registerHotkey()
    if (patch.launchAtLogin !== undefined && prev.launchAtLogin !== next.launchAtLogin) {
      app.setLoginItemSettings({ openAtLogin: next.launchAtLogin })
    }
    if (patch.searchAlwaysOnTop !== undefined) {
      searchWindow?.setAlwaysOnTop(next.searchAlwaysOnTop, 'floating')
    }
    refreshTrayMenu()
    return next
  })

  ipcMain.handle('history:all', () => getHistory())
  ipcMain.handle('history:delete', (_event, id: string) => deleteHistory(id))
  ipcMain.handle('history:clear', () => clearHistory())

  ipcMain.handle('clipboard:write', (_event, text: string) => clipboard.writeText(text))
  ipcMain.handle('clipboard:read', () => clipboard.readText())

  ipcMain.handle('search:hide', () => searchWindow?.hide())
  ipcMain.handle('search:resize', (_event, height: number) => {
    if (!searchWindow || searchWindow.isDestroyed()) return
    const target = Math.max(SEARCH_MIN_HEIGHT, Math.min(SEARCH_MAX_HEIGHT, Math.round(height)))
    searchWindow.setSize(SEARCH_WIDTH, target, false)
  })

  ipcMain.handle('main:show', () => showMainWindow())
  ipcMain.handle('main:open-with', (_event, payload: OpenWithPayload) => {
    showMainWindow()
    mainWindow?.webContents.send('main:open-with', payload)
  })

  ipcMain.handle('app:info', () => ({
    name: '译词',
    version: app.getVersion(),
    electron: process.versions.electron
  }))

  ipcMain.handle('app:quit', () => {
    isQuitting = true
    app.quit()
  })
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => showMainWindow())

  app.whenReady().then(() => {
    app.setAppUserModelId('com.yici.translator')
    registerIpc()
    createMainWindow()
    createSearchWindow()
    createTray()
    registerHotkey()
    if (getSettings().launchAtLogin) app.setLoginItemSettings({ openAtLogin: true })
  })

  app.on('window-all-closed', () => {
    // 常驻托盘，不退出
  })

  app.on('before-quit', () => {
    isQuitting = true
    globalShortcut.unregisterAll()
  })
}