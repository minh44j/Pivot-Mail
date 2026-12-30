import { STAFF } from './performance'
import type { PersonRow } from '../users'

/** SAMPLE user directory (fictional). The real list comes from the two Workspaces plus Pivot Mail's own role table. */
export type Role = 'admin' | 'staff'
export type UserStatus = 'active' | 'invited' | 'disabled'

export interface AppUser {
  id: string
  name: string
  email: string
  role: Role
  status: UserStatus
  /** ISO time of the last activity, null if never signed in */
  lastActive: string | null
}

export const SELF_EMAIL = 'you@pivottmc.com'

const slug = (s: string): string => s.toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '')

export function seedUsers(): AppUser[] {
  const hour = 3_600_000
  const base = new Date('2026-11-16T09:00:00Z').getTime()
  const users: AppUser[] = [{ id: 'u0', name: 'Your Name', email: SELF_EMAIL, role: 'admin', status: 'active', lastActive: new Date(base).toISOString() }]
  STAFF.forEach((s, i) => {
    const travel = s.role.includes('Travel')
    const shipping = s.role.includes('Shipping')
    const domain = travel && !shipping ? 'pivottmc.com' : 'pivotscl.com'
    users.push({
      id: `u${i + 1}`,
      name: s.name,
      email: `${slug(s.name)}@${domain}`,
      role: i === 6 ? 'admin' : 'staff',
      status: i === 8 ? 'invited' : i === 9 ? 'disabled' : 'active',
      lastActive: i === 8 ? null : new Date(base - (i * 5 + 1) * hour).toISOString(),
    })
  })
  return users
}

/** The sample people in the shape the server sends the real ones (web/api/users). */
export function samplePeople(): { users: PersonRow[]; you: string } {
  const co = (email: string) => (email.endsWith('pivottmc.com') ? 'tmc' : 'scl')
  const now = Date.now()
  return {
    you: 'u0',
    users: seedUsers().map((u, i) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      company: co(u.email),
      role: u.role,
      roleLocked: false,
      status: u.status,
      lastSeenAt: u.lastActive ? new Date(now - i * 26 * 3_600_000).toISOString() : null,
      createdAt: new Date(now).toISOString(),
      mailboxes: u.status === 'invited' ? [] : [{ id: u.id, email: u.email }],
    })),
  }
}
