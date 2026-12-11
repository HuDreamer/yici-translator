import { net } from 'electron'

export const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0'

export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 15000
): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await net.fetch(url, { ...init, signal: controller.signal })
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('请求超时，请检查网络连接')
    }
    throw error
  } finally {
    clearTimeout(timer)
  }
}

export function splitText(text: string, maxLen: number): string[] {
  if (text.length <= maxLen) return [text]
  const parts: string[] = []
  let rest = text
  while (rest.length > maxLen) {
    const window = rest.slice(0, maxLen)
    let cut = -1
    const separators = ['\n\n', '\n', '。', '！', '？', '. ', '! ', '? ', '；', ';', '，', ',', ' ']
    for (const sep of separators) {
      const idx = window.lastIndexOf(sep)
      if (idx > maxLen * 0.45) {
        cut = idx + sep.length
        break
      }
    }
    if (cut <= 0) cut = maxLen
    parts.push(rest.slice(0, cut))
    rest = rest.slice(cut)
  }
  if (rest) parts.push(rest)
  return parts
}