import { useEffect, useMemo, useState } from 'react'
import { platform } from '../platform'
import { fetchMyPhoto, fetchPhotos } from '../activity'
import { initials } from '../util'

/** Everyone's photo from Pivot OS, by person's id; empty until it came (and in the preview). */
export function usePhotos(off = false): Record<string, string> {
  const [photos, setPhotos] = useState<Record<string, string>>({})
  useEffect(() => {
    if (off) return
    let on = true
    void fetchPhotos().then((p) => on && setPhotos(p))
    return () => {
      on = false
    }
  }, [off])
  return photos
}

const MINE = 'pm.photo'
/** Your own photo from Pivot OS (Minhaj, 2026-12-31: "I want the photo instead of MM"). The last one known shows at once, also offline. */
export function useMyPhoto(email?: string): string | undefined {
  const kept = useMemo(() => {
    try {
      const k = JSON.parse(platform.storage.get(MINE) ?? 'null') as { email?: string; url?: string } | null
      return email && k?.email === email && k.url?.startsWith('https://') ? k.url : undefined
    } catch {
      return undefined
    }
  }, [email])
  const [got, setGot] = useState<{ email: string; url?: string } | null>(null)
  useEffect(() => {
    if (!email) return
    let on = true
    void fetchMyPhoto().then((url) => {
      if (!on || url === undefined) return // (no answer: the one we have stays)
      if (url) platform.storage.set(MINE, JSON.stringify({ email, url }))
      else platform.storage.remove(MINE)
      setGot({ email, url: url ?? undefined })
    })
    return () => {
      on = false
    }
  }, [email])
  return got && got.email === email ? got.url : kept
}

/** A colleague: the photo on their staff record in Pivot OS, else their initials. Always round. `live`: using Pivot Mail right now. */
export function PersonPic({ name, photo, live, tone }: { name: string; photo?: string; live?: boolean; tone?: 'teal' | 'blue' }) {
  const [broken, setBroken] = useState('')
  return (
    <span className="avatar person-pic" aria-hidden="true" data-tone={tone}>
      {photo && broken !== photo ? <img src={photo} alt="" referrerPolicy="no-referrer" draggable={false} onError={() => setBroken(photo)} /> : initials(name) || '?'}
      {live && <i />}
    </span>
  )
}
