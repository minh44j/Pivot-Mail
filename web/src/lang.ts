/** The language of a text, by its letters and its commonest words. Good enough to choose a translator; 'und' when unsure. */
const WORDS: Record<string, string> = {
  en: 'the and you your for please with are this have will our we is to of regards dear attached thanks hello',
  fr: 'le la les des et vous votre pour nous est avec une dans cordialement bonjour merci que sur',
  de: 'der die das und sie ihre für wir ist mit eine nicht grüßen bitte guten danke von zu',
  es: 'el la los las y usted su para nosotros es con una en saludos hola gracias que por del',
  it: 'il lo gli e per noi con una di saluti buongiorno grazie che sono della vi',
  pt: 'o os as e você seu para nós com uma em cumprimentos olá obrigado que não do da',
  tr: 've bir bu için ile merhaba saygılarımla lütfen teşekkürler sayın olarak size da de ekte',
}
export function guessLang(text: string): string {
  const t = text.slice(0, 4000)
  const letters = (t.match(/\p{L}/gu) ?? []).length
  if (letters === 0) return 'und'
  const share = (re: RegExp) => (t.match(re) ?? []).length / letters
  if (share(/[\u0600-\u06ff\u0750-\u077f\ufb50-\ufdff\ufe70-\ufefc]/g) > 0.3) {
    if (share(/[ٹڈڑںے]/g) > 0.01) return 'ur'
    return share(/[پچژگی]/g) > 0.04 ? 'fa' : 'ar'
  }
  if (share(/\p{Script=Hiragana}|\p{Script=Katakana}/gu) > 0.1) return 'ja'
  if (share(/\p{Script=Han}/gu) > 0.2) return 'zh'
  if (share(/\p{Script=Hangul}/gu) > 0.2) return 'ko'
  if (share(/\p{Script=Cyrillic}/gu) > 0.3) return 'ru'
  if (share(/\p{Script=Devanagari}/gu) > 0.3) return 'hi'
  const words = t.toLowerCase().match(/\p{L}+/gu) ?? []
  let best = 'en'
  let top = 0
  for (const [l, list] of Object.entries(WORDS)) {
    const set = new Set(list.split(' '))
    const n = words.filter((w) => set.has(w)).length
    if (n > top) [best, top] = [l, n]
  }
  return best // none of the words: English, the language of most of the mail here
}
