import { useState } from 'react'
import { initials } from '../util'
import { hueOf, logoDomain, logoState, logoUrl } from '../logo'
import { useSettings } from '../settings'

/**
 * The avatar next to a mail: the sender's company logo (as in Spark), or soft coloured initials when there is no logo, for
 * people on free mail and for colleagues. The initials are always there underneath, so nothing jumps when a logo arrives.
 */
export function SenderAvatar({ email, name, size = 36 }: { email: string; name: string; size?: number }) {
  const { logos } = useSettings()
  const domain = logos ? logoDomain(email) : null
  const [, again] = useState(0)
  const show = domain !== null && !logoState.miss(domain)
  const known = domain !== null && logoState.ok(domain)
  const label = name.trim() ? initials(name) : (email[0] ?? '?').toUpperCase()
  return (
    <span className="sav" aria-hidden="true" style={{ width: size, height: size, fontSize: Math.round(size * 0.36), ['--av-h' as string]: hueOf(email.split('@')[1] ?? email) }}>
      <span className="sav-ini">{label}</span>
      {show && (
        <img
          className={`sav-logo${known ? ' on' : ''}`}
          src={logoUrl(domain)}
          alt=""
          width={size}
          height={size}
          decoding="async"
          referrerPolicy="no-referrer"
          draggable={false}
          onLoad={(e) => {
            logoState.markOk(domain)
            e.currentTarget.classList.add('on')
          }}
          onError={() => {
            logoState.markMiss(domain)
            again((n) => n + 1)
          }}
        />
      )}
    </span>
  )
}
