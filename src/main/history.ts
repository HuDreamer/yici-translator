import { app } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import type { HistoryItem } from '../shared/types'
import { getSettings } from './settings'

function historyPath(): string {
  return path.join(app.getPath('userData'), 'history.json')
}

function readAll(): HistoryItem[] {
  try {
    const raw = fs.readFileSync(historyPath(), 'utf-8')
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as HistoryItem[]) : []
  } catch {
    return []
  }
}

function writeAll(items: HistoryItem[]): void {
  try {
    fs.mkdirSync(path.dirname(historyPath()), { recursive: true })
    fs.writeFileSync(historyPath(), JSON.stringify(items, null, 2), 'utf-8')
  } catch (error) {
    console.error('保存历史记录失败', error)
  }
}

export function getHistory(): HistoryItem[] {
  return readAll()
}

export function addHistory(item: HistoryItem): void {
  const limit = Math.max(50, getSettings().historyLimit || 500)
  let items = readAll()
  items = items.filter((it) => !(it.sourceText === item.sourceText && it.to === item.to))
  items.unshift(item)
  writeAll(items.slice(0, limit))
}

export function deleteHistory(id: string): HistoryItem[] {
  const items = readAll().filter((it) => it.id !== id)
  writeAll(items)
  return items
}

export function clearHistory(): void {
  writeAll([])
}