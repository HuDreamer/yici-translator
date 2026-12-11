import { useEffect, useMemo, useState } from 'react'
import type { HistoryItem } from '../../../shared/types'
import { langLabel } from '../../../shared/langs'
import { IconSearch, IconTrash } from '../components/Icons'

interface Props {
  onUse: (item: HistoryItem) => void
}

function formatTime(ts: number): string {
  const d = new Date(ts)
  const now = new Date()
  const pad = (n: number): string => String(n).padStart(2, '0')
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  if (d.toDateString() === now.toDateString()) return `今天 ${hm}`
  const yesterday = new Date(now.getTime() - 86400000)
  if (d.toDateString() === yesterday.toDateString()) return `昨天 ${hm}`
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${hm}`
}

export default function HistoryPage({ onUse }: Props) {
  const [items, setItems] = useState<HistoryItem[]>([])
  const [query, setQuery] = useState('')

  useEffect(() => {
    window.api.getHistory().then(setItems)
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter(
      (it) =>
        it.sourceText.toLowerCase().includes(q) || it.translatedText.toLowerCase().includes(q)
    )
  }, [items, query])

  const remove = async (id: string): Promise<void> => {
    const next = await window.api.deleteHistory(id)
    setItems(next)
  }

  const clearAll = async (): Promise<void> => {
    await window.api.clearHistory()
    setItems([])
  }

  return (
    <div className="history-page">
      <div className="page-head">
        <div>
          <h1 className="page-title">历史</h1>
          <p className="page-sub">最近的翻译记录，保存在本机</p>
        </div>
        <div className="history-tools">
          <div className="search-input">
            <IconSearch />
            <input
              value={query}
              placeholder="搜索历史"
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <button className="btn ghost" onClick={() => void clearAll()} disabled={!items.length}>
            清空全部
          </button>
        </div>
      </div>

      <div className="history-list">
        {filtered.length === 0 ? (
          <div className="empty-state">{items.length ? '没有匹配的记录' : '还没有翻译记录'}</div>
        ) : (
          filtered.map((item) => (
            <div key={item.id} className="history-item" onClick={() => onUse(item)}>
              <div className="history-main">
                <div className="history-source">{item.sourceText}</div>
                <div className="history-target">{item.translatedText}</div>
              </div>
              <div className="history-side">
                <div className="history-meta">
                  <span>{formatTime(item.createdAt)}</span>
                  <span>
                    {item.from === 'auto' ? '自动' : langLabel(item.from)} → {langLabel(item.to)}
                  </span>
                </div>
                <button
                  className="icon-btn danger"
                  title="删除记录"
                  onClick={(e) => {
                    e.stopPropagation()
                    void remove(item.id)
                  }}
                >
                  <IconTrash />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}