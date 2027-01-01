import { useCallback, useEffect, useRef, useState } from 'react'
import type { AuthConfig } from '../auth'
import { DesktopDownloads, SignInCard, installers } from '../components/SignIn'
import { thisComputer } from '../downloads'
import { Icon } from '../components/Icon'
import './home.css'

const TURN = 7000
/** Real pictures of the app with its sample mails (audit/tools/homeshots.cjs makes them again when the look changes). */
const SCREENS = [
  { file: 'read', label: 'Inbox', alt: 'Pivot Mail with all inboxes in one list and a mail open beside it' },
  { file: 'write', label: 'Writing', alt: 'A reply being written in Pivot Mail' },
  { file: 'search', label: 'Search', alt: 'Search results from all folders in Pivot Mail' },
  { file: 'dark', label: 'Dark theme', alt: 'Pivot Mail in its dark theme' },
]
const PARTS = [
  { file: 'part-boxes', title: 'Every mailbox on one screen', text: 'All your mailboxes in one list, from both companies. Each mailbox keeps its own colour.', alt: 'The mailboxes at the side and the list of all inboxes' },
  { file: 'part-find', title: 'Any mail, found', text: 'Search by name, subject or reference number, in every folder.', alt: 'Searching for a company across all folders' },
  { file: 'part-write', title: 'Replies that look right', text: 'Signatures, undo and send later, with the spelling checked as you type.', alt: 'The writing window with a reply' },
]

/** The product in its window: the pictures take turns until a person picks one. */
function Showcase() {
  const [at, setAt] = useState(0)
  const [held, setHeld] = useState(false)
  useEffect(() => {
    if (held || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = window.setTimeout(() => setAt((i) => (i + 1) % SCREENS.length), TURN)
    return () => window.clearTimeout(t)
  }, [at, held])
  return (
    <div className="hp-show">
      <div className="hp-tabs" role="group" aria-label="Screens">
        {SCREENS.map((s, i) => (
          <button key={s.file} type="button" aria-pressed={i === at} onClick={() => { setAt(i); setHeld(true) }}>
            {s.label}
          </button>
        ))}
      </div>
      <div className="hp-window">
        {SCREENS.map((s, i) => (
          <img key={s.file} src={`/shots/${s.file}.webp`} alt={i === at ? s.alt : ''} aria-hidden={i !== at} className={i === at ? 'on' : undefined} width={1280} height={800} loading={i === 0 ? 'eager' : 'lazy'} decoding="async" draggable={false} />
        ))}
      </div>
    </div>
  )
}

/**
 * The front page for someone who is not signed in (Minhaj, 2026-12-24: "a home page which says what this is with the screenshot and
 * everything … a sign in button, and when click there is a sign in pop-up", as on app.pivotscl.com). Plain white (2026-12-27).
 */
export default function Home({ config, error }: { config: AuthConfig | null; error: string | null }) {
  const box = useRef<HTMLDialogElement>(null)
  const open = useCallback(() => {
    const d = box.current
    if (!d || d.open) return
    d.showModal()
    d.focus() // the card itself, not whichever link happens to come first
  }, [])
  const close = useCallback(() => {
    const d = box.current
    if (!d?.open || d.dataset.closing) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return d.close()
    d.dataset.closing = '1'
    window.setTimeout(() => {
      delete d.dataset.closing
      d.close()
    }, 240)
  }, [])
  // Google sent the person back with a refusal: the card says why.
  useEffect(() => {
    if (error) open()
  }, [error, open])
  const mail = 'it@pivotscl.com'
  // The apps come first (Minhaj, 2027-01-01: "instead of sign in button, it should give the download for windows and mac"); a phone has
  // nothing to install, so there it stays Sign in. Signing in on a computer's browser: top right.
  const mine = thisComputer()
  const phone = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1

  return (
    <div className="hp">
      <main id="top">
      <div className="hp-top">
        <header className="hp-nav">
          <a href="#top" className="hp-logo">
            <img src="/icon-192.png?v=4" alt="" width={34} height={34} /> Pivot Mail
          </a>
          <nav aria-label="Page">
            <a href="#what">What it does</a>
            <a href="#devices">Computer and phone</a>
            <a href={`mailto:${mail}`}>Contact</a>
          </nav>
          <button type="button" className="hp-btn" onClick={open}>Sign in</button>
        </header>
        <section className="hp-hero">
          <h1>All your work mail in one place</h1>
          <p>Pivot Mail is the mail app of Pivot Shipping and Pivot Travel Management, for every mailbox our teams share.</p>
          {mine || !phone ? (
            <div className="hp-get">
              {installers().map((d) => (
                <a key={d.os} className={`hp-btn hp-btn-main${d.os === (mine ?? 'windows') ? '' : ' hp-btn-second'}`} href={d.href} download data-os={d.os}>
                  {d.icon}
                  Download for {d.os === 'mac' ? 'Mac' : 'Windows'}
                </a>
              ))}
            </div>
          ) : (
            <button type="button" className="hp-btn hp-btn-main" onClick={open}>Sign in</button>
          )}
          <Showcase />
        </section>
      </div>
        <section className="hp-what" id="what">
          <h2>Made for the way our desks work</h2>
          <div className="hp-grid">
            {PARTS.map((x) => (
              <article key={x.file}>
                <div>
                  <h3>{x.title}</h3>
                  <p>{x.text}</p>
                </div>
                <img src={`/shots/${x.file}.webp`} alt={x.alt} loading="lazy" decoding="async" draggable={false} />
              </article>
            ))}
          </div>
        </section>
        <section className="hp-devices" id="devices">
            <div>
            <h2>On your computer and on your phone</h2>
            <p>The app for Windows and Mac, or this address in any browser. On an iPhone or Android phone, add it to the Home Screen and new mail shows on the lock screen.</p>
            <DesktopDownloads />
          </div>
          <span className="hp-phone">
            <img src="/shots/phone.webp" alt="Pivot Mail on a phone" width={390} height={760} loading="lazy" decoding="async" draggable={false} />
          </span>
        </section>
        <section className="hp-end">
          <h2>Your mail is waiting</h2>
          <p>Open to Pivot staff with a work account.</p>
          <button type="button" className="hp-btn hp-btn-main" onClick={open}>Sign in</button>
        </section>
      </main>
      <footer className="hp-foot">
        <span>Pivot Shipping Company and Pivot Travel Management, Riyadh, Saudi Arabia</span>
        <a href={`mailto:${mail}`}>{mail}</a>
      </footer>
      <dialog
        ref={box}
        tabIndex={-1}
        className="hp-dialog"
        aria-labelledby="signin-title"
        onCancel={(e) => {
          e.preventDefault()
          close()
        }}
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) close()
        }}
      >
        <div className="hp-card">
          <div className="hp-panel" aria-hidden="true">
                <b>Every mailbox, one screen.</b>
            <span>For Pivot Shipping and Pivot Travel Management.</span>
            <img src="/shots/part-boxes.webp" alt="" draggable={false} />
          </div>
          <SignInCard config={config} error={error} />
          <button type="button" className="hp-close" onClick={close} aria-label="Close">
            <Icon name="close" size={18} />
          </button>
        </div>
      </dialog>
    </div>
  )
}
