import { useEffect, useState } from 'react'
import { fetchPhotos } from '../activity'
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
