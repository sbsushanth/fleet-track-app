'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import useSWR from 'swr'
import { DEFAULT_DATA } from '@/lib/fleet/defaults'
import {
  SETTINGS_ID,
  attendanceId,
  dataToRecords,
  normalizeData,
  recordsToData,
  type AttendanceRecord,
  type Collection,
  type SyncRecord,
} from '@/lib/fleet/records'
import type {
  AttendanceEntry,
  ExcessAllowance,
  FleetData,
  Payment,
  Settings,
  Trip,
  Unloading,
  Worker,
} from '@/lib/fleet/types'

const LEGACY_STORAGE_KEY = 'snhp-fleet-v1'
const OUTBOX_KEY = 'snhp-fleet-outbox'

export type SyncStatus = 'synced' | 'syncing' | 'offline' | 'error'

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

async function fetchSync(url: string): Promise<{ records: SyncRecord[]; serverTime: number }> {
  const res = await fetch(url, { cache: 'no-store', credentials: 'include' })
  if (!res.ok) throw new HttpError(res.status, 'Failed to load data')
  return res.json()
}

interface FleetContextValue {
  data: FleetData
  hydrated: boolean
  syncStatus: SyncStatus
  lastSyncedAt: number | null
  pendingCount: number
  syncNow: () => Promise<void>
  restoreBackup: (backup: unknown) => Promise<{ trips: number; unloadings: number; workers: number }>
  updateSettings: (settings: Settings) => void
  addWorker: (worker: Worker) => void
  removeWorker: (id: string) => void
  updateWorker: (worker: Worker) => void
  setAttendance: (date: string, workerId: string, entry: AttendanceEntry) => void
  addTrip: (trip: Trip) => void
  updateTrip: (trip: Trip) => void
  deleteTrip: (id: string) => void
  addUnloading: (unloading: Unloading) => void
  updateUnloading: (unloading: Unloading) => void
  deleteUnloading: (id: string) => void
  addAllowance: (allowance: ExcessAllowance) => void
  deleteAllowance: (id: string) => void
  addPayment: (payment: Payment) => void
  deletePayment: (id: string) => void
  resetAll: () => Promise<void>
}

const FleetContext = createContext<FleetContextValue | null>(null)

const keyOf = (r: Pick<SyncRecord, 'collection' | 'id'>) => `${r.collection}::${r.id}`

function readOutbox(): Map<string, SyncRecord> {
  try {
    const raw = window.localStorage.getItem(OUTBOX_KEY)
    const list = raw ? (JSON.parse(raw) as SyncRecord[]) : []
    return new Map(list.map((r) => [keyOf(r), r]))
  } catch {
    return new Map()
  }
}

export function FleetProvider({ children, onUnauthorized }: { children: React.ReactNode; onUnauthorized: () => void }) {
  const {
    data: server,
    error,
    mutate,
  } = useSWR('/api/sync', fetchSync, {
    refreshInterval: 15_000,
    revalidateOnFocus: true,
    revalidateOnReconnect: true,
    shouldRetryOnError: (err) => !(err instanceof HttpError && err.status === 401),
  })

  const [outbox, setOutbox] = useState<Map<string, SyncRecord>>(() => new Map())
  const outboxRef = useRef(outbox)
  const [outboxLoaded, setOutboxLoaded] = useState(false)
  const [flushing, setFlushing] = useState(false)
  const [flushError, setFlushError] = useState(false)
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null)
  const flushTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const seeded = useRef(false)

  useEffect(() => {
    const initial = readOutbox()
    outboxRef.current = initial
    setOutbox(initial)
    setOutboxLoaded(true)
  }, [])

  useEffect(() => {
    if (error instanceof HttpError && error.status === 401) onUnauthorized()
  }, [error, onUnauthorized])

  useEffect(() => {
    if (server) setLastSyncedAt(Date.now())
  }, [server])

  const commitOutbox = useCallback((next: Map<string, SyncRecord>) => {
    outboxRef.current = next
    setOutbox(next)
    try {
      window.localStorage.setItem(OUTBOX_KEY, JSON.stringify([...next.values()]))
    } catch {}
  }, [])

  const flush = useCallback(async () => {
    const batch = [...outboxRef.current.values()]
    if (batch.length === 0) return
    setFlushing(true)
    try {
      const res = await fetch('/api/sync', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ops: batch }),
      })
      if (res.status === 401) {
        onUnauthorized()
        return
      }
      if (!res.ok) throw new Error('Sync failed')
      await mutate()
      const next = new Map(outboxRef.current)
      for (const op of batch) {
        const current = next.get(keyOf(op))
        if (current && current.updatedAt === op.updatedAt) next.delete(keyOf(op))
      }
      commitOutbox(next)
      setFlushError(false)
    } catch {
      setFlushError(true)
    } finally {
      setFlushing(false)
    }
  }, [commitOutbox, mutate, onUnauthorized])

  const scheduleFlush = useCallback(() => {
    if (flushTimer.current) clearTimeout(flushTimer.current)
    flushTimer.current = setTimeout(() => void flush(), 400)
  }, [flush])

  useEffect(() => {
    if (!outboxLoaded) return
    if (outboxRef.current.size > 0) scheduleFlush()
    const onOnline = () => scheduleFlush()
    window.addEventListener('online', onOnline)
    const retry = setInterval(() => {
      if (outboxRef.current.size > 0) void flush()
    }, 20_000)
    return () => {
      window.removeEventListener('online', onOnline)
      clearInterval(retry)
    }
  }, [flush, outboxLoaded, scheduleFlush])

  const write = useCallback(
    (ops: Omit<SyncRecord, 'updatedAt'>[]) => {
      const now = Date.now()
      const next = new Map(outboxRef.current)
      ops.forEach((op, i) => next.set(keyOf(op), { ...op, updatedAt: now + i * 0.001 }))
      commitOutbox(next)
      scheduleFlush()
    },
    [commitOutbox, scheduleFlush],
  )

  const put = useCallback(
    (collection: Collection, id: string, value: unknown) => write([{ collection, id, data: value }]),
    [write],
  )
  const remove = useCallback(
    (collection: Collection, id: string) => write([{ collection, id, data: {}, deleted: true }]),
    [write],
  )

  const data = useMemo(() => {
    if (!server) return DEFAULT_DATA
    const merged = new Map(server.records.map((r) => [keyOf(r), r]))
    for (const op of outbox.values()) merged.set(keyOf(op), op)
    return recordsToData([...merged.values()])
  }, [server, outbox])

  // First run on a fresh database: import this device's old offline data, or seed defaults.
  useEffect(() => {
    if (!server || !outboxLoaded || seeded.current) return
    seeded.current = true
    const hasSettings = server.records.some((r) => r.collection === 'settings')
    const hasPendingSettings = [...outboxRef.current.values()].some((r) => r.collection === 'settings')
    if (hasSettings || hasPendingSettings) return
    let source: FleetData = DEFAULT_DATA
    try {
      const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY)
      if (legacy) source = normalizeData(JSON.parse(legacy))
    } catch {}
    write(dataToRecords(source))
  }, [server, outboxLoaded, write])

  const restoreBackup = useCallback(
    async (backup: unknown) => {
      const res = await fetch('/api/backup', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(backup),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error ?? 'Restore failed')
      commitOutbox(new Map())
      await mutate()
      return body.counts
    },
    [commitOutbox, mutate],
  )

  const resetAll = useCallback(async () => {
    await restoreBackup({ data: DEFAULT_DATA })
  }, [restoreBackup])

  const syncNow = useCallback(async () => {
    await flush()
    await mutate()
  }, [flush, mutate])

  const offline = typeof navigator !== 'undefined' && !navigator.onLine
  const syncStatus: SyncStatus = offline
    ? 'offline'
    : flushing
      ? 'syncing'
      : flushError || (error && !(error instanceof HttpError && error.status === 401))
        ? 'error'
        : outbox.size > 0
          ? 'syncing'
          : 'synced'

  const value = useMemo<FleetContextValue>(
    () => ({
      data,
      hydrated: Boolean(server) && outboxLoaded,
      syncStatus,
      lastSyncedAt,
      pendingCount: outbox.size,
      syncNow,
      restoreBackup,
      resetAll,
      updateSettings: (settings) => put('settings', SETTINGS_ID, settings),
      addWorker: (worker) => put('workers', worker.id, worker),
      updateWorker: (worker) => put('workers', worker.id, worker),
      removeWorker: (id) => remove('workers', id),
      setAttendance: (date, workerId, entry) => {
        const rec: AttendanceRecord = { date, workerId, entry }
        put('attendance', attendanceId(date, workerId), rec)
      },
      addTrip: (trip) => put('trips', trip.id, trip),
      updateTrip: (trip) => put('trips', trip.id, trip),
      deleteTrip: (id) => remove('trips', id),
      addUnloading: (u) => put('unloadings', u.id, u),
      updateUnloading: (u) => put('unloadings', u.id, u),
      deleteUnloading: (id) => remove('unloadings', id),
      addAllowance: (a) => put('allowances', a.id, a),
      deleteAllowance: (id) => remove('allowances', id),
      addPayment: (p) => put('payments', p.id, p),
      deletePayment: (id) => remove('payments', id),
    }),
    [data, server, outboxLoaded, syncStatus, lastSyncedAt, outbox.size, syncNow, restoreBackup, resetAll, put, remove],
  )

  return <FleetContext.Provider value={value}>{children}</FleetContext.Provider>
}

export function useFleet() {
  const ctx = useContext(FleetContext)
  if (!ctx) throw new Error('useFleet must be used inside FleetProvider')
  return ctx
}
