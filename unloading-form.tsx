'use client'

import { useMemo, useState } from 'react'
import { MapPin, Pencil, Plus, Save, Trash2, X } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Checkbox } from '@/components/ui/checkbox'
import { Button } from '@/components/ui/button'
import { useFleet } from './fleet-store'
import { NativeSelect } from './native-select'
import { PayoutPreview } from './payout-preview'
import { RecentUnloadings } from './recent-unloadings'
import { MATERIALS } from '@/lib/fleet/defaults'
import { baseRateFor, computeTrip, formatTonnes, labourerTonnes, todayISO, uid } from '@/lib/fleet/calc'
import type { Unloading, UnloadStop } from '@/lib/fleet/types'

interface StopDraft {
  id: string
  site: string
  material: string
  tonnes: string
  rate: string
}

function toNum(v: string) {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? n : 0
}

export function UnloadingForm() {
  const { data, addUnloading, updateUnloading } = useFleet()
  const { settings, workers } = data
  const drivers = workers.filter((w) => w.role === 'driver')
  const labourers = workers.filter((w) => w.role === 'labourer')

  const blankStop = (tonnes = ''): StopDraft => ({
    id: uid(),
    site: '',
    material: 'Cement',
    tonnes,
    rate: String(settings.defaultUnloadRate),
  })

  const [tripId, setTripId] = useState('')
  const [unloadDate, setUnloadDate] = useState(todayISO())
  const [truckId, setTruckId] = useState(settings.trucks[0]?.id ?? '')
  const [driverId, setDriverId] = useState('')
  const [stops, setStops] = useState<StopDraft[]>(() => [blankStop(String(settings.trucks[0]?.capacity ?? ''))])
  const [includeDriver, setIncludeDriver] = useState(false)
  const [labourerIds, setLabourerIds] = useState<string[]>([])
  const [error, setError] = useState('')
  const [savedMsg, setSavedMsg] = useState('')
  const [editing, setEditing] = useState<Unloading | null>(null)

  const unloadedTripIds = useMemo(() => new Set(data.unloadings.map((u) => u.tripId)), [data.unloadings])
  const tripOptions = data.trips.filter((t) => !unloadedTripIds.has(t.id) || t.id === editing?.tripId)
  const linkedTrip = data.trips.find((t) => t.id === tripId)
  const truck = settings.trucks.find((t) => t.id === truckId)
  const driver = workers.find((w) => w.id === driverId)
  const cumulative = useMemo(() => labourerTonnes(data), [data])
  const cargoNum = linkedTrip?.cargo || truck?.capacity || 0

  const parsedStops: UnloadStop[] = stops.map((s) => ({
    id: s.id,
    site: s.site.trim(),
    material: s.material,
    tonnes: toNum(s.tonnes),
    rate: toNum(s.rate),
  }))
  const breakdown = computeTrip({ stops: parsedStops, includeDriver, labourerIds, driverId })
  const remaining = cargoNum - breakdown.totalTonnes
  const truckName = (id: string) => settings.trucks.find((t) => t.id === id)?.name ?? '—'

  const handleTripChange = (id: string) => {
    setTripId(id)
    const t = data.trips.find((x) => x.id === id)
    if (!t) return
    setTruckId(t.truckId)
    setDriverId(t.driverId)
    if (stops.length === 1 && !stops[0].site) {
      setStops([{ ...stops[0], tonnes: String(t.cargo || truck?.capacity || '') }])
    }
  }

  const updateStop = (id: string, field: keyof Omit<StopDraft, 'id'>, value: string) => {
    setStops((prev) => prev.map((s) => (s.id === id ? { ...s, [field]: value } : s)))
  }

  const addStop = () => {
    setStops((prev) => [
      ...prev,
      {
        ...blankStop(remaining > 0 ? String(Number(remaining.toFixed(2))) : ''),
        material: prev[prev.length - 1]?.material ?? 'Cement',
      },
    ])
  }

  const resetForm = () => {
    setTripId('')
    setDriverId('')
    setIncludeDriver(false)
    setLabourerIds([])
    setStops([blankStop(String(truck?.capacity ?? ''))])
  }

  const startEdit = (u: Unloading) => {
    setEditing(u)
    setTripId(u.tripId)
    setUnloadDate(u.unloadDate)
    setTruckId(u.truckId)
    setDriverId(u.driverId)
    setStops(u.stops.map((s) => ({ ...s, tonnes: String(s.tonnes), rate: String(s.rate) })))
    setIncludeDriver(u.includeDriver)
    setLabourerIds(u.labourerIds)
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
    if (!unloadDate) return setError('Enter the unloading date.')
    if (!truckId) return setError('Select a vehicle.')
    if (linkedTrip && unloadDate < linkedTrip.tripDate) return setError('Unloading date cannot be before the trip date.')
    const validStops = parsedStops.filter((s) => s.tonnes > 0)
    if (validStops.length === 0) return setError('Add at least one unloading row with tonnes.')
    if (validStops.some((s) => !s.site)) return setError('Enter a site name for every unloading row.')
    if (includeDriver && !driverId) return setError('Select the driver to include them in the crew.')
    if (breakdown.crewCount === 0) return setError('Assign at least one labourer or include the driver.')

    const unloading: Unloading = {
      id: editing?.id ?? uid(),
      tripId,
      unloadDate,
      truckId,
      driverId,
      stops: validStops,
      includeDriver,
      labourerIds,
      createdAt: editing?.createdAt ?? Date.now(),
    }
    if (editing) updateUnloading(unloading)
    else addUnloading(unloading)
    setError('')
    setSavedMsg(`${editing ? 'Updated' : 'Saved'} unloading of ${formatTonnes(breakdown.totalTonnes)}.`)
    setEditing(null)
    resetForm()
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
          {editing && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/40 bg-primary/10 p-3 text-sm"
            >
              <span className="flex items-center gap-2 font-medium text-primary">
                <Pencil className="size-4" aria-hidden="true" />
                Editing unloading on {editing.unloadDate}
              </span>
              <Button type="button" variant="outline" size="sm" onClick={cancelEdit}>
                <X data-icon="inline-start" />
                Cancel edit
              </Button>
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Unloading Entry</CardTitle>
              <CardDescription>
                Link it to a trip to auto-fill vehicle and driver, or log it on its own.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label htmlFor="link-trip">Linked trip</Label>
                <NativeSelect id="link-trip" value={tripId} onChange={(e) => handleTripChange(e.target.value)}>
                  <option value="">No linked trip</option>
                  {tripOptions.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.tripDate} · {truckName(t.truckId)} · {t.destination}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="unload-date">Unloading date</Label>
                <Input
                  id="unload-date"
                  type="date"
                  min={linkedTrip?.tripDate}
                  value={unloadDate}
                  onChange={(e) => setUnloadDate(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="u-truck">Vehicle</Label>
                <NativeSelect id="u-truck" value={truckId} onChange={(e) => setTruckId(e.target.value)}>
                  {settings.trucks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.capacity} t)
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label htmlFor="u-driver">Driver</Label>
                <NativeSelect id="u-driver" value={driverId} onChange={(e) => setDriverId(e.target.value)}>
                  <option value="">Select driver…</option>
                  {drivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <CardTitle>Split Unloading</CardTitle>
                <CardDescription>
                  Allocated {formatTonnes(breakdown.totalTonnes)} of {formatTonnes(cargoNum)}
                  {remaining > 0.001 && ` · ${formatTonnes(remaining)} remaining`}
                  {remaining < -0.001 && ` · ${formatTonnes(-remaining)} over`}
                </CardDescription>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addStop}>
                <Plus data-icon="inline-start" />
                Add site
              </Button>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {stops.map((s, i) => (
                <fieldset
                  key={s.id}
                  className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/40 p-3 sm:grid-cols-[1.5fr_1fr_0.8fr_0.8fr_auto]"
                >
                  <legend className="sr-only">Unloading row {i + 1}</legend>
                  <div className="col-span-2 flex flex-col gap-1.5 sm:col-span-1">
                    <Label htmlFor={`site-${s.id}`} className="flex items-center gap-1">
                      <MapPin className="size-3.5" aria-hidden="true" />
                      Site {i + 1}
                    </Label>
                    <Input
                      id={`site-${s.id}`}
                      placeholder="Site / customer name"
                      value={s.site}
                      onChange={(e) => updateStop(s.id, 'site', e.target.value)}
                    />
                  </div>
                  <div className="col-span-2 flex flex-col gap-1.5 sm:col-span-1">
                    <Label htmlFor={`mat-${s.id}`}>Material</Label>
                    <NativeSelect
                      id={`mat-${s.id}`}
                      value={s.material}
                      onChange={(e) => updateStop(s.id, 'material', e.target.value)}
                    >
                      {MATERIALS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`ton-${s.id}`}>Tonnes</Label>
                    <Input
                      id={`ton-${s.id}`}
                      type="number"
                      min={0}
                      step="0.5"
                      inputMode="decimal"
                      value={s.tonnes}
                      onChange={(e) => updateStop(s.id, 'tonnes', e.target.value)}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`rate-${s.id}`}>₹ / tonne</Label>
                    <Input
                      id={`rate-${s.id}`}
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={s.rate}
                      onChange={(e) => updateStop(s.id, 'rate', e.target.value)}
                    />
                  </div>
                  <div className="col-span-2 flex items-end justify-end sm:col-span-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={stops.length === 1}
                      onClick={() => setStops((prev) => prev.filter((x) => x.id !== s.id))}
                      aria-label={`Remove site ${i + 1}`}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </fieldset>
              ))}

              <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
                <Label htmlFor="include-driver" className="flex flex-col items-start gap-0.5">
                  Include driver in unloading crew?
                  <span className="text-xs font-normal text-muted-foreground">
                    {includeDriver ? 'Yes — driver shares the unloading pool' : 'No — pool split among labourers only'}
                  </span>
                </Label>
                <Switch id="include-driver" checked={includeDriver} onCheckedChange={(c) => setIncludeDriver(c)} />
              </div>

              <div className="flex flex-col gap-2">
                <span id="labourers-label" className="text-sm font-medium">
                  Assigned labourers
                  <span className="font-normal text-muted-foreground"> · cumulative tonnes shown for fair rotation</span>
                </span>
                {labourers.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No labourers in roster. Add them in Settings.</p>
                ) : (
                  <ul aria-labelledby="labourers-label" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {[...labourers]
                      .sort((a, b) => (cumulative[a.id] ?? 0) - (cumulative[b.id] ?? 0))
                      .map((l) => {
                        const present = data.attendance[unloadDate]?.[l.id]?.present
                        const checked = labourerIds.includes(l.id)
                        return (
                          <li key={l.id}>
                            <label
                              htmlFor={`lab-${l.id}`}
                              className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors has-data-checked:border-primary has-data-checked:bg-primary/5"
                            >
                              <Checkbox
                                id={`lab-${l.id}`}
                                checked={checked}
                                onCheckedChange={(c) =>
                                  setLabourerIds((prev) => (c ? [...prev, l.id] : prev.filter((x) => x !== l.id)))
                                }
                              />
                              <span className="flex flex-1 flex-col">
                                <span className="font-medium">{l.name}</span>
                                <span className="text-xs text-muted-foreground">
                                  {formatTonnes(cumulative[l.id] ?? 0)} moved
                                  {present ? '' : ' · not marked present'}
                                </span>
                              </span>
                            </label>
                          </li>
                        )
                      })}
                  </ul>
                )}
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
            {editing ? 'Update unloading' : 'Save unloading'}
          </Button>
        </form>

        <PayoutPreview
          breakdown={breakdown}
          driver={driver}
          driverBase={baseRateFor(driver, settings)}
          allowance={0}
          includeDriver={includeDriver}
          labourers={labourers
            .filter((l) => labourerIds.includes(l.id))
            .map((l) => ({ worker: l, base: baseRateFor(l, settings) }))}
          capacity={cargoNum}
        />
      </div>

      <RecentUnloadings
        editingId={editing?.id ?? null}
        onEdit={startEdit}
        onDeleted={(id) => {
          if (editing?.id === id) cancelEdit()
        }}
      />
    </div>
  )
}
