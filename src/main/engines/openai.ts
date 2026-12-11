import { fetchWithTimeout } from '../utils'
import { langLabel } from '../../shared/langs'
import type { OpenAIConfig, TokenUsage } from '../../shared/types'

export async function translateOpenAI(
  text: string,
  from: string,
  to: string,
  config: OpenAIConfig
): Promise<{ text: string; detectedLang: string; usage?: TokenUsage }> {
  if (!config.apiKey) throw new Error('尚未配置大模型 API Key，请在设置中填写')
  if (!config.baseUrl) throw new Error('尚未配置大模型 API 地址，请在设置中填写')
  const baseUrl = config.baseUrl.replace(/\/+$/, '')
  const fromHint = from === 'auto' ? '' : `原文语言是${langLabel(from)}。`
  const systemPrompt =
    `你是一名专业翻译引擎。${fromHint}请把用户提供的文本翻译成${langLabel(to)}。` +
    '要求：只输出译文本身，不要任何解释、注释或引号；保留原文的段落、换行与格式；语气与原文保持一致。'
  const res = await fetchWithTimeout(
    `${baseUrl}/chat/completions`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`
      },
      body: JSON.stringify({
        model: config.model,
        temperature: 0.2,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: text }
        ]
      })
    },
    60000
  )
  if (res.status === 401 || res.status === 403) {
    throw new Error('大模型 API Key 无效或已过期，请检查设置')
  }
  if (res.status === 429) throw new Error('大模型接口请求过于频繁，请稍后再试')
  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    throw new Error(`大模型接口返回异常（${res.status}）${detail ? `：${detail.slice(0, 200)}` : ''}`)
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>
    usage?: {
      prompt_tokens?: number
      completion_tokens?: number
      total_tokens?: number
    } | null
  }
  const content = data?.choices?.[0]?.message?.content?.trim()
  if (!content) throw new Error('大模型未返回翻译结果')
  let usage: TokenUsage | undefined
  if (data.usage) {
    const promptTokens = data.usage.prompt_tokens ?? 0
    const completionTokens = data.usage.completion_tokens ?? 0
    usage = {
      promptTokens,
      completionTokens,
      totalTokens: data.usage.total_tokens ?? promptTokens + completionTokens
    }
  }
  return { text: content, detectedLang: from === 'auto' ? '' : from, usage }
}