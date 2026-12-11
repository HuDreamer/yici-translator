import { fetchWithTimeout } from '../utils'
import { langLabel } from '../../shared/langs'
import type { OpenAIConfig, TokenUsage } from '../../shared/types'

function buildThinkingParams(config: OpenAIConfig): Record<string, unknown> {
  const baseUrl = config.baseUrl.toLowerCase()
  const model = (config.model || '').toLowerCase()
  if (baseUrl.includes('deepseek')) return { thinking: { type: 'disabled' } }
  if (baseUrl.includes('dashscope') || baseUrl.includes('aliyuncs') || model.startsWith('qwen')) {
    return { enable_thinking: false }
  }
  if (baseUrl.includes('bigmodel') || baseUrl.includes('zhipu') || model.includes('glm')) {
    return { thinking: { type: 'disabled' } }
  }
  if (baseUrl.includes('openai.com')) return { reasoning_effort: 'minimal' }
  return {}
}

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
  const parts: string[] = [
    `你是一名专业的翻译与词典助手。${fromHint}请把用户提供的文本翻译成${langLabel(to)}。`,
    '保留原文的段落、换行与格式；语气与原文保持一致。'
  ]
  const dictionaryEnabled =
    config.showPosMeanings || config.showWordForms || config.showExamples
  if (dictionaryEnabled) {
    parts.push('如果输入是单词或短语，请按词典方式回答：')
    if (config.showPosMeanings) {
      parts.push('1. 列出该词的所有常见词性（如 n.、v.、adj.、adv.）和对应的中文释义，多个义项分行。')
    }
    if (config.showWordForms) {
      parts.push(
        '2. 列出同根词和词形变化（复数、第三人称单数、过去式、过去分词、现在分词、比较级、最高级等，只列适用的）。'
      )
    }
    if (config.showExamples) {
      parts.push('3. 给出 1-2 个英文例句，并在每句后附中文翻译。')
    }
    parts.push('如果输入是句子或段落，则只做自然流畅的翻译，不要添加词典信息。')
  } else {
    parts.push('只输出译文本身，不要任何解释、注释或引号。')
  }
  if (config.customPrompt && config.customPrompt.trim()) {
    parts.push(`额外要求：${config.customPrompt.trim()}`)
  }
  parts.push('使用纯文本输出，不要使用 Markdown 符号（不要用 **、#、*）。用「·」或数字编号分点，保持换行清晰。')
  const systemPrompt = parts.join('\n')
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
        ],
        ...(config.disableThinking ? buildThinkingParams(config) : {})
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