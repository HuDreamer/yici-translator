import { useEffect, useState } from 'react'
import type { OpenWithPayload, Settings } from '../../shared/types'
import TranslatePage from './pages/TranslatePage'
import HistoryPage from './pages/HistoryPage'
import SettingsPage from './pages/SettingsPage'
import { IconHistory, IconSettings, IconTranslate } from './components/Icons'

type Page = 'translate' | 'history' | 'settings'

const NAV_ITEMS: Array<{ key: Page; label: string; icon: typeof IconTranslate }> = [
  { key: 'translate', label: '翻译', icon: IconTranslate },
  { key: 'history', label: '历史', icon: IconHistory },
  { key: 'settings', label: '设置', icon: IconSettings }
]

function applyTheme(theme: Settings['theme']): void {
  if (theme === 'light' || theme === 'dark') {
    document.documentElement.dataset.theme = theme
  } else {
    delete document.documentElement.dataset.theme
  }
}

export default function MainApp() {
  const [page, setPage] = useState<Page>('translate')
  const [settings, setSettings] = useState<Settings | null>(null)
  const [version, setVersion] = useState('')
  const [openPayload, setOpenPayload] = useState<OpenWithPayload | null>(null)

  useEffect(() => {
    window.api.getSettings().then((s) => {
      setSettings(s)
      applyTheme(s.theme)
    })
    window.api.getAppInfo().then((info) => setVersion(info.version))
    const off = window.api.onOpenWith((payload) => {
      setOpenPayload(payload)
      setPage('translate')
    })
    return off
  }, [])

  const handleSettingsChanged = (next: Settings): void => {
    setSettings(next)
    applyTheme(next.theme)
  }

  const handleUseHistory = (item: {
    sourceText: string
    translatedText: string
    from: string
    to: string
    engineLabel: string
  }): void => {
    setOpenPayload(item)
    setPage('translate')
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">译</div>
          <div className="brand-name">译词</div>
        </div>
        <nav className="nav">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.key}
                className={`nav-item${page === item.key ? ' active' : ''}`}
                onClick={() => setPage(item.key)}
              >
                <Icon />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>
        <div className="sidebar-foot">
          <div className="hotkey-hint">
            <span className="hotkey-kbd">
              {settings?.hotkey
                ? settings.hotkey
                    .split('+')
                    .map((part) => (part === 'Control' ? 'Ctrl' : part))
                    .join(' + ')
                : 'Ctrl + Alt + D'}
            </span>
            <span>快速查词</span>
          </div>
          <div className="version">v{version || '1.0.0'}</div>
        </div>
      </aside>
      <main className="main">
        {page === 'translate' && (
          <TranslatePage
            settings={settings}
            openPayload={openPayload}
            onConsumePayload={() => setOpenPayload(null)}
          />
        )}
        {page === 'history' && <HistoryPage onUse={handleUseHistory} />}
        {page === 'settings' && (
          <SettingsPage settings={settings} onChanged={handleSettingsChanged} />
        )}
      </main>
    </div>
  )
}