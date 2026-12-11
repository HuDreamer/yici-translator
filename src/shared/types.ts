export type EngineId = 'free' | 'azure' | 'openai'
export type ThemeMode = 'system' | 'light' | 'dark'

export interface OpenAIConfig {
  baseUrl: string
  apiKey: string
  model: string
  showPosMeanings: boolean
  showWordForms: boolean
  showExamples: boolean
  customPrompt: string
  disableThinking: boolean
}

export interface AzureConfig {
  apiKey: string
  region: string
}

export interface Settings {
  engine: EngineId
  targetLang: string
  autoTranslate: boolean
  hotkey: string
  launchAtLogin: boolean
  closeToTray: boolean
  hideOnBlur: boolean
  translateClipboardOnShow: boolean
  searchAlwaysOnTop: boolean
  theme: ThemeMode
  historyLimit: number
  openai: OpenAIConfig
  azure: AzureConfig
}

export interface TokenUsage {
  promptTokens: number
  completionTokens: number
  totalTokens: number
}

export interface TranslateRequest {
  text: string
  from: string
  to: string
  engine?: EngineId
  skipHistory?: boolean
}

export interface TranslateResult {
  text: string
  detectedLang: string
  engine: EngineId
  engineLabel: string
  latency: number
  usage?: TokenUsage
  reversed?: boolean
  actualFrom?: string
  actualTo?: string
}

export interface HistoryItem {
  id: string
  sourceText: string
  translatedText: string
  from: string
  to: string
  detectedLang: string
  engine: EngineId
  engineLabel: string
  createdAt: number
}

export interface AppInfo {
  name: string
  version: string
  electron: string
}

export interface OpenWithPayload {
  sourceText: string
  translatedText: string
  from: string
  to: string
  engineLabel: string
}

export interface PreloadApi {
  translate(req: TranslateRequest): Promise<TranslateResult>
  getSettings(): Promise<Settings>
  saveSettings(patch: Partial<Settings>): Promise<Settings>
  getHistory(): Promise<HistoryItem[]>
  deleteHistory(id: string): Promise<HistoryItem[]>
  clearHistory(): Promise<void>
  copyText(text: string): Promise<void>
  readClipboard(): Promise<string>
  hideSearch(): Promise<void>
  resizeSearch(height: number): Promise<void>
  showMainWindow(): Promise<void>
  openMainWith(payload: OpenWithPayload): Promise<void>
  getAppInfo(): Promise<AppInfo>
  quitApp(): Promise<void>
  onSearchFill(cb: (text: string) => void): () => void
  onOpenWith(cb: (payload: OpenWithPayload) => void): () => void
}