import { useId } from 'react'

/** The arc of light on the deep blue behind the computer's screens: the same as on the phone (phone/Arc.tsx), drawn wide. Still; only while mail is
    being fetched a light runs along it (Minhaj, 2026-12-24: "why not in desktop?"). */
export function DeskArc({ live }: { live?: boolean }) {
  const id = useId()
  return (
    <>
    <svg className="desk-arc" viewBox="0 0 1440 420" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}line`} x1="0" x2="1">
          <stop offset="0.27" stopColor="#4f8dff" stopOpacity="0" />
          <stop offset="0.52" stopColor="#8fc0ff" />
          <stop offset="0.72" stopColor="#a58bff" />
          <stop offset="1" stopColor="#7a4dff" stopOpacity="0.1" />
        </linearGradient>
        <radialGradient id={`${id}glow`} cx="0.62" cy="0.02" r="0.5">
          <stop offset="0" stopColor="#4b63ff" stopOpacity="0.62" />
          <stop offset="0.55" stopColor="#3b2fb8" stopOpacity="0.26" />
          <stop offset="1" stopColor="#1b1750" stopOpacity="0" />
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
      {live !== undefined && (
        // On its own: only this thin line is drawn anew while it runs, never the glow under it.
        <svg className="desk-arc" viewBox="0 0 1440 420" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false" data-live={live || undefined}>
          <path className="desk-arc-run" d="M-40 430 C190 190 620 -20 1500 46" pathLength={100} />
        </svg>
      )}
    </>
  )
}
