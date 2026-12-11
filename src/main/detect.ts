const PUNCT_RE = /[\s\d.,!?;:'"()[\]{}\-—–…、。！？；：“”‘’《》<>·]/

export function detectLangByScript(text: string): string {
  const sample = text.slice(0, 800)
  let total = 0
  let cjk = 0
  let kana = 0
  let hangul = 0
  let cyrillic = 0
  let arabic = 0
  let thai = 0
  let latin = 0
  for (const ch of sample) {
    if (PUNCT_RE.test(ch)) continue
    const code = ch.codePointAt(0)
    if (code === undefined) continue
    total++
    if (code >= 0x3040 && code <= 0x30ff) kana++
    else if (code >= 0x4e00 && code <= 0x9fff) cjk++
    else if (code >= 0xac00 && code <= 0xd7af) hangul++
    else if (code >= 0x0400 && code <= 0x04ff) cyrillic++
    else if (code >= 0x0600 && code <= 0x06ff) arabic++
    else if (code >= 0x0e00 && code <= 0x0e7f) thai++
    else if (
      (code >= 0x41 && code <= 0x5a) ||
      (code >= 0x61 && code <= 0x7a) ||
      (code >= 0xc0 && code <= 0x24f)
    ) {
      latin++
    }
  }
  if (!total) return ''
  if (kana / total > 0.1) return 'ja'
  if (hangul / total > 0.3) return 'ko'
  if (cjk / total > 0.3) return 'zh'
  if (cyrillic / total > 0.3) return 'ru'
  if (arabic / total > 0.3) return 'ar'
  if (thai / total > 0.3) return 'th'
  if (latin / total > 0.5) return 'en'
  return ''
}

export function baseLang(code: string): string {
  if (!code) return ''
  if (code === 'zh-CN' || code === 'zh-TW') return 'zh'
  return code.split('-')[0].toLowerCase()
}