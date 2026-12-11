import { useEffect, useRef, useState } from 'react'
import type { OpenWithPayload, Settings, TranslateResult } from '../../../shared/types'
import { LANGUAGES, TARGET_LANGUAGES, langLabel } from '../../../shared/langs'
import { IconCheck, IconCopy, IconPaste, IconSwap } from '../components/Icons'
import { errorText } from '../utils'

interface Props {
  settings: Settings | null
  openPayload: OpenWithPayload | null
  onConsumePayload: () => void
}

export default function TranslatePage({ settings, openPayload, onConsumePayload }: Props) {
  const [text, setText] = useState('')
  const [from, setFrom] = useState('auto')
  const [to, setTo] = useState('zh-CN')
  const [result, setResult] = useState<TranslateResult | null>(null)
  const [fastResult, setFastResult] = useState<TranslateResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const seq = useRef(0)
  const timer = useRef<number | null>(null)

  useEffect(() => {
    if (settings?.targetLang) setTo(settings.targetLang)
  }, [settings?.targetLang])

  useEffect(() => {
    if (!openPayload) return
    setText(openPayload.sourceText)
    setResult({
      text: openPayload.translatedText,
      detectedLang: '',
      engine: 'free',
      engineLabel: openPayload.engineLabel,
      latency: 0
    })
    setFrom(openPayload.from || 'auto')
    setTo(openPayload.to || 'zh-CN')
    setFastResult(null)
    setError('')
    onConsumePayload()
  }, [openPayload])

  const doTranslate = async (value?: string): Promise<void> => {
    const source = (value ?? text).trim()
    if (!source) return
    const current = ++seq.current
    setLoading(true)
    setError('')
    setFastResult(null)
    if (settings?.engine === 'openai') {
      void window.api
        .translate({ text: source, from, to, engine: 'free', skipHistory: true })
        .then((fast) => {
          if (current === seq.current) setFastResult(fast)
        })
        .catch(() => {})
    }
    try {
      const res = await window.api.translate({ text: source, from, to })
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
  }

  useEffect(() => {
    if (!settings?.autoTranslate) return
    if (timer.current) window.clearTimeout(timer.current)
    if (!text.trim()) {
      setResult(null)
      setFastResult(null)
      setError('')
      setLoading(false)
      return
    }
    timer.current = window.setTimeout(() => void doTranslate(text), 600)
    return () => {
      if (timer.current) window.clearTimeout(timer.current)
    }
  }, [text, from, to, settings?.autoTranslate])

  const swapLanguages = (): void => {
    if (from === 'auto') {
      setFrom(to)
      setTo(result?.detectedLang || 'en')
    } else {
      const prevFrom = from
      setFrom(to)
      setTo(prevFrom)
    }
  }

  const copyResult = async (): Promise<void> => {
    if (!result?.text) return
    await window.api.copyText(result.text)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  const pasteText = async (): Promise<void> => {
    const clip = await window.api.readClipboard()
    if (clip) {
      setText(clip)
      if (!settings?.autoTranslate) void doTranslate(clip)
    }
  }

  return (
    <div className="translate-page">
      <div className="page-head">
        <div>
          <h1 className="page-title">翻译</h1>
          <p className="page-sub">输入或粘贴文本，自动检测语言</p>
        </div>
        <div className="lang-bar">
          <select value={from} onChange={(e) => setFrom(e.target.value)}>
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
          <button className="icon-btn" title="交换语言" onClick={swapLanguages}>
            <IconSwap />
          </button>
          <select value={to} onChange={(e) => setTo(e.target.value)}>
            {TARGET_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="panels">
        <section className="panel">
          <div className="panel-head">
            <span>原文</span>
            <span>{text.length} / 8000</span>
          </div>
          <textarea
            value={text}
            placeholder="输入要翻译的内容…"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault()
                void doTranslate()
              }
            }}
          />
          <div className="panel-foot">
            <button className="btn ghost" onClick={() => void pasteText()}>
              <IconPaste />
              粘贴
            </button>
            <div className="foot-right">
              <button className="btn ghost" onClick={() => setText('')} disabled={!text}>
                清空
              </button>
              <button
                className="btn primary"
                onClick={() => void doTranslate()}
                disabled={loading || !text.trim()}
              >
                {loading ? '翻译中…' : '翻译'}
              </button>
            </div>
          </div>
        </section>

        <section className="panel result-panel">
          <div className="panel-head">
            <span>译文</span>
            {result && (
              <span
                className="engine-tag"
                title={
                  result.usage
                    ? `输入 ${result.usage.promptTokens} tokens，输出 ${result.usage.completionTokens} tokens`
                    : undefined
                }
              >
                {result.engineLabel}
                {result.usage ? ` · ${result.usage.totalTokens} tokens` : ''}
                {result.latency > 0 ? ` · ${result.latency}ms` : ''}
              </span>
            )}
          </div>
          <div className="result-body">
            {fastResult && (
              <div className="fast-preview">
                <div className="fast-preview-head">
                  快速参考 · {fastResult.engineLabel} · {fastResult.latency}ms
                </div>
                <div className="fast-preview-text">{fastResult.text}</div>
              </div>
            )}
            <div className="ai-result">
              {loading && !result ? (
                fastResult ? (
                  <div className="ai-pending">AI 翻译中…</div>
                ) : (
                  <div className="loading-dots">
                    <span />
                    <span />
                    <span />
                  </div>
                )
              ) : error ? (
                <div className="error-text">{error}</div>
              ) : result ? (
                <div className="result-text">{result.text}</div>
              ) : (
                !fastResult && <div className="placeholder">译文将显示在这里</div>
              )}
            </div>
          </div>
          <div className="panel-foot">
            <span className="detected">
              {result?.reversed
                ? `已自动反向：${langLabel(result.actualFrom || '')} → ${langLabel(result.actualTo || '')}`
                : result?.detectedLang
                  ? `检测到：${langLabel(result.detectedLang)}`
                  : ''}
            </span>
            <button className="btn ghost" onClick={() => void copyResult()} disabled={!result}>
              {copied ? <IconCheck /> : <IconCopy />}
              {copied ? '已复制' : '复制'}
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}