import { fetchWithTimeout } from '../utils'
import { normalizeLang } from '../../shared/langs'
import type { AzureConfig } from '../../shared/types'

function mapLang(code: string): string {
  if (code === 'zh-CN') return 'zh-Hans'
  if (code === 'zh-TW') return 'zh-Hant'
  return code
}

export async function translateAzure(
  text: string,
  from: string,
  to: string,
  config: AzureConfig
): Promise<{ text: string; detectedLang: string }> {
  if (!config.apiKey) throw new Error('尚未配置 Azure 翻译密钥，请在设置中填写')
  const params = new URLSearchParams({ 'api-version': '3.0' })
  if (from !== 'auto') params.set('from', mapLang(from))
  params.set('to', mapLang(to))
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Ocp-Apim-Subscription-Key': config.apiKey
  }
  if (config.region) headers['Ocp-Apim-Subscription-Region'] = config.region
  const res = await fetchWithTimeout(
    `https://api.cognitive.microsofttranslator.com/translate?${params.toString()}`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify([{ Text: text }])
    },
    30000
  )
  if (res.status === 401 || res.status === 403) {
    throw new Error('Azure 翻译密钥无效或无权访问，请检查密钥与区域')
  }
  if (!res.ok) throw new Error(`Azure 翻译服务返回异常（${res.status}）`)
  const data = (await res.json()) as Array<{
    detectedLanguage?: { language?: string }
    translations?: Array<{ text?: string }>
  }>
  const translated = data?.[0]?.translations?.[0]?.text
  if (!translated) throw new Error('Azure 翻译未返回结果')
  return {
    text: translated,
    detectedLang: normalizeLang(data[0]?.detectedLanguage?.language || from)
  }
}