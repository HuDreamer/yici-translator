import { USER_AGENT, fetchWithTimeout } from '../utils'
import { normalizeLang } from '../../shared/langs'

function mapLang(code: string): string {
  if (code === 'auto') return 'auto'
  return code
}

export async function translateGoogleSegment(
  text: string,
  from: string,
  to: string
): Promise<{ text: string; detectedLang: string }> {
  const url =
    'https://translate.googleapis.com/translate_a/single?client=gtx' +
    `&sl=${encodeURIComponent(mapLang(from))}` +
    `&tl=${encodeURIComponent(mapLang(to))}` +
    `&dt=t&q=${encodeURIComponent(text)}`
  const res = await fetchWithTimeout(url, { headers: { 'User-Agent': USER_AGENT } }, 15000)
  if (!res.ok) throw new Error(`谷歌翻译服务返回异常（${res.status}）`)
  const data = (await res.json()) as unknown[]
  const segments = Array.isArray(data?.[0]) ? (data[0] as unknown[]) : []
  const translated = segments
    .map((seg) => (Array.isArray(seg) ? String(seg[0] ?? '') : ''))
    .join('')
  if (!translated) throw new Error('谷歌翻译未返回结果')
  return {
    text: translated,
    detectedLang: normalizeLang(typeof data?.[2] === 'string' ? (data[2] as string) : '')
  }
}