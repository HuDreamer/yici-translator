import { useEffect, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, ReactElement } from 'react'
import type { EngineId, Settings } from '../../../shared/types'
import { TARGET_LANGUAGES } from '../../../shared/langs'
import { IconCheck } from '../components/Icons'
import { errorText } from '../utils'

interface Props {
  settings: Settings | null
  onChanged: (settings: Settings) => void
}

const ENGINE_OPTIONS: Array<{ id: EngineId; name: string; desc: string }> = [
  { id: 'free', name: '免费接口', desc: '无需密钥，开箱即用。微软翻译优先，谷歌备用。' },
  {
    id: 'azure',
    name: '微软翻译 Azure',
    desc: '官方 API，质量稳定。需填写 Azure 订阅密钥，每月 200 万字符免费额度。'
  },
  {
    id: 'openai',
    name: 'AI 大模型',
    desc: 'OpenAI 兼容接口，可接 DeepSeek、通义千问、Kimi 等，译文更自然。'
  }
]

const THEMES: Array<{ value: Settings['theme']; label: string }> = [
  { value: 'system', label: '跟随系统' },
  { value: 'light', label: '浅色' },
  { value: 'dark', label: '深色' }
]

function formatHotkey(hotkey: string): string {
  return hotkey
    .split('+')
    .map((part) => {
      if (part === 'Control') return 'Ctrl'
      if (part === 'Super') return 'Win'
      return part
    })
    .join(' + ')
}

function Toggle({
  checked,
  onChange
}: {
  checked: boolean
  onChange: (value: boolean) => void
}): ReactElement {
  return (
    <button
      type="button"
      className={`switch${checked ? ' on' : ''}`}
      aria-pressed={checked}
      onClick={() => onChange(!checked)}
    >
      <span className="switch-thumb" />
    </button>
  )
}

export default function SettingsPage({ settings, onChanged }: Props) {
  const [recording, setRecording] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testMessage, setTestMessage] = useState('')
  const [testOk, setTestOk] = useState(false)
  const [appInfo, setAppInfo] = useState<{ version: string; electron: string } | null>(null)
  const [customPromptDraft, setCustomPromptDraft] = useState('')

  useEffect(() => {
    window.api.getAppInfo().then(setAppInfo)
  }, [])

  useEffect(() => {
    setCustomPromptDraft(settings?.openai.customPrompt || '')
  }, [settings?.openai.customPrompt])

  if (!settings) return <div className="settings-page" />

  const update = async (patch: Partial<Settings>): Promise<void> => {
    const next = await window.api.saveSettings(patch)
    onChanged(next)
    setTestMessage('')
  }

  const testConnection = async (): Promise<void> => {
    setTesting(true)
    setTestMessage('')
    try {
      const result = await window.api.translate({
        text: 'Hello, world. This is a connection test.',
        from: 'en',
        to: 'zh-CN',
        engine: settings.engine,
        skipHistory: true
      })
      setTestOk(true)
      setTestMessage(`连接成功：${result.text}（${result.latency}ms）`)
    } catch (e) {
      setTestOk(false)
      setTestMessage(`连接失败：${errorText(e)}`)
    } finally {
      setTesting(false)
    }
  }

  const handleHotkeyKeyDown = (e: ReactKeyboardEvent): void => {
    if (!recording) return
    e.preventDefault()
    e.stopPropagation()
    if (e.key === 'Escape') {
      setRecording(false)
      return
    }
    const mods: string[] = []
    if (e.ctrlKey) mods.push('Control')
    if (e.shiftKey) mods.push('Shift')
    if (e.altKey) mods.push('Alt')
    if (e.metaKey) mods.push('Super')
    if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return
    if (!mods.length) return
    let key = e.key
    if (key === ' ') key = 'Space'
    else if (key.length === 1) key = key.toUpperCase()
    void update({ hotkey: [...mods, key].join('+') })
    setRecording(false)
  }

  return (
    <div className="settings-page">
      <div className="page-head">
        <div>
          <h1 className="page-title">设置</h1>
          <p className="page-sub">配置翻译服务与使用习惯</p>
        </div>
      </div>

      <section className="settings-section">
        <h2>翻译服务</h2>
        <p className="section-desc">选择默认使用的翻译引擎，配置只保存在本机</p>
        <div className="engine-grid">
          {ENGINE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              className={`engine-card${settings.engine === opt.id ? ' selected' : ''}`}
              onClick={() => void update({ engine: opt.id })}
            >
              <div className="engine-name">
                {opt.name}
                {settings.engine === opt.id && <IconCheck width={14} height={14} />}
              </div>
              <div className="engine-desc">{opt.desc}</div>
            </button>
          ))}
        </div>

        {settings.engine === 'azure' && (
          <div className="engine-config">
            <div className="field-row">
              <div>
                <div className="field-label">订阅密钥</div>
                <div className="field-desc">Azure 门户 → 翻译器资源 → 密钥和终结点</div>
              </div>
              <input
                type="password"
                value={settings.azure.apiKey}
                placeholder="粘贴 Azure 密钥"
                onChange={(e) =>
                  void update({ azure: { ...settings.azure, apiKey: e.target.value } })
                }
              />
            </div>
            <div className="field-row">
              <div>
                <div className="field-label">区域</div>
                <div className="field-desc">例如 eastasia、eastus，留空则使用全局终结点</div>
              </div>
              <input
                type="text"
                value={settings.azure.region}
                placeholder="eastasia"
                onChange={(e) =>
                  void update({ azure: { ...settings.azure, region: e.target.value } })
                }
              />
            </div>
          </div>
        )}

        {settings.engine === 'openai' && (
          <div className="engine-config">
            <div className="field-row">
              <div>
                <div className="field-label">API 地址</div>
                <div className="field-desc">OpenAI 兼容的 Base URL，例如 https://api.deepseek.com/v1</div>
              </div>
              <input
                type="text"
                value={settings.openai.baseUrl}
                placeholder="https://api.deepseek.com/v1"
                onChange={(e) =>
                  void update({ openai: { ...settings.openai, baseUrl: e.target.value } })
                }
              />
            </div>
            <div className="field-row">
              <div>
                <div className="field-label">API Key</div>
                <div className="field-desc">仅保存在本机，不会上传</div>
              </div>
              <input
                type="password"
                value={settings.openai.apiKey}
                placeholder="sk-..."
                onChange={(e) =>
                  void update({ openai: { ...settings.openai, apiKey: e.target.value } })
                }
              />
            </div>
            <div className="field-row">
              <div>
                <div className="field-label">模型</div>
                <div className="field-desc">例如 deepseek-chat、qwen-plus、moonshot-v1-8k</div>
              </div>
              <input
                type="text"
                value={settings.openai.model}
                placeholder="deepseek-chat"
                onChange={(e) =>
                  void update({ openai: { ...settings.openai, model: e.target.value } })
                }
              />
            </div>
            <div className="field-row">
              <div>
                <div className="field-label">关闭深度思考（加速）</div>
                <div className="field-desc">
                  对 DeepSeek、通义千问等常见服务商自动关闭思考模式，减少等待
                </div>
              </div>
              <Toggle
                checked={settings.openai.disableThinking}
                onChange={(v) =>
                  void update({ openai: { ...settings.openai, disableThinking: v } })
                }
              />
            </div>
            <div className="ai-block">
              <div className="ai-block-head">
                <div className="field-label">AI 回复内容</div>
                <div className="field-desc">
                  开启后查单词会附带词典信息；翻译句子不受影响。仅 AI 大模型引擎生效。
                </div>
              </div>
              <div className="field-row">
                <div>
                  <div className="field-label">词性与多义项</div>
                  <div className="field-desc">列出常见词性和对应的中文释义</div>
                </div>
                <Toggle
                  checked={settings.openai.showPosMeanings}
                  onChange={(v) =>
                    void update({ openai: { ...settings.openai, showPosMeanings: v } })
                  }
                />
              </div>
              <div className="field-row">
                <div>
                  <div className="field-label">同根词与词形变化</div>
                  <div className="field-desc">复数、过去式、比较级等相关词形</div>
                </div>
                <Toggle
                  checked={settings.openai.showWordForms}
                  onChange={(v) =>
                    void update({ openai: { ...settings.openai, showWordForms: v } })
                  }
                />
              </div>
              <div className="field-row">
                <div>
                  <div className="field-label">例句</div>
                  <div className="field-desc">给出 1-2 个英文例句并附中文翻译</div>
                </div>
                <Toggle
                  checked={settings.openai.showExamples}
                  onChange={(v) =>
                    void update({ openai: { ...settings.openai, showExamples: v } })
                  }
                />
              </div>
              <div className="field-row">
                <div>
                  <div className="field-label">自定义提示词</div>
                  <div className="field-desc">附加到系统提示词末尾，例如「优先给出考研常见释义」</div>
                </div>
                <textarea
                  className="prompt-textarea"
                  value={customPromptDraft}
                  placeholder="可选，留空则不追加"
                  rows={3}
                  onChange={(e) => setCustomPromptDraft(e.target.value)}
                  onBlur={() => {
                    if (customPromptDraft !== settings.openai.customPrompt) {
                      void update({
                        openai: { ...settings.openai, customPrompt: customPromptDraft }
                      })
                    }
                  }}
                />
              </div>
            </div>
          </div>
        )}

        <div className="test-row">
          <button className="btn" onClick={() => void testConnection()} disabled={testing}>
            {testing ? '测试中…' : '测试连接'}
          </button>
          {testMessage && (
            <span className={`test-message ${testOk ? 'ok' : 'fail'}`}>{testMessage}</span>
          )}
        </div>
      </section>

      <section className="settings-section">
        <h2>通用</h2>
        <div className="field-row">
          <div>
            <div className="field-label">默认目标语言</div>
            <div className="field-desc">查词框与翻译页的默认译文语言</div>
          </div>
          <select
            value={settings.targetLang}
            onChange={(e) => void update({ targetLang: e.target.value })}
          >
            {TARGET_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field-row">
          <div>
            <div className="field-label">唤起查词框</div>
            <div className="field-desc">在任意界面按下快捷键，立即查词翻译</div>
          </div>
          <button
            className={`hotkey-input${recording ? ' recording' : ''}`}
            onClick={() => setRecording(true)}
            onKeyDown={handleHotkeyKeyDown}
            onBlur={() => setRecording(false)}
          >
            {recording ? '请按下新的快捷键…' : formatHotkey(settings.hotkey)}
          </button>
        </div>
        <div className="field-row">
          <div>
            <div className="field-label">自动翻译</div>
            <div className="field-desc">停止输入约 0.6 秒后自动翻译</div>
          </div>
          <Toggle
            checked={settings.autoTranslate}
            onChange={(v) => void update({ autoTranslate: v })}
          />
        </div>
        <div className="field-row">
          <div>
            <div className="field-label">开机自启</div>
            <div className="field-desc">登录 Windows 后自动在托盘运行</div>
          </div>
          <Toggle
            checked={settings.launchAtLogin}
            onChange={(v) => void update({ launchAtLogin: v })}
          />
        </div>
        <div className="field-row">
          <div>
            <div className="field-label">关闭时收到托盘</div>
            <div className="field-desc">点击关闭按钮不退出，继续在托盘运行</div>
          </div>
          <Toggle
            checked={settings.closeToTray}
            onChange={(v) => void update({ closeToTray: v })}
          />
        </div>
      </section>

      <section className="settings-section">
        <h2>查词框</h2>
        <div className="field-row">
          <div>
            <div className="field-label">置顶显示</div>
            <div className="field-desc">查词框始终显示在其他窗口上方</div>
          </div>
          <Toggle
            checked={settings.searchAlwaysOnTop}
            onChange={(v) => void update({ searchAlwaysOnTop: v })}
          />
        </div>
        <div className="field-row">
          <div>
            <div className="field-label">失焦自动隐藏</div>
            <div className="field-desc">点击其他窗口时自动收起查词框</div>
          </div>
          <Toggle
            checked={settings.hideOnBlur}
            onChange={(v) => void update({ hideOnBlur: v })}
          />
        </div>
        <div className="field-row">
          <div>
            <div className="field-label">自动填入剪贴板内容</div>
            <div className="field-desc">唤出时若剪贴板有新复制的文字，自动填入并翻译</div>
          </div>
          <Toggle
            checked={settings.translateClipboardOnShow}
            onChange={(v) => void update({ translateClipboardOnShow: v })}
          />
        </div>
      </section>

      <section className="settings-section">
        <h2>外观</h2>
        <div className="field-row">
          <div>
            <div className="field-label">主题</div>
            <div className="field-desc">默认跟随 Windows 系统深浅色</div>
          </div>
          <div className="segmented">
            {THEMES.map((t) => (
              <button
                key={t.value}
                className={settings.theme === t.value ? 'active' : ''}
                onClick={() => void update({ theme: t.value })}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="settings-section">
        <h2>关于</h2>
        <div className="about-lines">
          <span>译词 v{appInfo?.version || '1.0.0'}</span>
          <span>Electron {appInfo?.electron || ''}</span>
          <span>所有设置与翻译历史均保存在本机，不会上传。</span>
        </div>
      </section>
    </div>
  )
}