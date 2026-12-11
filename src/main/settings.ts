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
    customPrompt: ''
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
  try {
    const raw = fs.readFileSync(settingsPath(), 'utf-8')
    const parsed = JSON.parse(raw) as Partial<Settings>
    cached = mergeSettings(DEFAULTS, parsed)
  } catch {
    cached = { ...DEFAULTS }
  }
  return cached
}

export function saveSettings(patch: Partial<Settings>): Settings {
  const next = mergeSettings(getSettings(), patch)
  cached = next
  try {
    fs.mkdirSync(path.dirname(settingsPath()), { recursive: true })
    fs.writeFileSync(settingsPath(), JSON.stringify(next, null, 2), 'utf-8')
  } catch (error) {
    console.error('保存设置失败', error)
  }
  return next
}