import { useEffect } from 'react'
import { Icon } from '../components/Icon'
import { platform } from '../platform'
import { Arc } from './Arc'
import { textSize } from './prefs'

/** Kept on the phone: somebody is signed in here ('many' or 'one' mailbox; '0': nobody), so the app may open on the home screen at once. */
const KEY = 'pm.home'
export const homeKnown = (): 'many' | 'one' | null => {
  const v = platform.storage.get(KEY)
  if (v === 'many' || v === 'one') return v
  return v === null && platform.storage.get('pm.lastuser') ? 'many' : null // signed in before this was kept
}
export function rememberHome(mailboxes: number | null): void {
  platform.storage.set(KEY, !mailboxes ? '0' : mailboxes > 1 ? 'many' : 'one')
}

let last = -1e9
let showing = false
/** The home screen follows straight on the one below: what is already there does not come in a second time. */
export const fromStart = (): boolean => showing || performance.now() - last < 400

/** Said by the opening screen while it is shown (on a phone and on a computer). */
export function useStartShown(): void {
  useEffect(() => {
    showing = true
    return () => {
      showing = false
      last = performance.now()
    }
  }, [])
}

/** Grey shapes where the mails will be. */
export function Skeletons({ steady, leaving }: { steady?: boolean; leaving?: boolean }) {
  return (
    <div className="ph-skels" data-steady={steady || undefined} data-leaving={leaving || undefined} aria-hidden="true">
      {Array.from({ length: 10 }, (_, n) => (
        <div key={n} className="skel-row ph-skel" style={{ ['--n' as string]: n }}>
          <span className="skel-av" />
          <span className="skel-lines">
            <span style={{ width: `${46 + ((n * 17) % 30)}%` }} />
            <span style={{ width: `${70 + ((n * 11) % 22)}%` }} />
            <span style={{ width: `${55 + ((n * 23) % 35)}%` }} />
          </span>
        </div>
      ))}
    </div>
  )
}

/** Opening the app: the home screen itself, before there is anything to put on it (Minhaj, 2026-12-23), not a logo and a bar. */
export function PhoneStart({ many }: { many: boolean }) {
  textSize() // the shapes are as high as the mails will be
  useStartShown()
  return (
    // In the same fixed frame as the app itself: an iPhone colours the strip with the clock from what it stands on (white, otherwise).
    <div className="app ph-opening">
      <div className="phone-app" role="status" aria-label="Loading your mail">
        <div className="ph-home" inert>
          <section className="ph-page ph-mail">
            <Arc live />
            <header className="ph-top">
              <span className="ph-box">
                <i className="ph-logo" />
                <span className="ph-title">
                  <h1>
                    <span>{many ? 'All inboxes' : 'Inbox'}</span>
                    <Icon name="chevron" size={16} />
                  </h1>
                  <i className="ph-wait" />
                </span>
              </span>
              <span className="ph-tools">
                {(['search', 'filter', 'more'] as const).map((n) => (
                  <button key={n} type="button" tabIndex={-1}>
                    <Icon name={n} size={20} />
                  </button>
                ))}
              </span>
            </header>
            <div className="ph-listbox">
              <div className="ph-scroll">
                <div className="ph-track">
                  <Skeletons />
                </div>
              </div>
            </div>
          </section>
          <span className="ph-tabs">
            <button type="button" aria-current="page" tabIndex={-1}>
              <span className="ph-tabic">
                <Icon name="inbox" size={22} />
              </span>
              <span>Mail</span>
            </button>
            <button type="button" tabIndex={-1}>
              <span className="ph-tabic">
                <Icon name="user" size={22} />
              </span>
              <span>You</span>
            </button>
          </span>
        </div>
      </div>
    </div>
  )
}
