import 'server-only'
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { cookies } from 'next/headers'
import { and, eq, gt, lt } from 'drizzle-orm'
import { db } from '@/lib/db'
import { appConfig, appSessions } from '@/lib/db/schema'

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>

export const SESSION_COOKIE = 'fleet_session'
const SESSION_DAYS = 30
const MAX_FAILURES = 5
const LOCK_MINUTES = 5

export const PASSCODE_PATTERN = /^\d{4,8}$/

async function getConfig(key: string) {
  const rows = await db.select().from(appConfig).where(eq(appConfig.key, key)).limit(1)
  return rows[0]?.value ?? null
}

async function setConfig(key: string, value: string) {
  await db
    .insert(appConfig)
    .values({ key, value })
    .onConflictDoUpdate({ target: appConfig.key, set: { value } })
}

export async function isPasscodeConfigured() {
  return (await getConfig('passcode_hash')) !== null
}

export async function hashPasscode(passcode: string) {
  const salt = randomBytes(16)
  const hash = await scrypt(passcode, salt, 64)
  return `${salt.toString('hex')}:${hash.toString('hex')}`
}

async function verifyHash(passcode: string, stored: string) {
  const [saltHex, hashHex] = stored.split(':')
  if (!saltHex || !hashHex) return false
  const expected = Buffer.from(hashHex, 'hex')
  const actual = await scrypt(passcode, Buffer.from(saltHex, 'hex'), expected.length)
  return timingSafeEqual(expected, actual)
}

export async function setPasscode(passcode: string) {
  await setConfig('passcode_hash', await hashPasscode(passcode))
}

export type VerifyResult = { ok: true } | { ok: false; lockedFor?: number }

export async function verifyPasscode(passcode: string): Promise<VerifyResult> {
  const lockedUntil = Number(await getConfig('locked_until')) || 0
  if (lockedUntil > Date.now()) return { ok: false, lockedFor: Math.ceil((lockedUntil - Date.now()) / 1000) }

  const stored = await getConfig('passcode_hash')
  if (!stored) return { ok: false }
  if (await verifyHash(passcode, stored)) {
    await setConfig('failed_attempts', '0')
    return { ok: true }
  }
  const failures = (Number(await getConfig('failed_attempts')) || 0) + 1
  if (failures >= MAX_FAILURES) {
    await setConfig('failed_attempts', '0')
    await setConfig('locked_until', String(Date.now() + LOCK_MINUTES * 60_000))
    return { ok: false, lockedFor: LOCK_MINUTES * 60 }
  }
  await setConfig('failed_attempts', String(failures))
  return { ok: false }
}

function tokenHash(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

function cookieOptions() {
  const isDev = process.env.NODE_ENV === 'development'
  return {
    httpOnly: true,
    secure: true,
    // The v0 preview renders inside a cross-site iframe, so dev needs SameSite=None.
    sameSite: isDev ? ('none' as const) : ('lax' as const),
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  }
}

export async function createSession() {
  const token = randomBytes(32).toString('hex')
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000)
  await db.insert(appSessions).values({ tokenHash: tokenHash(token), expiresAt })
  await db.delete(appSessions).where(lt(appSessions.expiresAt, new Date()))
  const jar = await cookies()
  jar.set(SESSION_COOKIE, token, cookieOptions())
}

export async function destroySession() {
  const jar = await cookies()
  const token = jar.get(SESSION_COOKIE)?.value
  if (token) await db.delete(appSessions).where(eq(appSessions.tokenHash, tokenHash(token)))
  jar.set(SESSION_COOKIE, '', { ...cookieOptions(), maxAge: 0 })
}

export async function destroyAllSessions() {
  await db.delete(appSessions)
}

export async function isAuthenticated() {
  const jar = await cookies()
  const token = jar.get(SESSION_COOKIE)?.value
  if (!token) return false
  const rows = await db
    .select({ tokenHash: appSessions.tokenHash })
    .from(appSessions)
    .where(and(eq(appSessions.tokenHash, tokenHash(token)), gt(appSessions.expiresAt, new Date())))
    .limit(1)
  return rows.length > 0
}
