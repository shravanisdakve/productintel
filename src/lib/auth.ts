import 'server-only'
import { randomBytes, scryptSync, timingSafeEqual } from 'crypto'
import { cookies } from 'next/headers'
import { paths, readJson, writeJson } from '@/lib/store'

/**
 * Lightweight file-backed account system (hackathon scope):
 * - Users persisted to .data/users.json (scrypt-hashed passwords)
 * - Sessions persisted to .data/sessions.json and referenced by an
 *   httpOnly cookie, so sign-in survives page reloads AND server restarts.
 */

export const SESSION_COOKIE = 'pi_session'
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30 // 30 days

export interface PublicUser {
  id: string
  name: string
  email: string
  createdAt: string
  prefs: UserPrefs
}

export interface UserPrefs {
  defaultBatchSize?: number
  autoScrollRunLog?: boolean
}

interface StoredUser {
  id: string
  name: string
  email: string
  passwordHash: string
  salt: string
  createdAt: string
  prefs: UserPrefs
}

type UserRecord = StoredUser

type UserStore = Record<string, UserRecord> // keyed by lowercased email

interface SessionStore {
  [token: string]: { userId: string; email: string; createdAt: string; expiresAt: string }
}

function publicUser(u: UserRecord): PublicUser {
  return { id: u.id, name: u.name, email: u.email, createdAt: u.createdAt, prefs: u.prefs ?? {} }
}

function hash(password: string, salt: string): string {
  return scryptSync(password, salt, 64).toString('hex')
}

async function readUsers(): Promise<UserStore> {
  return (await readJson<UserStore>(paths.users)) ?? {}
}

async function readSessions(): Promise<SessionStore> {
  return (await readJson<SessionStore>(paths.sessions)) ?? {}
}

export async function signUp(name: string, email: string, password: string) {
  const users = await readUsers()
  const key = email.toLowerCase()
  if (users[key]) throw new Error('An account with this email already exists')
  const salt = randomBytes(16).toString('hex')
  const user: UserRecord = {
    id: crypto.randomUUID(),
    name,
    email,
    passwordHash: hash(password, salt),
    salt,
    createdAt: new Date().toISOString(),
    prefs: {},
  }
  users[key] = user
  await writeJson(paths.users, users)
  return user
}

export async function signIn(email: string, password: string): Promise<UserRecord | null> {
  const users = await readUsers()
  const user = users[email.toLowerCase()]
  if (!user) return null
  const candidate = Buffer.from(hash(password, user.salt), 'hex')
  const actual = Buffer.from(user.passwordHash, 'hex')
  if (candidate.length !== actual.length || !timingSafeEqual(candidate, actual)) return null
  return user
}

export async function issueSession(user: Pick<UserRecord, 'id' | 'email'>): Promise<void> {
  const sessions = await readSessions()
  const token = randomBytes(32).toString('hex')
  const now = Date.now()
  // Opportunistic cleanup of expired sessions.
  for (const [t, s] of Object.entries(sessions)) {
    if (new Date(s.expiresAt).getTime() < now) delete sessions[t]
  }
  sessions[token] = {
    userId: user.id,
    email: user.email,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
  }
  await writeJson(paths.sessions, sessions)
  const jar = await cookies()
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_MS / 1000,
  })
}

export async function destroySession(): Promise<void> {
  const jar = await cookies()
  const token = jar.get(SESSION_COOKIE)?.value
  if (token) {
    const sessions = await readSessions()
    delete sessions[token]
    await writeJson(paths.sessions, sessions)
  }
  jar.delete(SESSION_COOKIE)
}

export async function currentUser(): Promise<PublicUser | null> {
  const jar = await cookies()
  const token = jar.get(SESSION_COOKIE)?.value
  if (!token) return null
  const sessions = await readSessions()
  const session = sessions[token]
  if (!session || new Date(session.expiresAt).getTime() < Date.now()) return null
  const users = await readUsers()
  const user = users[session.email.toLowerCase()]
  return user ? publicUser(user) : null
}

export async function updateProfile(
  email: string,
  patch: { name?: string; email?: string },
): Promise<UserRecord> {
  const users = await readUsers()
  const user = users[email.toLowerCase()]
  if (!user) throw new Error('Account not found')
  if (patch.name !== undefined && patch.name.trim()) user.name = patch.name.trim()
  if (patch.email !== undefined && patch.email.trim()) {
    const nextKey = patch.email.trim().toLowerCase()
    if (nextKey !== email.toLowerCase() && users[nextKey]) throw new Error('Email already in use')
    delete users[email.toLowerCase()]
    user.email = patch.email.trim()
    users[nextKey] = user
    // Re-point active sessions at the new email key.
    const sessions = await readSessions()
    for (const s of Object.values(sessions)) {
      if (s.userId === user.id) s.email = user.email
    }
    await writeJson(paths.sessions, sessions)
  }
  await writeJson(paths.users, users)
  return user
}

export async function updatePassword(email: string, currentPassword: string, newPassword: string): Promise<boolean> {
  const users = await readUsers()
  const user = users[email.toLowerCase()]
  if (!user) throw new Error('Account not found')
  const candidate = Buffer.from(hash(currentPassword, user.salt), 'hex')
  const actual = Buffer.from(user.passwordHash, 'hex')
  if (candidate.length !== actual.length || !timingSafeEqual(candidate, actual)) return false
  user.salt = randomBytes(16).toString('hex')
  user.passwordHash = hash(newPassword, user.salt)
  await writeJson(paths.users, users)
  return true
}

export async function updatePrefs(email: string, prefs: UserPrefs): Promise<UserRecord> {
  const users = await readUsers()
  const user = users[email.toLowerCase()]
  if (!user) throw new Error('Account not found')
  user.prefs = { ...(user.prefs ?? {}), ...prefs }
  await writeJson(paths.users, users)
  return user
}
