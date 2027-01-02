import { sheetWay } from './phone/viewport'
import { useLayoutEffect, useRef } from 'react'
import { flushSync } from 'react-dom'

/**
 * Motion that CSS alone cannot do. Three rules hold everywhere (MOTION_DESIGN_SYSTEM.md):
 * - the change itself happens at once; the movement only plays on top of it, so nothing ever waits for an animation;
 * - only transform, opacity and (for one window) clip-path move, so the page is not laid out again on every frame;
 * - "reduce motion" switches all of it off. The writing area is never touched.
 */
/** Starts softly, lands softly: with the earlier curve a third of the way was gone in the first picture (Minhaj 2026-12-23: "creamy"). */
const EASE = 'cubic-bezier(0.3, 0.2, 0.2, 1)'
const MOVE = 380
const OPEN = 260
/** On a phone windows cover the whole screen and travel further: they get more time. */
const FULL = 300
/** Out of sight is out of mind: a sheet that leaves keeps its speed to the end, it does not creep over the last edge of the screen. */
const AWAY = 'cubic-bezier(0.35, 0.1, 0.6, 0.9)'
const onPhone = (): boolean => matchMedia('(max-width: 899px)').matches

export const reduced = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** One picture gives way to the next: what was there (already off the page) fades away on top of the new, which comes in underneath. */
export function fadeAway(old: HTMLElement | null, over: HTMLElement | null): void {
  if (!old || !over || reduced()) return
  const ghost = old.cloneNode(true) as HTMLElement
  ghost.className += ' going-away'
  ghost.inert = true
  ghost.setAttribute('aria-hidden', 'true')
  ghost.removeAttribute('role')
  over.append(ghost)
  ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: 'ease-out', fill: 'forwards' }).finished.then(() => ghost.remove(), () => ghost.remove())
}

/** Soft arrival without moving. */
export function fadeIn(els: Iterable<Element>): void {
  if (!reduced()) for (const el of els) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MOVE, easing: EASE })
}

/** The first mails after the grey shapes: one after another, rising a little. */
export function arrive(els: Iterable<HTMLElement>): void {
  if (reduced()) return
  let i = 0
  for (const el of els) if (i < 14) el.animate([{ opacity: 0, translate: '0 12px' }, { opacity: 1, translate: '0 0' }], { duration: 460, delay: 80 + i++ * 40, easing: EASE, fill: 'backwards' })
}

/**
 * Do `change`, and let what it moved slide to its new place instead of jumping. What the change added fades in.
 * `pick` lists the elements to follow; it is asked again afterwards. Things far outside the window are left alone.
 */
export function glide(pick: () => Iterable<HTMLElement>, change: () => void): void {
  if (reduced()) return change()
  const before = new Map<HTMLElement, DOMRect>()
  for (const el of pick()) before.set(el, el.getBoundingClientRect())
  flushSync(change)
  slide(before, pick())
}

function slide(before: Map<HTMLElement, DOMRect>, now: Iterable<HTMLElement>): void {
  // Read every place first, then start the movements (reading and writing in turns would lay the page out again and again).
  const moves: [HTMLElement, Keyframe[], number][] = []
  for (const el of now) {
    const a = before.get(el)
    if (!a) {
      moves.push([el, [{ opacity: 0 }, { opacity: 1 }], OPEN])
      continue
    }
    const b = el.getBoundingClientRect()
    const zoom = (el as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom ?? 1
    const x = (a.left - b.left) / zoom
    const y = (a.top - b.top) / zoom
    const seen = Math.min(a.top, b.top) < innerHeight && Math.max(a.bottom, b.bottom) > 0
    if (seen && (Math.abs(x) > 0.5 || Math.abs(y) > 0.5)) moves.push([el, [{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], MOVE])
  }
  for (const [el, frames, duration] of moves) el.animate(frames, { duration, easing: EASE })
}

/** The same for a list that changes by itself (notices): after every change its items slide to their new places. */
export function useGlide(count: string): React.RefObject<HTMLDivElement | null> {
  const box = useRef<HTMLDivElement>(null)
  const places = useRef(new Map<HTMLElement, DOMRect>())
  useLayoutEffect(() => {
    const items = Array.from(box.current?.children ?? []) as HTMLElement[]
    if (!reduced()) slide(places.current, items.filter((el) => places.current.has(el)))
    places.current = new Map(items.map((el) => [el, el.getBoundingClientRect()]))
  }, [count])
  return box
}

/** Runs once the pictures really follow each other again (for two or three in a row), at most 0.3 s later. */
export function whenFlowing(run: () => void): void {
  const from = performance.now()
  let last = 0
  let since = 0
  const look = () => {
    const at = performance.now()
    if (!last || at - last > 30) since = at
    if (at - since > 28 || at - from > 300) return run()
    last = at
    requestAnimationFrame(look)
  }
  requestAnimationFrame(look)
}

/**
 * A movement whose clock waits for its first picture. An iPhone is busy for about 0.1 s while its keyboard comes or goes; the clock ran on
 * meanwhile, and the new sheet was first seen half way up (his second recording, 2027-01-02).
 */
export function fromFirstPicture(move: Animation): void {
  move.pause()
  whenFlowing(() => move.play())
}

/** A still picture of an element, laid exactly over it; it plays its way out and removes itself. */
function picture(el: HTMLElement, frames: Keyframe[], duration: number, easing = 'cubic-bezier(0.4, 0, 0.6, 1)', full = false): void {
  const r = el.getBoundingClientRect()
  if (r.width < 4 || r.height < 4 || el.innerHTML.length > 400_000) return
  const g = el.cloneNode(true) as HTMLElement
  // A copy does not carry what was typed into the boxes: write it over, so the copy looks like the original did.
  const live = el.querySelectorAll<HTMLInputElement>('input, textarea, select')
  g.querySelectorAll<HTMLInputElement>('input, textarea, select').forEach((c, i) => c.setAttribute('value', live[i]?.value ?? ''))
  // A list box shows its first choice again when copied: tell it which one was picked.
  const lists = el.querySelectorAll('select')
  g.querySelectorAll('select').forEach((c, i) => c.options[lists[i]?.selectedIndex ?? -1]?.setAttribute('selected', ''))
  for (const n of [g, ...g.querySelectorAll('[id], [aria-label], [contenteditable], [role]')]) for (const a of ['id', 'aria-label', 'contenteditable', 'role']) n.removeAttribute(a)
  Object.assign(g.style, { position: 'fixed', inset: 'auto', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${full ? Math.max(r.height, sheetWay() - r.top) : r.height}px`, margin: '0', animation: 'none', zIndex: '60' })
  const box = goingBox()
  box.append(g)
  const done = () => box.remove()
  const move = g.animate(frames, { duration, easing, fill: 'forwards' })
  move.onfinish = done
  if (onPhone()) fromFirstPicture(move)
  setTimeout(done, duration + 500)
}

/** Where things that are on their way out are drawn: nobody can press them, reach them with Tab or hear them read. */
function goingBox(): HTMLElement {
  const box = document.createElement('div')
  box.className = 'going'
  box.inert = true
  box.setAttribute('aria-hidden', 'true')
  document.body.append(box)
  return box
}

const composer = () => document.querySelector<HTMLElement>('.composer:not(.going *, [data-left])')

/** The writing window leaves: on Send it lifts away, on close it sinks a little. The real one is already gone; the send never waits. */
export function composerExit(kind: 'send' | 'close'): void {
  try {
    const el = composer()
    if (!el || reduced()) return
    if (onPhone()) {
      // Sent: the sheet gathers itself and flies up and away. Closed: it goes back down where it came from.
      if (kind === 'send') picture(el, [{ opacity: 1, transform: 'none', easing: 'cubic-bezier(0.35, 0, 0.35, 1)' }, { opacity: 1, transform: 'scale(0.88)', offset: 0.42, easing: 'cubic-bezier(0.45, 0, 0.5, 1)' }, { opacity: 0.3, transform: 'translateY(-106%) scale(0.74)' }], 860, 'linear')
      else picture(el, [{ transform: 'none' }, { transform: 'translateY(102%)' }], FULL, AWAY, true) // (with the keyboard up the sheet is only half as high: the list would show below it)
      return
    }
    picture(el, kind === 'send' ? [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translate(24px, -36px) scale(0.97)' }] : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(12px)' }], kind === 'send' ? MOVE : OPEN)
  } catch {
    /* motion only: never in the way of sending */
  }
}

/**
 * The phone's writing page closes: it is on its way down before the app does its own work (the draft, the list), which
 * held it back for some 80 ms. The real one is out of sight and out of reach meanwhile.
 */
export function leaveFirst(work: () => void): void {
  const el = composer()
  if (!el || reduced() || !onPhone()) return work()
  composerExit('close')
  el.dataset.left = ''
  el.inert = true
  el.style.visibility = 'hidden'
  if (el.contains(document.activeElement)) (document.activeElement as HTMLElement).blur()
  stepBack()
  whenFlowing(() => window.setTimeout(work, 30))
}

/** The list stands back in the dark while a mail is written; it moves together with the sheet. */
export const stepBack = (): void => whenFlowing(() => document.documentElement.classList.toggle('ph-writing', !!composer()))

/**
 * The writing window changes size. The new size is there at once (the cursor and the words are not touched). Growing: it is
 * uncovered from where the small one stood. Shrinking: a picture of the large one fades while the small one comes up.
 * Nothing is stretched, so letters never change shape.
 */
export function resizeComposer(change: () => void): void {
  const el = composer()
  if (!el || reduced()) return change()
  const a = el.getBoundingClientRect()
  const area = (r: DOMRect) => r.width * r.height
  const shot = el
  let grows = true
  try {
    // The picture must be taken before the change; it is only kept when the window gets smaller.
    picture(shot, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(16px)' }], OPEN)
  } catch {
    /* motion only */
  }
  const copy = document.querySelector('.going:last-of-type')
  flushSync(change)
  const b = el.getBoundingClientRect()
  grows = area(b) >= area(a)
  if (grows) {
    copy?.remove()
    const px = (n: number) => `${Math.max(0, n)}px`
    el.animate([{ clipPath: `inset(${px(a.top - b.top)} ${px(b.right - a.right)} ${px(b.bottom - a.bottom)} ${px(a.left - b.left)} round 8px)` }, { clipPath: 'inset(0px 0px 0px 0px round 8px)' }], { duration: MOVE, easing: EASE })
  } else el.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: MOVE, easing: EASE })
}

/**
 * Menus and windows that close: React has already taken them away and the app has moved on. The element itself is put back for a
 * moment in a box nobody can touch, fades, and is gone. One watcher for the whole app, so no window needs code of its own.
 */
export function installLeaving(): void {
  const LEAVES = '.modal-backdrop:not(.leaving, .panel-mode), .mctx, .sheet-shade, .sender-card, .status-card:not(.out)'
  // Taken out of the page an element forgets how far it was scrolled; without this a long window would jump to its top as it fades.
  const scrolled = new WeakMap<Element, number>()
  document.addEventListener('scroll', (e) => e.target instanceof Element && e.target.closest('.modal-backdrop, .mctx') && scrolled.set(e.target, e.target.scrollTop), { capture: true, passive: true })
  // A notice stands in a stack: its place is noted while it is there.
  const places = new WeakMap<Element, DOMRect>()
  const cards = (n: Node): HTMLElement[] => (!(n instanceof HTMLElement) ? [] : n.matches('.status-card') ? [n] : n.matches('.notices') ? Array.from(n.querySelectorAll<HTMLElement>('.status-card')) : [])
  const note = () => {
    const box = document.querySelector<HTMLElement>('.notices')
    const b = box?.getBoundingClientRect()
    if (box && b) box.querySelectorAll<HTMLElement>('.status-card').forEach((c) => places.set(c, new DOMRect(b.left + c.offsetLeft, b.top + c.offsetTop, c.offsetWidth, c.offsetHeight)))
  }
  new MutationObserver((list) => {
    for (const m of list) {
      // (from the box it stands in, not from where it is drawn: it may still be gliding there; and again when the stack changes)
      if ((m.target as Element).matches?.('.notices') || [...m.addedNodes].some((n) => cards(n).length > 0)) requestAnimationFrame(note)
      // The last notice goes together with the box around it.
      for (const n of [...m.removedNodes].flatMap((x) => (x instanceof HTMLElement && x.matches('.notices') ? cards(x) : [x]))) {
        if (!(n instanceof HTMLElement) || !n.matches(LEAVES) || document.contains(n) || (m.target as Element).closest?.('.going') || reduced()) continue
        n.querySelectorAll('iframe, video, embed, object').forEach((x) => ((x as HTMLElement).style.visibility = 'hidden')) // they would load again
        const at = n.matches('.status-card') ? places.get(n) : undefined
        if (n.matches('.status-card') && !at) continue
        if (at) Object.assign(n.style, { position: 'fixed', left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px` })
        const box = goingBox()
        box.append(n)
        n.querySelectorAll('*').forEach((x) => scrolled.has(x) && (x.scrollTop = scrolled.get(x) ?? 0))
        setTimeout(() => box.remove(), n.matches('.status-card') ? 340 : onPhone() ? 420 : OPEN)
      }
    }
  }).observe(document.body, { childList: true, subtree: true })
}

/** Pictures that move by themselves rest while the window is in the background: no work, no battery. */
export function installRest(): void {
  const set = () => (document.documentElement.dataset.rest = document.hidden || !document.hasFocus() ? '1' : '')
  for (const e of ['blur', 'focus'] as const) window.addEventListener(e, set)
  document.addEventListener('visibilitychange', set)
}

/** A reaction: the chosen emoji flies in a small arc from where it was pressed to its place on the mail, and lands with a pop. */
export function flyTo(emoji: string, from: DOMRect, to: HTMLElement | null | undefined): void {
  if (!to || reduced()) return
  const end = (to.firstElementChild ?? to).getBoundingClientRect()
  const x = end.left + end.width / 2 - (from.left + from.width / 2)
  const y = end.top + end.height / 2 - (from.top + from.height / 2)
  const FLY = 460
  const box = goingBox()
  const add = (size: number, left: number, top: number) => {
    const s = document.createElement('span')
    s.textContent = emoji
    Object.assign(s.style, { position: 'fixed', left: `${left}px`, top: `${top}px`, width: '40px', height: '40px', margin: '-20px', display: 'grid', placeItems: 'center', fontSize: `${size}px`, zIndex: '95' })
    box.append(s)
    return s
  }
  add(30, from.left + from.width / 2, from.top + from.height / 2).animate(
    [
      { transform: 'scale(0.75)', easing: 'cubic-bezier(0.2, 0.8, 0.4, 1)' },
      { transform: `translate(${x * 0.45}px, ${Math.min(0, y) - 26}px) scale(1.5) rotate(-10deg)`, offset: 0.5, easing: 'cubic-bezier(0.5, 0, 0.8, 0.5)' },
      { transform: `translate(${x}px, ${y}px) scale(0.5)` },
    ],
    { duration: FLY, fill: 'forwards' },
  ).onfinish = (e) => ((e.target as Animation).effect as KeyframeEffect).target?.remove()
  // The chip waits for it, then gives a little under the landing; a few small ones scatter.
  to.animate([{ opacity: 0, transform: 'scale(0.6)' }, { opacity: 1, transform: 'scale(1.18)', offset: 0.45 }, { opacity: 1, transform: 'none' }], { duration: 300, delay: FLY - 30, fill: 'backwards', easing: 'ease-out' })
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2
    add(11, end.left + end.width / 2, end.top + end.height / 2).animate(
      [{ opacity: 0, transform: 'scale(0.4)' }, { opacity: 1, transform: `translate(${Math.cos(a) * 14}px, ${Math.sin(a) * 14}px)`, offset: 0.35 }, { opacity: 0, transform: `translate(${Math.cos(a) * 30}px, ${Math.sin(a) * 30}px) scale(0.6)` }],
      { duration: 480, delay: FLY - 20, fill: 'both', easing: 'ease-out' },
    )
  }
  setTimeout(() => box.remove(), FLY + 520)
}
