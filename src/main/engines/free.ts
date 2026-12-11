import { splitText } from '../utils'
import type { TranslateResult } from '../../shared/types'
import { translateBingSegment } from './bing'
import { translateGoogleSegment } from './google'

interface SegmentResult {
  text: string
  detectedLang: string
}

async function translateSegments(
  fn: (text: string, from: string, to: string) => Promise<SegmentResult>,
  text: string,
  from: string,
  to: string,
  maxLen: number
): Promise<SegmentResult> {
  const parts = splitText(text, maxLen)
  const results: SegmentResult[] = []
  for (const part of parts) {
    results.push(await fn(part, from, to))
  }
  return {
    text: results.map((r) => r.text).join(''),
    detectedLang: results[0]?.detectedLang || ''
  }
}

export async function translateFree(
  text: string,
  from: string,
  to: string
): Promise<Omit<TranslateResult, 'latency'>> {
  let bingError = ''
  try {
    const result = await translateSegments(translateBingSegment, text, from, to, 900)
    return { ...result, engine: 'free', engineLabel: '微软翻译 · 免费' }
  } catch (error) {
    bingError = error instanceof Error ? error.message : String(error)
    console.warn('[free] 微软通道失败：', bingError)
  }
  try {
    const result = await translateSegments(translateGoogleSegment, text, from, to, 1700)
    return { ...result, engine: 'free', engineLabel: '谷歌翻译 · 免费' }
  } catch (error) {
    const googleError = error instanceof Error ? error.message : String(error)
    throw new Error(`免费翻译接口暂时不可用（${bingError}；${googleError}）`)
  }
}