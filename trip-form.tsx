'use client'

import { useState } from 'react'
import { IndianRupee, Moon, Pencil, Save, X } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import { useFleet } from './fleet-store'
import { NativeSelect } from './native-select'
import { RecentTrips } from './recent-trips'
import { formatINR, formatTonnes, todayISO, uid } from '@/lib/fleet/calc'
import type { Trip } from '@/lib/fleet/types'

function toNum(v: string) {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? n : 0
}

export function TripForm() {
  const { data, addTrip, updateTrip } = useFleet()
  const { settings, workers } = data
  const drivers = workers.filter((w) => w.role === 'driver')

  const firstTruck = settings.trucks[0]
  const [tripDate, setTripDate] = useState(todayISO())
  const [truckId, setTruckId] = useState(firstTruck?.id ?? '')
  const [cargo, setCargo] = useState(String(firstTruck?.capacity ?? ''))
  const [destination, setDestination] = useState('')
  const [driverId, setDriverId] = useState('')
  const [untime, setUntime] = useState(false)
  const [allowance, setAllowance] = useState(String(firstTruck?.tripRate ?? ''))
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [savedMsg, setSavedMsg] = useState('')
  const [editing, setEditing] = useState<Trip | null>(null)

  const truck = settings.trucks.find((t) => t.id === truckId)
  const driver = workers.find((w) => w.id === driverId)
  const allowanceNum = toNum(allowance)

  const applyRate = (id: string, isUntime: boolean) => {
    const t = settings.trucks.find((x) => x.id === id)
    if (t) setAllowance(String(isUntime ? t.untimeRate : t.tripRate))
  }

  const handleTruckChange = (id: string) => {
    setTruckId(id)
    const t = settings.trucks.find((x) => x.id === id)
    if (t) setCargo(String(t.capacity))
    applyRate(id, untime)
  }

  const handleUntime = (checked: boolean) => {
    setUntime(checked)
    applyRate(truckId, checked)
  }

  const resetForm = () => {
    setDestination('')
    setDriverId('')
    setUntime(false)
    setNote('')
    if (truck) {
      setCargo(String(truck.capacity))
      setAllowance(String(truck.tripRate))
    }
  }

  const startEdit = (trip: Trip) => {
    setEditing(trip)
    setTripDate(trip.tripDate)
    setTruckId(trip.truckId)
    setCargo(String(trip.cargo || settings.trucks.find((t) => t.id === trip.truckId)?.capacity || ''))
    setDestination(trip.destination)
    setDriverId(trip.driverId)
    setUntime(trip.untime)
    setAllowance(String(trip.allowance))
    setNote(trip.note ?? '')
    setError('')
    setSavedMsg('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const cancelEdit = () => {
    setEditing(null)
    setError('')
    resetForm()
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setSavedMsg('')
    if (!truckId) return setError('Select a vehicle.')
    if (!driverId) return setError('Select a driver.')
    if (!destination.trim()) return setError('Enter the trip destination.')
    if (!tripDate) return setError('Enter the trip date.')

    const trip: Trip = {
      id: editing?.id ?? uid(),
      tripDate,
      truckId,
      destination: destination.trim(),
      driverId,
      untime,
      allowance: allowanceNum,
      cargo: toNum(cargo),
      note: note.trim(),
      createdAt: editing?.createdAt ?? Date.now(),
    }
    if (editing) updateTrip(trip)
    else addTrip(trip)
    setError('')
    setSavedMsg(
      `${editing ? 'Updated' : 'Saved'} trip to ${trip.destination}. ${formatINR(trip.allowance)} allowance recorded for ${driver?.name ?? 'driver'}.`,
    )
    setEditing(null)
    resetForm()
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 lg:grid-cols-[1fr_320px] lg:items-start">
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
          {editing && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/40 bg-primary/10 p-3 text-sm"
            >
              <span className="flex items-center gap-2 font-medium text-primary">
                <Pencil className="size-4" aria-hidden="true" />
                Editing trip to {editing.destination} ({editing.tripDate})
              </span>
              <Button type="button" variant="outline" size="sm" onClick={cancelEdit}>
                <X data-icon="inline-start" />
                Cancel edit
              </Button>
            </div>
          )}
          <Card>
            <CardHeader>
              <CardTitle>Trip Entry</CardTitle>
              <CardDescription>
                Records the trip and the driver&apos;s trip allowance. Log unloading separately in the Unloading tab.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="trip-date">Trip date</Label>
                <Input id="trip-date" type="date" value={tripDate} onChange={(e) => setTripDate(e.target.value)} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="truck">Vehicle</Label>
                <NativeSelect id="truck" value={truckId} onChange={(e) => handleTruckChange(e.target.value)}>
                  {settings.trucks.length === 0 && <option value="">Add a vehicle in Settings</option>}
                  {settings.trucks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.capacity} t)
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label htmlFor="destination">Destination / origin</Label>
                <Input
                  id="destination"
                  placeholder="e.g. UltraTech Factory, Ariyalur"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="driver">Driver</Label>
                <NativeSelect id="driver" value={driverId} onChange={(e) => setDriverId(e.target.value)}>
                  <option value="">Select driver…</option>
                  {drivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cargo">Cargo loaded (t)</Label>
                <Input
                  id="cargo"
                  type="number"
                  min={0}
                  step="0.5"
                  inputMode="decimal"
                  value={cargo}
                  onChange={(e) => setCargo(e.target.value)}
                />
              </div>
              <div className="flex items-center justify-between gap-3 rounded-lg border p-3 sm:col-span-2">
                <Label htmlFor="untime" className="flex items-center gap-2">
                  <Moon className="size-4 text-primary" aria-hidden="true" />
                  Untime / Off-Hours Trip
                  <span className="font-normal text-muted-foreground">({untime ? 'untime rate' : 'normal rate'})</span>
                </Label>
                <Switch id="untime" checked={untime} onCheckedChange={(c) => handleUntime(c)} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="allowance">Driver trip allowance (₹)</Label>
                <Input
                  id="allowance"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={allowance}
                  onChange={(e) => setAllowance(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="trip-note">Note (optional)</Label>
                <Input
                  id="trip-note"
                  placeholder="e.g. Toll paid, diesel"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          {error && (
            <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </p>
          )}
          {savedMsg && (
            <p role="status" className="rounded-lg bg-primary/10 p-3 text-sm text-primary">
              {savedMsg}
            </p>
          )}

          <Button type="submit" size="lg" className="h-11 text-base">
            <Save data-icon="inline-start" />
            {editing ? 'Update trip' : 'Save trip'}
          </Button>
        </form>

        <Card className="lg:sticky lg:top-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <IndianRupee className="size-4 text-primary" aria-hidden="true" />
              Driver Allowance
            </CardTitle>
            <CardDescription>Credited to the driver on the trip date.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Driver</span>
              <span className="font-medium">{driver?.name ?? '—'}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Vehicle</span>
              <span className="font-medium">{truck?.name ?? '—'}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Cargo</span>
              <span className="font-medium tabular-nums">{formatTonnes(toNum(cargo))}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Rate type</span>
              <span className="font-medium">{untime ? 'Untime' : 'Normal'}</span>
            </div>
            <div className="flex items-baseline justify-between gap-2 border-t pt-3">
              <span className="font-semibold">Trip allowance</span>
              <span className="text-2xl font-bold tabular-nums text-primary">{formatINR(allowanceNum)}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <RecentTrips
        editingId={editing?.id ?? null}
        onEdit={startEdit}
        onDeleted={(id) => {
          if (editing?.id === id) cancelEdit()
        }}
      />
    </div>
  )
}
