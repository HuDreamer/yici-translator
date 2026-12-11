import { app } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import type { Settings } from '../shared/types'

const DEFAULTS: Settings = {
  engine: 'free',
  targetLang: 'zh-CN',
  autoTranslate: true,
  hotkey: 'Control+Alt+D',
  launchAtLogin: false,
  closeToTray: true,
  hideOnBlur: true,
  translateClipboardOnShow: true,
  searchAlwaysOnTop: true,
  theme: 'system',
  historyLimit: 500,
  openai: {
    baseUrl: 'https://api.deepseek.com/v1',
    apiKey: '',
    model: 'deepseek-chat',
    showPosMeanings: true,
    showWordForms: true,
    showExamples: true,
    customPrompt: '',
    disableThinking: true
  },
  azure: {
    apiKey: '',
    region: 'eastasia'
  }
}

let cached: Settings | null = null

function settingsPath(): string {
  return path.join(app.getPath('userData'), 'settings.json')
}

function backupPath(): string {
  return `${settingsPath()}.bak`
}

function migrateSettingsIfNeeded(): void {
  try {
    if (fs.existsSync(settingsPath())) return
    const appData = app.getPath('appData')
    const candidates = ['译词', 'yici-translator', 'win-translator']
    for (const dir of candidates) {
      const candidate = path.join(appData, dir, 'settings.json')
      if (fs.existsSync(candidate)) {
        fs.mkdirSync(path.dirname(settingsPath()), { recursive: true })
        fs.copyFileSync(candidate, settingsPath())
        return
      }
    }
  } catch (error) {
    console.warn('设置迁移检查失败', error)
  }
}

function readSettingsFile(file: string): Partial<Settings> | null {
  try {
    const raw = fs.readFileSync(file, 'utf-8')
    return JSON.parse(raw) as Partial<Settings>
  } catch {
    return null
  }
}

function mergeSettings(base: Settings, patch: Partial<Settings>): Settings {
  return {
    ...base,
    ...patch,
    openai: { ...base.openai, ...(patch.openai || {}) },
    azure: { ...base.azure, ...(patch.azure || {}) }
  }
}

export function getSettings(): Settings {
  if (cached) return cached
  migrateSettingsIfNeeded()
  const parsed = readSettingsFile(settingsPath()) ?? readSettingsFile(backupPath())
  cached = mergeSettings(DEFAULTS, parsed || {})
  return cached
}

export function saveSettings(patch: Partial<Settings>): Settings {
  const next = mergeSettings(getSettings(), patch)
  cached = next
  try {
    fs.mkdirSync(path.dirname(settingsPath()), { recursive: true })
    if (fs.existsSync(settingsPath())) {
      try {
        fs.copyFileSync(settingsPath(), backupPath())
      } catch {
        // 备份失败不影响主流程
      }
    }
    const tmp = `${settingsPath()}.tmp`
    fs.writeFileSync(tmp, JSON.stringify(next, null, 2), 'utf-8')
    fs.renameSync(tmp, settingsPath())
  } catch (error) {
    console.error('保存设置失败', error)
  }
  return next
}