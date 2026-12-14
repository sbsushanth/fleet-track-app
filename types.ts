export type Role = 'driver' | 'labourer'

export interface Truck {
  id: string
  name: string
  capacity: number
  tripRate: number
  untimeRate: number
}

export interface Settings {
  trucks: Truck[]
  driverBaseRate: number
  labourerBaseRate: number
  defaultUnloadRate: number
}

export interface Worker {
  id: string
  name: string
  role: Role
  baseRate?: number
}

export interface AttendanceEntry {
  present: boolean
  inTime: string
  outTime: string
  basePay?: number
}

export type AttendanceLog = Record<string, Record<string, AttendanceEntry>>

export interface UnloadStop {
  id: string
  site: string
  material: string
  tonnes: number
  rate: number
}

export interface Trip {
  id: string
  tripDate: string
  truckId: string
  destination: string
  driverId: string
  untime: boolean
  allowance: number
  cargo: number
  note: string
  createdAt: number
}

export interface Unloading {
  id: string
  tripId: string
  unloadDate: string
  truckId: string
  driverId: string
  stops: UnloadStop[]
  includeDriver: boolean
  labourerIds: string[]
  createdAt: number
}

export interface ExcessAllowance {
  id: string
  date: string
  workerId: string
  amount: number
  reason: string
  createdAt: number
}

export type PaymentMode = 'Cash' | 'UPI' | 'Bank'

export interface Payment {
  id: string
  date: string
  workerId: string
  amount: number
  mode: PaymentMode
  note: string
  createdAt: number
}

export interface FleetData {
  settings: Settings
  workers: Worker[]
  attendance: AttendanceLog
  trips: Trip[]
  unloadings: Unloading[]
  allowances: ExcessAllowance[]
  payments: Payment[]
}
