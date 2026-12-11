import { USER_AGENT, fetchWithTimeout } from '../utils'
import { normalizeLang } from '../../shared/langs'

interface BingParams {
  key: string
  token: string
  ig: string
  expires: number
}

interface BingSegmentResult {
  text: string
  detectedLang: string
}

let cache: BingParams | null = null

function mapLang(code: string): string {
  if (code === 'auto') return 'auto-detect'
  if (code === 'zh-CN') return 'zh-Hans'
  if (code === 'zh-TW') return 'zh-Hant'
  return code
}

async function fetchParams(force = false): Promise<BingParams> {
  if (!force && cache && cache.expires > Date.now()) return cache
  const res = await fetchWithTimeout(
    'https://www.bing.com/translator?mkt=zh-CN',
    { headers: { 'User-Agent': USER_AGENT } },
    10000
  )
  if (!res.ok) throw new Error('无法连接微软翻译服务')
  const html = await res.text()
  const paramMatch = html.match(/params_AbusePreventionHelper\s*=\s*\[(\d+),\s*"([^"]+)",\s*(\d+)\]/)
  const igMatch = html.match(/IG:"([^"]+)"/)
  if (!paramMatch || !igMatch) throw new Error('微软翻译接口解析失败')
  cache = {
    key: paramMatch[1],
    token: paramMatch[2],
    ig: igMatch[1],
    expires: Date.now() + 8 * 60 * 1000
  }
  return cache
}

export async function translateBingSegment(
  text: string,
  from: string,
  to: string
): Promise<BingSegmentResult> {
  const params = await fetchParams()
  const body = new URLSearchParams({
    fromLang: mapLang(from),
    text,
    to: mapLang(to),
    token: params.token,
    key: params.key
  })
  const res = await fetchWithTimeout(
    `https://www.bing.com/ttranslatev3?isVertical=1&IG=${encodeURIComponent(params.ig)}&IID=translator.5028.1`,
    {
      method: 'POST',
      headers: {
        'User-Agent': USER_AGENT,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: body.toString()
    },
    15000
  )
  if (!res.ok) {
    cache = null
    throw new Error(`微软翻译服务返回异常（${res.status}）`)
  }
  const data = (await res.json()) as
    | Array<{
        detectedLanguage?: { language?: string }
        translations?: Array<{ text?: string }>
      }>
    | {
        detectedLanguage?: { language?: string }
        translations?: Array<{ text?: string }>
        statusCode?: number
      }
  const payload = Array.isArray(data) ? data[0] : data
  const translated = payload?.translations?.[0]?.text
  if (!translated) {
    cache = null
    throw new Error('微软翻译未返回结果')
  }
  return {
    text: translated,
    detectedLang: normalizeLang(payload?.detectedLanguage?.language || '')
  }
}