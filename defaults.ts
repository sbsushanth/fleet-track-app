import type { FleetData } from './types'

export const DEFAULT_DATA: FleetData = {
  settings: {
    trucks: [
      { id: 'truck-1', name: 'Truck 1', capacity: 10, tripRate: 250, untimeRate: 375 },
      { id: 'truck-2', name: 'Truck 2', capacity: 15, tripRate: 300, untimeRate: 450 },
      { id: 'truck-3', name: 'Truck 3', capacity: 20, tripRate: 400, untimeRate: 600 },
    ],
    driverBaseRate: 800,
    labourerBaseRate: 700,
    defaultUnloadRate: 60,
  },
  workers: [
    { id: 'd-1', name: 'Murugan', role: 'driver' },
    { id: 'd-2', name: 'Selvam', role: 'driver' },
    { id: 'd-3', name: 'Ravi Kumar', role: 'driver' },
    { id: 'l-1', name: 'Ganesan', role: 'labourer' },
    { id: 'l-2', name: 'Pandian', role: 'labourer' },
    { id: 'l-3', name: 'Muthu', role: 'labourer' },
    { id: 'l-4', name: 'Karthik', role: 'labourer' },
    { id: 'l-5', name: 'Saravanan', role: 'labourer' },
  ],
  attendance: {},
  trips: [],
  unloadings: [],
  allowances: [],
  payments: [],
}

export const MATERIALS = ['Cement', 'Paints', 'Steel', 'Hardware', 'Pipes', 'Other']
