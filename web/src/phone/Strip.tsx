import { useLayoutEffect, useRef } from 'react'
import { Icon } from '../components/Icon'
import type { IconName } from '../components/Icon'

export interface StripItem {
  id: string
  label: string
  icon?: IconName
  on: boolean
  pick: () => void
}

/** A line of choices on glass. The white marker slides to the one that is picked, and that one comes into sight. */
export function Strip({ label, items, off }: { label: string; items: StripItem[]; off?: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  const mark = useRef<HTMLSpanElement>(null)
  const current = items.find((x) => x.on)?.id ?? ''
  useLayoutEffect(() => {
    const b = box.current
    const m = mark.current
    if (!b || !m) return
    const place = () => {
      const on = b.querySelector<HTMLElement>('[aria-pressed="true"]')
      m.style.opacity = on ? '1' : '0'
      if (!on || on.offsetWidth === 0) return
      m.style.width = `${on.offsetWidth}px`
      m.style.transform = `translateX(${on.offsetLeft}px)`
      const left = on.offsetLeft - (b.clientWidth - on.offsetWidth) / 2
      if (m.dataset.ready) b.scrollTo({ left, behavior: 'smooth' })
      else requestAnimationFrame(() => (m.dataset.ready = '1')) // the first time it is simply there
    }
    place()
    const ro = new ResizeObserver(place) // shown again, turned, or the letters arrived
    ro.observe(b)
    const on = b.querySelector('[aria-pressed="true"]')
    if (on) ro.observe(on)
    return () => ro.disconnect()
  }, [current])
  return (
    <div ref={box} className="ph-chips" role="group" aria-label={label} inert={off || undefined}>
      <span ref={mark} className="ph-mark" aria-hidden="true" />
      {items.map((x) => (
        <button key={x.id} type="button" className="ph-chip" aria-pressed={x.on} onClick={x.pick}>
          {x.icon && <Icon name={x.icon} size={16} />}
          {x.label}
        </button>
      ))}
    </div>
  )
}
