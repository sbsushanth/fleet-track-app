'use client'

import { useState } from 'react'
import { Plus, RotateCcw, Settings2, Trash2, Truck as TruckIcon, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { useFleet } from './fleet-store'
import { NativeSelect } from './native-select'
import { uid } from '@/lib/fleet/calc'
import type { Role, Settings } from '@/lib/fleet/types'

function num(v: string) {
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 ? n : 0
}

export function SettingsDialog() {
  const { data, updateSettings, addWorker, removeWorker, updateWorker, resetAll } = useFleet()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Settings>(data.settings)
  const [newName, setNewName] = useState('')
  const [newRole, setNewRole] = useState<Role>('labourer')

  const handleOpenChange = (next: boolean) => {
    if (next) setDraft(data.settings)
    setOpen(next)
  }

  const updateTruck = (id: string, field: 'name' | 'capacity' | 'tripRate' | 'untimeRate', value: string) => {
    setDraft((d) => ({
      ...d,
      trucks: d.trucks.map((t) =>
        t.id === id ? { ...t, [field]: field === 'name' ? value : num(value) } : t,
      ),
    }))
  }

  const save = () => {
    updateSettings({
      ...draft,
      trucks: draft.trucks.map((t, i) => ({ ...t, name: t.name.trim() || `Truck ${i + 1}` })),
    })
    setOpen(false)
  }

  const handleAddWorker = (e: React.FormEvent) => {
    e.preventDefault()
    const name = newName.trim()
    if (!name) return
    addWorker({ id: uid(), name, role: newRole })
    setNewName('')
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button variant="secondary" size="sm" />}>
        <Settings2 data-icon="inline-start" />
        Settings
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Fleet & Payroll Settings</DialogTitle>
          <DialogDescription>
            Edit truck details, default rates, and your worker roster. Saved to this device.
          </DialogDescription>
        </DialogHeader>

        <section className="flex flex-col gap-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <TruckIcon className="size-4 text-primary" aria-hidden="true" />
            Trucks
          </h3>
          {draft.trucks.map((truck, i) => (
            <div key={truck.id} className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/40 p-3 sm:grid-cols-4">
              <div className="col-span-2 flex flex-col gap-1.5 sm:col-span-1">
                <Label htmlFor={`tn-${truck.id}`}>Name / Reg. No.</Label>
                <Input
                  id={`tn-${truck.id}`}
                  value={truck.name}
                  placeholder={`Truck ${i + 1}`}
                  onChange={(e) => updateTruck(truck.id, 'name', e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`tc-${truck.id}`}>Capacity (t)</Label>
                <Input
                  id={`tc-${truck.id}`}
                  type="number"
                  min={0}
                  step="0.5"
                  inputMode="decimal"
                  value={truck.capacity}
                  onChange={(e) => updateTruck(truck.id, 'capacity', e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`tr-${truck.id}`}>Trip rate (₹)</Label>
                <Input
                  id={`tr-${truck.id}`}
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={truck.tripRate}
                  onChange={(e) => updateTruck(truck.id, 'tripRate', e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`tu-${truck.id}`}>Untime rate (₹)</Label>
                <Input
                  id={`tu-${truck.id}`}
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={truck.untimeRate}
                  onChange={(e) => updateTruck(truck.id, 'untimeRate', e.target.value)}
                />
              </div>
            </div>
          ))}
        </section>

        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold">Default Rates</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="driver-rate">Driver base pay / day (₹)</Label>
              <Input
                id="driver-rate"
                type="number"
                min={0}
                value={draft.driverBaseRate}
                onChange={(e) => setDraft((d) => ({ ...d, driverBaseRate: num(e.target.value) }))}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="lab-rate">Labourer base pay / day (₹)</Label>
              <Input
                id="lab-rate"
                type="number"
                min={0}
                value={draft.labourerBaseRate}
                onChange={(e) => setDraft((d) => ({ ...d, labourerBaseRate: num(e.target.value) }))}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="unload-rate">Unloading rate / tonne (₹)</Label>
              <Input
                id="unload-rate"
                type="number"
                min={0}
                value={draft.defaultUnloadRate}
                onChange={(e) => setDraft((d) => ({ ...d, defaultUnloadRate: num(e.target.value) }))}
              />
            </div>
          </div>
        </section>

        <div className="flex justify-end">
          <Button onClick={save}>Save settings</Button>
        </div>

        <section className="flex flex-col gap-3 border-t pt-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Users className="size-4 text-primary" aria-hidden="true" />
            Worker Roster
            <span className="font-normal text-muted-foreground">(saved instantly · leave base pay blank to use the default)</span>
          </h3>
          <form onSubmit={handleAddWorker} className="flex flex-col gap-2 sm:flex-row">
            <Label htmlFor="new-worker" className="sr-only">
              Worker name
            </Label>
            <Input
              id="new-worker"
              placeholder="Worker name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="sm:flex-1"
            />
            <Label htmlFor="new-role" className="sr-only">
              Role
            </Label>
            <div className="sm:w-36">
              <NativeSelect id="new-role" value={newRole} onChange={(e) => setNewRole(e.target.value as Role)}>
                <option value="labourer">Labourer</option>
                <option value="driver">Driver</option>
              </NativeSelect>
            </div>
            <Button type="submit" variant="outline">
              <Plus data-icon="inline-start" />
              Add
            </Button>
          </form>
          <ul className="flex flex-col divide-y rounded-lg border">
            {data.workers.map((w) => (
              <li key={w.id} className="flex items-center justify-between gap-2 px-3 py-2">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <span className="truncate font-medium">{w.name}</span>
                  <Badge variant={w.role === 'driver' ? 'default' : 'secondary'}>
                    {w.role === 'driver' ? 'Driver' : 'Labourer'}
                  </Badge>
                </div>
                <div className="flex items-center gap-1.5">
                  <Label htmlFor={`wr-${w.id}`} className="text-xs font-normal text-muted-foreground">
                    Base ₹/day
                  </Label>
                  <Input
                    id={`wr-${w.id}`}
                    type="number"
                    min={0}
                    inputMode="numeric"
                    className="h-8 w-24 text-right tabular-nums"
                    placeholder={String(w.role === 'driver' ? data.settings.driverBaseRate : data.settings.labourerBaseRate)}
                    value={w.baseRate ?? ''}
                    onChange={(e) => {
                      const raw = e.target.value
                      updateWorker({ ...w, baseRate: raw === '' ? undefined : num(raw) })
                    }}
                  />
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => removeWorker(w.id)}
                  aria-label={`Remove ${w.name}`}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-2 border-t pt-4">
          <Button
            variant="destructive"
            size="sm"
            className="self-start"
            onClick={() => {
              if (window.confirm('Clear all trips, attendance and settings? This cannot be undone.')) {
                resetAll()
                setOpen(false)
              }
            }}
          >
            <RotateCcw data-icon="inline-start" />
            Reset all data
          </Button>
        </section>
      </DialogContent>
    </Dialog>
  )
}
