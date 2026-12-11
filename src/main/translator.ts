import type { TranslateRequest, TranslateResult } from '../shared/types'
import { getSettings } from './settings'
import { translateFree } from './engines/free'
import { translateAzure } from './engines/azure'
import { translateOpenAI } from './engines/openai'
import { baseLang, detectLangByScript } from './detect'

export async function translateText(req: TranslateRequest): Promise<TranslateResult> {
  const text = (req.text || '').trim()
  if (!text) throw new Error('请输入要翻译的内容')
  if (text.length > 8000) throw new Error('文本过长，最多支持 8000 字符，请分段翻译')
  const settings = getSettings()
  const engine = req.engine || settings.engine
  const requestedFrom = req.from || 'auto'
  let from = requestedFrom
  let to = req.to || settings.targetLang
  let reversed = false

  if (requestedFrom !== 'auto') {
    const detected = detectLangByScript(text)
    if (
      detected &&
      baseLang(detected) !== baseLang(requestedFrom) &&
      baseLang(detected) === baseLang(to)
    ) {
      const originalFrom = from
      from = to
      to = originalFrom
      reversed = true
    }
  }

  const started = Date.now()

  let result: Omit<TranslateResult, 'latency'>
  if (engine === 'azure') {
    const r = await translateAzure(text, from, to, settings.azure)
    result = { ...r, engine: 'azure', engineLabel: '微软翻译 · Azure' }
  } else if (engine === 'openai') {
    const r = await translateOpenAI(text, from, to, settings.openai)
    result = { ...r, engine: 'openai', engineLabel: `AI 翻译 · ${settings.openai.model || '大模型'}` }
  } else {
    result = await translateFree(text, from, to)
  }

  return {
    ...result,
    latency: Date.now() - started,
    reversed,
    actualFrom: from,
    actualTo: to
  }
}