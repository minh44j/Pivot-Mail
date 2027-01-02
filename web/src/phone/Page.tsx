import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../components/Icon'
import { reduced } from '../motion'
import { Arc } from './Arc'
import { listenEdge, own, systemSlid, useBack } from './back'

/** One setting on its own page, from the right, over You. Back, the arrow or a push from the left edge closes it. */
export function Page({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const el = useRef<HTMLDivElement>(null)
  const [leaving, setLeaving] = useState(false)
  const close = () => {
    if (leaving) return
    if (systemSlid()) return onClose() // the phone's own picture of going back has already played
    // (already pushed away by the finger: nothing more to show)
    if (reduced() || el.current?.getAnimations().some((a) => a.id === 'spring')) {
      setLeaving(true)
      return void window.setTimeout(onClose, reduced() ? 0 : 440)
    }
    setLeaving(true)
    window.setTimeout(onClose, 320)
  }
  useBack(true, close, () => el.current)
  useEffect(() => (el.current && !own() ? listenEdge(el.current) : undefined), [])
  return createPortal(
    <div className="phone-app ph-over">
      <div ref={el} className="ph-sub" data-leaving={leaving || undefined} role="dialog" aria-modal="true" aria-label={title}>
        <Arc />
        <header className="ph-top ph-subtop">
          <button type="button" className="ph-ic" onClick={close} aria-label="Back">
            <Icon name="back" size={24} />
          </button>
          <h1>{title}</h1>
        </header>
        <div className="ph-you">{children}</div>
      </div>
    </div>,
    document.body,
  )
}
