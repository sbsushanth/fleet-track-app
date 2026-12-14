import 'server-only'
import { sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { fleetRecords } from '@/lib/db/schema'
import type { SyncRecord } from '@/lib/fleet/records'

export async function upsertRecords(ops: SyncRecord[], { force = false } = {}) {
  const values = ops.map((op) => ({
    collection: op.collection,
    id: op.id,
    data: (op.data ?? {}) as object,
    updatedAt: Math.trunc(op.updatedAt),
    deleted: Boolean(op.deleted),
  }))
  for (let i = 0; i < values.length; i += 200) {
    await db
      .insert(fleetRecords)
      .values(values.slice(i, i + 200))
      .onConflictDoUpdate({
        target: [fleetRecords.collection, fleetRecords.id],
        set: {
          data: sql`excluded.data`,
          updatedAt: sql`excluded.updated_at`,
          deleted: sql`excluded.deleted`,
        },
        // Last write wins per record, so an older offline edit never overwrites a newer one.
        setWhere: force ? undefined : sql`excluded.updated_at >= ${fleetRecords.updatedAt}`,
      })
  }
}
