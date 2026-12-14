import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { fleetRecords } from '@/lib/db/schema'
import { isAuthenticated } from '@/lib/server/passcode'
import { upsertRecords } from '@/lib/server/records'
import { isCollection, type SyncRecord } from '@/lib/fleet/records'

export const dynamic = 'force-dynamic'

const MAX_OPS = 2000

export async function GET() {
  if (!(await isAuthenticated())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const rows = await db.select().from(fleetRecords).where(eq(fleetRecords.deleted, false))
  const records: SyncRecord[] = rows
    .filter((r) => isCollection(r.collection))
    .map((r) => ({ collection: r.collection as SyncRecord['collection'], id: r.id, data: r.data, updatedAt: r.updatedAt }))
  return NextResponse.json({ records, serverTime: Date.now() })
}

export async function POST(req: Request) {
  if (!(await isAuthenticated())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = (await req.json().catch(() => null)) as { ops?: SyncRecord[] } | null
  const ops = Array.isArray(body?.ops) ? body.ops : []
  if (ops.length > MAX_OPS) return NextResponse.json({ error: 'Too many changes in one request' }, { status: 413 })

  const valid = ops.filter(
    (op) =>
      isCollection(op.collection) &&
      typeof op.id === 'string' &&
      op.id.length > 0 &&
      op.id.length <= 200 &&
      Number.isFinite(op.updatedAt),
  )
  if (valid.length > 0) {
    await upsertRecords(valid)
  }
  return NextResponse.json({ ok: true, applied: valid.length })
}
