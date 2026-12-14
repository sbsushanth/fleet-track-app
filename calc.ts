import type { FleetData, Settings, UnloadStop, Unloading, Worker } from './types'

export const BUSINESS_NAME = 'Shenbaga Nadar Hardwares and Paints'

export function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
}

export function todayISO() {
  const d = new Date()
  const offset = d.getTimezoneOffset() * 60000
  return new Date(d.getTime() - offset).toISOString().slice(0, 10)
}

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
})

export function formatINR(value: number) {
  return inr.format(Number.isFinite(value) ? value : 0)
}

export function formatTonnes(value: number) {
  return `${Number((Number.isFinite(value) ? value : 0).toFixed(2))} t`
}

export function round2(value: number) {
  return Math.round(value * 100) / 100
}

export function baseRateFor(worker: Worker | undefined, settings: Settings) {
  if (!worker) return 0
  if (worker.baseRate && worker.baseRate > 0) return worker.baseRate
  return worker.role === 'driver' ? settings.driverBaseRate : settings.labourerBaseRate
}

export function dayBasePay(
  entry: { basePay?: number } | undefined,
  worker: Worker | undefined,
  settings: Settings,
) {
  if (entry && typeof entry.basePay === 'number' && Number.isFinite(entry.basePay)) {
    return Math.max(0, entry.basePay)
  }
  return baseRateFor(worker, settings)
}

export interface TripBreakdown {
  stops: { id: string; site: string; material: string; tonnes: number; rate: number; amount: number }[]
  totalTonnes: number
  pool: number
  crewCount: number
  share: number
  tonnesPerMember: number
  driverTripEarnings: number
  labourerTripEarnings: number
}

export function computeTrip(
  trip: Pick<Unloading, 'stops' | 'includeDriver' | 'labourerIds' | 'driverId'> & { allowance?: number },
): TripBreakdown {
  const stops = trip.stops.map((s: UnloadStop) => {
    const tonnes = Math.max(0, Number(s.tonnes) || 0)
    const rate = Math.max(0, Number(s.rate) || 0)
    return { id: s.id, site: s.site, material: s.material, tonnes, rate, amount: tonnes * rate }
  })
  const totalTonnes = stops.reduce((sum, s) => sum + s.tonnes, 0)
  const pool = stops.reduce((sum, s) => sum + s.amount, 0)
  const driverInCrew = trip.includeDriver && Boolean(trip.driverId)
  const crewCount = trip.labourerIds.length + (driverInCrew ? 1 : 0)
  const share = crewCount > 0 ? pool / crewCount : 0
  const tonnesPerMember = crewCount > 0 ? totalTonnes / crewCount : 0
  const allowance = Math.max(0, Number(trip.allowance) || 0)
  return {
    stops,
    totalTonnes,
    pool,
    crewCount,
    share: round2(share),
    tonnesPerMember,
    driverTripEarnings: allowance + (driverInCrew ? round2(share) : 0),
    labourerTripEarnings: round2(share),
  }
}

export interface PayrollRow {
  key: string
  date: string
  workerId: string
  name: string
  role: Worker['role']
  present: boolean
  basePay: number
  tripAllowance: number
  unloadingShare: number
  excessAllowance: number
  trips: number
  tonnes: number
  trucks: string[]
  total: number
}

/**
 * Payroll is computed per worker per day. Base pay is earned once per day
 * via attendance; driver trip allowance is credited on the trip date, and
 * unloading shares are credited on the unloading date.
 */
export function buildPayroll(data: FleetData): PayrollRow[] {
  const { settings, workers, attendance, trips } = data
  const truckName = (id: string) => settings.trucks.find((t) => t.id === id)?.name ?? 'Unknown'
  const rows = new Map<string, PayrollRow>()

  const ensure = (date: string, worker: Worker) => {
    const key = `${date}::${worker.id}`
    let row = rows.get(key)
    if (!row) {
      row = {
        key,
        date,
        workerId: worker.id,
        name: worker.name,
        role: worker.role,
        present: false,
        basePay: 0,
        tripAllowance: 0,
        unloadingShare: 0,
        excessAllowance: 0,
        trips: 0,
        tonnes: 0,
        trucks: [],
        total: 0,
      }
      rows.set(key, row)
    }
    return row
  }

  for (const [date, entries] of Object.entries(attendance)) {
    for (const [workerId, entry] of Object.entries(entries)) {
      if (!entry.present) continue
      const worker = workers.find((w) => w.id === workerId)
      if (!worker) continue
      const row = ensure(date, worker)
      row.present = true
      row.basePay = dayBasePay(entry, worker, settings)
    }
  }

  for (const trip of trips) {
    const driver = workers.find((w) => w.id === trip.driverId)
    if (!driver) continue
    const truck = truckName(trip.truckId)
    const row = ensure(trip.tripDate, driver)
    row.trips += 1
    row.tripAllowance += Number(trip.allowance) || 0
    if (!row.trucks.includes(truck)) row.trucks.push(truck)
  }

  for (const u of data.unloadings ?? []) {
    const b = computeTrip(u)
    const date = u.unloadDate
    const truck = truckName(u.truckId)
    const driver = workers.find((w) => w.id === u.driverId)
    if (driver && u.includeDriver) {
      const shareRow = ensure(date, driver)
      shareRow.unloadingShare += b.share
      shareRow.tonnes += b.tonnesPerMember
      if (!shareRow.trucks.includes(truck)) shareRow.trucks.push(truck)
    }
    for (const lid of u.labourerIds) {
      const lab = workers.find((w) => w.id === lid)
      if (!lab) continue
      const row = ensure(date, lab)
      row.trips += 1
      row.unloadingShare += b.share
      row.tonnes += b.tonnesPerMember
      if (!row.trucks.includes(truck)) row.trucks.push(truck)
    }
  }

  for (const a of data.allowances ?? []) {
    const worker = workers.find((w) => w.id === a.workerId)
    if (!worker) continue
    ensure(a.date, worker).excessAllowance += Number(a.amount) || 0
  }

  return Array.from(rows.values())
    .map((r) => ({ ...r, total: round2(r.basePay + r.tripAllowance + r.unloadingShare + r.excessAllowance) }))
    .sort((a, b) => (a.date === b.date ? a.name.localeCompare(b.name) : b.date.localeCompare(a.date)))
}

export interface WorkerBalance {
  workerId: string
  name: string
  role: Worker['role']
  earned: number
  paid: number
  arrears: number
  lastPaidOn: string | null
}

export function buildBalances(data: FleetData, payroll: PayrollRow[] = buildPayroll(data)): WorkerBalance[] {
  return data.workers
    .map((w) => {
      const earned = payroll.filter((r) => r.workerId === w.id).reduce((s, r) => s + r.total, 0)
      const payments = (data.payments ?? []).filter((p) => p.workerId === w.id)
      const paid = payments.reduce((s, p) => s + (Number(p.amount) || 0), 0)
      const lastPaidOn = payments.reduce<string | null>((max, p) => (!max || p.date > max ? p.date : max), null)
      return {
        workerId: w.id,
        name: w.name,
        role: w.role,
        earned: round2(earned),
        paid: round2(paid),
        arrears: round2(earned - paid),
        lastPaidOn,
      }
    })
    .sort((a, b) => b.arrears - a.arrears)
}

export function labourerTonnes(data: FleetData) {
  const totals: Record<string, number> = {}
  for (const u of data.unloadings ?? []) {
    const b = computeTrip(u)
    for (const lid of u.labourerIds) {
      totals[lid] = (totals[lid] ?? 0) + b.tonnesPerMember
    }
    if (u.includeDriver && u.driverId) {
      totals[u.driverId] = (totals[u.driverId] ?? 0) + b.tonnesPerMember
    }
  }
  return totals
}

export function toCSV(rows: (string | number)[][]) {
  return rows
    .map((r) =>
      r
        .map((cell) => {
          const s = String(cell ?? '')
          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
        })
        .join(','),
    )
    .join('\n')
}

export function downloadFile(filename: string, content: string) {
  const blob = new Blob(['\ufeff' + content], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
