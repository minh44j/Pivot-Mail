import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './Icon'

/**
 * Translate, Read aloud and the Immersive reader (Minhaj 2026-12-08, Outlook parity). No paid service: translation uses the
 * translator built into the browser / app when it has one (on this computer, nothing leaves it); otherwise Google Translate
 * opens with the text, after the person chooses to.
 */

const ARABIC = /[؀-ۿݐ-ݿࢠ-ࣿ]/g

/** The language of a text, roughly: the built-in detector when there is one, else Arabic letters versus the rest. */
export async function detectLang(text: string): Promise<string> {
  const LD = (globalThis as unknown as { LanguageDetector?: { create: () => Promise<{ detect: (t: string) => Promise<{ detectedLanguage: string; confidence: number }[]> }> } }).LanguageDetector
  if (LD) {
    try {
      const d = await LD.create()
      const best = (await d.detect(text.slice(0, 2000)))[0]
      if (best && best.confidence > 0.5 && best.detectedLanguage !== 'und') return best.detectedLanguage
    } catch {
      /* fall back */
    }
  }
  const letters = text.replace(/[^\p{L}]/gu, '')
  const ar = (text.match(ARABIC) ?? []).length
  return letters.length > 0 && ar / letters.length > 0.3 ? 'ar' : 'en'
}

/** English for anything else; Arabic for English. */
export const targetFor = (lang: string): string => (lang.startsWith('en') ? 'ar' : 'en')
export const LANG_NAME: Record<string, string> = { en: 'English', ar: 'Arabic', fr: 'French', de: 'German', es: 'Spanish', it: 'Italian', tr: 'Turkish', zh: 'Chinese', hi: 'Hindi', ur: 'Urdu', ru: 'Russian', pt: 'Portuguese', ja: 'Japanese', ko: 'Korean', nl: 'Dutch' }
export const langName = (l: string) => LANG_NAME[l.split('-')[0] ?? l] ?? l

type TranslatorT = { translate: (t: string) => Promise<string> }
type TranslatorCtor = { availability: (o: { sourceLanguage: string; targetLanguage: string }) => Promise<string>; create: (o: { sourceLanguage: string; targetLanguage: string }) => Promise<TranslatorT> }

/** Translated with the built-in translator, paragraph by paragraph; null when this computer has none for these languages. */
export async function translateHere(text: string, from: string, to: string): Promise<string | null> {
  const T = (globalThis as unknown as { Translator?: TranslatorCtor }).Translator
  if (!T) return null
  try {
    const a = await T.availability({ sourceLanguage: from, targetLanguage: to })
    if (a === 'unavailable' || a === 'no') return null
    const t = await T.create({ sourceLanguage: from, targetLanguage: to })
    const parts = text.split(/\n{2,}/)
    const out: string[] = []
    for (const p of parts) out.push(p.trim() ? await t.translate(p) : p)
    return out.join('\n\n')
  } catch {
    return null
  }
}

export const googleTranslateUrl = (text: string, to: string) =>
  `https://translate.google.com/?sl=auto&tl=${encodeURIComponent(to)}&op=translate&text=${encodeURIComponent(text.slice(0, 4500))}`

/** The translation shown under a mail. */
export function TranslationBox({ t, onClose, onOriginalLang }: { t: { text: string; from: string; to: string } | 'busy'; onClose: () => void; onOriginalLang?: () => void }) {
  if (t === 'busy')
    return (
      <div className="translation" role="status">
        <Icon name="sparkle" size={14} tone="blue" /> Translating…
      </div>
    )
  return (
    <div className="translation" role="region" aria-label={`Translation to ${langName(t.to)}`}>
      <div className="tr-head">
        <span>
          <Icon name="sparkle" size={14} tone="blue" /> Translated from {langName(t.from)} to {langName(t.to)}
        </span>
        <span className="grow" />
        {onOriginalLang && (
          <button type="button" className="link" onClick={onOriginalLang}>
            Into {langName(t.to.startsWith('en') ? 'ar' : 'en')}
          </button>
        )}
        <button type="button" className="icon-btn" aria-label="Hide translation" onClick={onClose}>
          <Icon name="close" size={14} />
        </button>
      </div>
      <div className="tr-body" dir="auto">
        {t.text}
      </div>
    </div>
  )
}

/* ---------- Read aloud ---------- */

const synth = (): SpeechSynthesis | null => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null)
export const canSpeak = (): boolean => synth() !== null

function voiceFor(lang: string): SpeechSynthesisVoice | undefined {
  const vs = synth()?.getVoices() ?? []
  const base = lang.split('-')[0] ?? lang
  return vs.find((v) => v.lang.toLowerCase().startsWith(base) && v.localService) ?? vs.find((v) => v.lang.toLowerCase().startsWith(base))
}

/** Sentences, so reading can be followed (and long mails are not one huge utterance, which some voices cut off). */
export const sentences = (text: string): string[] =>
  text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?؟。])\s+(?=\S)/)
    .map((s) => s.trim())
    .filter(Boolean)

/** Speaks the sentences one after another; calls onAt with the index being read, and onEnd at the end or on stop. */
export function speak(list: string[], lang: string, rate: number, onAt: (i: number) => void, onEnd: () => void, from = 0): () => void {
  const s = synth()
  if (!s) {
    onEnd()
    return () => undefined
  }
  s.cancel()
  let stopped = false
  const voice = voiceFor(lang)
  const next = (i: number) => {
    if (stopped) return
    if (i >= list.length) {
      onEnd()
      return
    }
    const u = new SpeechSynthesisUtterance(list[i])
    u.lang = voice?.lang ?? lang
    if (voice) u.voice = voice
    u.rate = rate
    u.onstart = () => onAt(i)
    u.onend = () => next(i + 1)
    u.onerror = () => {
      if (!stopped) onEnd()
    }
    s.speak(u)
  }
  next(from)
  return () => {
    stopped = true
    s.cancel()
    onEnd()
  }
}

/** The small "Reading aloud" bar while a mail is read (stays on top; Stop ends it). */
export function ReadAloudBar({ title, onStop }: { title: string; onStop: () => void }) {
  return createPortal(
    <div className="read-aloud-bar" role="status">
      <span className="ra-wave" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span className="grow">Reading aloud: {title}</span>
      <button type="button" className="btn small" onClick={onStop}>
        Stop
      </button>
    </div>,
    document.body,
  )
}

/* ---------- Immersive reader ---------- */

const SIZES = [16, 19, 22, 26, 30, 36]

/**
 * The mail on its own, large and calm: bigger text, wider line spacing, light / sepia / dark page, and read aloud with the
 * sentence being read marked. Esc closes.
 */
export function ImmersiveReader({ title, from, text, onClose }: { title: string; from: string; text: string; onClose: () => void }) {
  const [size, setSize] = useState(() => Number(localStorage.getItem('pm.immersive.size')) || 22)
  const [page, setPage] = useState<'light' | 'sepia' | 'dark'>(() => (localStorage.getItem('pm.immersive.page') as 'light' | 'sepia' | 'dark') || 'sepia')
  const [rate, setRate] = useState(1)
  const [at, setAt] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const stop = useRef<() => void>(() => undefined)
  // Paragraphs kept; each split into sentences, numbered across the whole mail.
  const paras = text.split(/\n\s*\n/).map(sentences).filter((p) => p.length > 0)
  const list = paras.flat()
  const startOf = paras.map((_, i) => paras.slice(0, i).reduce((n, p) => n + p.length, 0))
  const lang = useRef('en')
  useEffect(() => {
    void detectLang(text).then((l) => (lang.current = l))
  }, [text])
  useEffect(() => {
    try {
      localStorage.setItem('pm.immersive.size', String(size))
      localStorage.setItem('pm.immersive.page', page)
    } catch {
      /* storage blocked */
    }
  }, [size, page])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', k, true)
    return () => {
      window.removeEventListener('keydown', k, true)
      stop.current()
    }
  }, [onClose])
  useEffect(() => {
    if (at >= 0) document.querySelector(`.imm-s[data-i="${at}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [at])
  const play = (from = 0) => {
    setPlaying(true)
    stop.current = speak(list, lang.current, rate, setAt, () => {
      setPlaying(false)
      setAt(-1)
    }, from)
  }
  const step = (d: number) => setSize((s) => SIZES[Math.max(0, Math.min(SIZES.length - 1, SIZES.indexOf(s) + d))] ?? s)
  return createPortal(
    <div className={`immersive page-${page}`} role="dialog" aria-modal="true" aria-label={`Immersive reader: ${title}`}>
      <div className="imm-bar">
        <button type="button" className="icon-btn" aria-label="Close the immersive reader" onClick={onClose}>
          <Icon name="close" />
        </button>
        <span className="grow" />
        <span className="imm-group" role="group" aria-label="Text size">
          <button type="button" onClick={() => step(-1)} aria-label="Smaller text">
            A−
          </button>
          <button type="button" onClick={() => step(1)} aria-label="Bigger text">
            A+
          </button>
        </span>
        <span className="imm-group" role="group" aria-label="Page colour">
          {(['light', 'sepia', 'dark'] as const).map((p) => (
            <button key={p} type="button" className={`imm-page ${p}`} aria-pressed={page === p} aria-label={`${p} page`} onClick={() => setPage(p)} />
          ))}
        </span>
        {canSpeak() && (
          <>
            <select className="input imm-rate" aria-label="Reading speed" value={rate} onChange={(e) => setRate(Number(e.target.value))}>
              <option value={0.75}>Slow</option>
              <option value={1}>Normal</option>
              <option value={1.25}>Fast</option>
            </select>
            <button type="button" className="btn primary imm-play" onClick={() => (playing ? stop.current() : play(Math.max(0, at)))}>
              {playing ? 'Stop' : 'Read aloud'}
            </button>
          </>
        )}
      </div>
      <article className="imm-page-body" style={{ fontSize: size }} dir="auto">
        <h1>{title}</h1>
        <p className="imm-from">{from}</p>
        {paras.map((para, pi) => (
          <p key={pi}>
            {para.map((s, k) => {
              const i = (startOf[pi] ?? 0) + k
              return (
                <span key={i} data-i={i} className={`imm-s${i === at ? ' now' : ''}`} onDoubleClick={() => canSpeak() && play(i)}>
                  {s}{' '}
                </span>
              )
            })}
          </p>
        ))}
      </article>
    </div>,
    document.body,
  )
}
