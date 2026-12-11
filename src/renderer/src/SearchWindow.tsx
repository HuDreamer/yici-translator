import { useEffect, useRef, useState } from 'react'
import type { Settings, TranslateResult } from '../../shared/types'
import { langLabel } from '../../shared/langs'
import { IconCheck, IconClose, IconCopy, IconExternal, IconSearch } from './components/Icons'
import { errorText } from './utils'

function applyTheme(theme: Settings['theme']): void {
  if (theme === 'light' || theme === 'dark') {
    document.documentElement.dataset.theme = theme
  } else {
    delete document.documentElement.dataset.theme
  }
}

export default function SearchWindow() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [text, setText] = useState('')
  const [result, setResult] = useState<TranslateResult | null>(null)
  const [fastResult, setFastResult] = useState<TranslateResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [animKey, setAnimKey] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const seq = useRef(0)

  useEffect(() => {
    window.api.getSettings().then((s) => {
      setSettings(s)
      applyTheme(s.theme)
    })
    const off = window.api.onSearchFill((value) => {
      setText(value)
      setResult(null)
      setFastResult(null)
      setError('')
      setLoading(false)
      setCopied(false)
      setAnimKey((k) => k + 1)
      const focusInput = (): void => {
        inputRef.current?.focus()
        if (value) inputRef.current?.select()
      }
      requestAnimationFrame(focusInput)
      window.setTimeout(focusInput, 160)
    })
    const onWindowFocus = (): void => {
      inputRef.current?.focus()
    }
    window.addEventListener('focus', onWindowFocus)
    return () => {
      off()
      window.removeEventListener('focus', onWindowFocus)
    }
  }, [])

  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const observer = new ResizeObserver(() => {
      const height = Math.ceil(el.getBoundingClientRect().height + 14)
      window.api.resizeSearch(height)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!settings) return
    if (!text.trim()) {
      setResult(null)
      setFastResult(null)
      setError('')
      setLoading(false)
      window.api.resizeSearch(88)
      return
    }
    const timer = window.setTimeout(async () => {
      const current = ++seq.current
      setLoading(true)
      setError('')
      setFastResult(null)
      if (settings.engine === 'openai') {
        void window.api
          .translate({
            text: text.trim(),
            from: 'auto',
            to: settings.targetLang,
            engine: 'free',
            skipHistory: true
          })
          .then((fast) => {
            if (current === seq.current) setFastResult(fast)
          })
          .catch(() => {})
      }
      try {
        const res = await window.api.translate({
          text: text.trim(),
          from: 'auto',
          to: settings.targetLang
        })
        if (current === seq.current) {
          setResult(res)
          setLoading(false)
        }
      } catch (e) {
        if (current === seq.current) {
          setError(errorText(e))
          setLoading(false)
        }
      }
    }, 350)
    return () => window.clearTimeout(timer)
  }, [text, settings])

  const copyResult = async (): Promise<void> => {
    if (!result?.text) return
    await window.api.copyText(result.text)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  const openInMain = async (): Promise<void> => {
    if (!result) return
    await window.api.openMainWith({
      sourceText: text,
      translatedText: result.text,
      from: result.actualFrom || 'auto',
      to: result.actualTo || settings?.targetLang || 'zh-CN',
      engineLabel: result.engineLabel
    })
    await window.api.hideSearch()
  }

  return (
    <div className="search-root" ref={rootRef}>
      <div className="search-box" key={animKey}>
        <div className="search-input-row">
          <IconSearch className="search-leading" />
          <input
            ref={inputRef}
            className="search-input"
            value={text}
            placeholder="输入或粘贴文字，即时翻译"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault()
                void window.api.hideSearch()
              } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && result) {
                e.preventDefault()
                void copyResult()
              }
            }}
          />
          {loading && <div className="mini-spinner" />}
          {text && !loading && (
            <button className="icon-btn subtle" title="清空" onClick={() => setText('')}>
              <IconClose />
            </button>
          )}
          <div className="search-lang">
            {settings ? `自动 → ${langLabel(settings.targetLang)}` : ''}
          </div>
        </div>

        {(result || error || loading || fastResult) && text.trim() && (
          <div className="search-result">
            {fastResult && (
              <div className="search-fast-block">
                <div className="search-fast-label">
                  快速参考 · {fastResult.engineLabel} · {fastResult.latency}ms
                </div>
                <div className="search-fast-text">{fastResult.text}</div>
              </div>
            )}
            {error ? (
              <div className="search-error">{error}</div>
            ) : result ? (
              <>
                <div className="search-translated">{result.text}</div>
                <div className="search-meta">
                  <span>
                    {result.engineLabel}
                    {result.usage ? ` · ${result.usage.totalTokens} tokens` : ''}
                    {result.latency > 0 ? ` · ${result.latency}ms` : ''}
                    {result.reversed
                      ? ' · 已反向'
                      : result.detectedLang
                        ? ` · ${langLabel(result.detectedLang)}`
                        : ''}
                  </span>
                  <div className="search-actions">
                    <button className="btn small" onClick={() => void copyResult()}>
                      {copied ? <IconCheck /> : <IconCopy />}
                      {copied ? '已复制' : '复制译文'}
                    </button>
                    <button className="btn small" onClick={() => void openInMain()}>
                      <IconExternal />
                      主窗口
                    </button>
                  </div>
                </div>
              </>
            ) : loading ? (
              <div className="search-loading">正在翻译…</div>
            ) : null}
          </div>
        )}
      </div>
      <div className="search-hint">
        <span>Esc 关闭</span>
        <span>Ctrl + Enter 复制译文</span>
      </div>
    </div>
  )
}