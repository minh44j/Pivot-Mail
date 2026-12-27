import { useId } from 'react'

const SIDE = 'M-20 262 C70 110 200 26 380 34'

/** The arc of light on the ground behind the computer's screens: the same as on the phone (phone/Arc.tsx), drawn wide. Still; only while mail is
    being fetched a light runs along it (Minhaj, 2026-12-24: "why not in desktop?"). */
export function DeskArc({ live, side }: { live?: boolean; side?: boolean }) {
  const id = useId()
  // In the app the blue shows behind the mailboxes only: there the arc stands on the left, as wide as they are.
  if (side)
    return (
      <>
        <svg className="desk-arc side" viewBox="0 0 620 420" preserveAspectRatio="xMinYMin meet" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id={`${id}line`} x1="0" x2="1">
              <stop offset="0" style={{ stopColor: 'var(--arc-1)', stopOpacity: 0.1 }} />
              <stop offset="0.4" style={{ stopColor: 'var(--arc-2)' }} />
              <stop offset="0.8" style={{ stopColor: 'var(--arc-3)' }} />
              <stop offset="1" style={{ stopColor: 'var(--arc-4)', stopOpacity: 0.5 }} />
            </linearGradient>
            <radialGradient id={`${id}glow`} gradientUnits="userSpaceOnUse" cx="230" cy="30" r="300">
              <stop offset="0" style={{ stopColor: 'var(--glow-1)', stopOpacity: 'var(--glow)' }} />
              <stop offset="0.55" style={{ stopColor: 'var(--glow-2)', stopOpacity: 0.26 }} />
              <stop offset="1" style={{ stopColor: 'var(--glow-3)', stopOpacity: 0 }} />
            </radialGradient>
            <filter id={`${id}blur`} x="-20%" y="-60%" width="140%" height="220%">
              <feGaussianBlur stdDeviation="9" />
            </filter>
          </defs>
          <rect width="620" height="420" fill={`url(#${id}glow)`} />
          <g fill="none" stroke={`url(#${id}line)`}>
            <path d={SIDE} strokeWidth="12" opacity="0.55" filter={`url(#${id}blur)`} />
            <path d={SIDE} strokeWidth="1.6" />
          </g>
        </svg>
        <svg className="desk-arc side" viewBox="0 0 620 420" preserveAspectRatio="xMinYMin meet" aria-hidden="true" focusable="false" data-live={live || undefined}>
          <path className="desk-arc-run" d={SIDE} pathLength={100} />
        </svg>
      </>
    )
  return (
    <>
    <svg className="desk-arc" viewBox="0 0 1440 420" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}line`} x1="0" x2="1">
          <stop offset="0.27" style={{ stopColor: 'var(--arc-1)', stopOpacity: 0 }} />
          <stop offset="0.52" style={{ stopColor: 'var(--arc-2)' }} />
          <stop offset="0.72" style={{ stopColor: 'var(--arc-3)' }} />
          <stop offset="1" style={{ stopColor: 'var(--arc-4)', stopOpacity: 0.1 }} />
        </linearGradient>
        <radialGradient id={`${id}glow`} cx="0.62" cy="0.02" r="0.5">
          <stop offset="0" style={{ stopColor: 'var(--glow-1)', stopOpacity: 'var(--glow)' }} />
          <stop offset="0.55" style={{ stopColor: 'var(--glow-2)', stopOpacity: 0.26 }} />
          <stop offset="1" style={{ stopColor: 'var(--glow-3)', stopOpacity: 0 }} />
        </radialGradient>
        <filter id={`${id}blur`} x="-20%" y="-60%" width="140%" height="220%">
          <feGaussianBlur stdDeviation="12" />
        </filter>
      </defs>
      <rect width="1440" height="420" fill={`url(#${id}glow)`} />
      <g fill="none" stroke={`url(#${id}line)`}>
        <path d="M-40 430 C190 190 620 -20 1500 46" strokeWidth="16" opacity="0.55" filter={`url(#${id}blur)`} />
        <path d="M-40 430 C190 190 620 -20 1500 46" strokeWidth="1.8" />
      </g>
    </svg>
    </>
  )
}
