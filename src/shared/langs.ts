export interface LangOption {
  code: string
  label: string
}

export const LANGUAGES: LangOption[] = [
  { code: 'auto', label: '自动检测' },
  { code: 'zh-CN', label: '简体中文' },
  { code: 'zh-TW', label: '繁体中文' },
  { code: 'en', label: '英语' },
  { code: 'ja', label: '日语' },
  { code: 'ko', label: '韩语' },
  { code: 'fr', label: '法语' },
  { code: 'de', label: '德语' },
  { code: 'es', label: '西班牙语' },
  { code: 'ru', label: '俄语' },
  { code: 'pt', label: '葡萄牙语' },
  { code: 'it', label: '意大利语' },
  { code: 'ar', label: '阿拉伯语' },
  { code: 'th', label: '泰语' },
  { code: 'vi', label: '越南语' },
  { code: 'id', label: '印尼语' },
  { code: 'ms', label: '马来语' },
  { code: 'tr', label: '土耳其语' },
  { code: 'nl', label: '荷兰语' },
  { code: 'pl', label: '波兰语' },
  { code: 'hi', label: '印地语' }
]

export const TARGET_LANGUAGES = LANGUAGES.filter((l) => l.code !== 'auto')

export function langLabel(code: string): string {
  if (!code) return ''
  const normalized = normalizeLang(code)
  return LANGUAGES.find((l) => l.code === normalized)?.label || code
}

export function normalizeLang(code: string): string {
  if (!code) return ''
  const lower = code.toLowerCase()
  if (lower === 'zh-hans' || lower === 'zh-cn' || lower === 'zh') return 'zh-CN'
  if (lower === 'zh-hant' || lower === 'zh-tw') return 'zh-TW'
  return lower.split('-')[0]
}