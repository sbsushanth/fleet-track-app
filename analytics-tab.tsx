'use client'

import { useMemo } from 'react'
import { Truck, Trophy, Scale } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useFleet } from './fleet-store'
import { PayrollLog } from './payroll-log'
import { computeTrip, formatINR, formatTonnes, labourerTonnes } from '@/lib/fleet/calc'

export function AnalyticsTab() {
  const { data } = useFleet()

  const vehicles = useMemo(
    () =>
      data.settings.trucks.map((truck) => {
        const trips = data.trips.filter((t) => t.truckId === truck.id)
        const tonnes = data.unloadings
          .filter((u) => u.truckId === truck.id)
          .reduce((sum, u) => sum + computeTrip(u).totalTonnes, 0)
        const destinations = Array.from(new Set(trips.map((t) => t.destination))).slice(0, 5)
        return { truck, count: trips.length, tonnes, destinations }
      }),
    [data],
  )

  const driverBoard = useMemo(
    () =>
      data.workers
        .filter((w) => w.role === 'driver')
        .map((d) => {
          const trips = data.trips.filter((t) => t.driverId === d.id)
          const untime = trips.filter((t) => t.untime).length
          const allowance = trips.reduce((sum, t) => sum + t.allowance, 0)
          return { worker: d, normal: trips.length - untime, untime, total: trips.length, allowance }
        })
        .sort((a, b) => b.total - a.total),
    [data],
  )

  const labourBoard = useMemo(() => {
    const totals = labourerTonnes(data)
    const list = data.workers
      .filter((w) => w.role === 'labourer')
      .map((l) => ({ worker: l, tonnes: totals[l.id] ?? 0 }))
      .sort((a, b) => b.tonnes - a.tonnes)
    const max = Math.max(1, ...list.map((l) => l.tonnes))
    const avg = list.length ? list.reduce((s, l) => s + l.tonnes, 0) / list.length : 0
    return { list, max, avg }
  }, [data])

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="vehicles-heading" className="flex flex-col gap-3">
        <h2 id="vehicles-heading" className="text-lg font-semibold">
          Vehicles
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {vehicles.map((v) => (
            <Card key={v.truck.id}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Truck className="size-4 text-primary" aria-hidden="true" />
                  {v.truck.name}
                </CardTitle>
                <CardDescription>
                  {v.truck.capacity} t capacity · {formatINR(v.truck.tripRate)}/trip
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <dl className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-muted p-2.5">
                    <dt className="text-xs text-muted-foreground">Trips</dt>
                    <dd className="text-xl font-bold tabular-nums">{v.count}</dd>
                  </div>
                  <div className="rounded-lg bg-muted p-2.5">
                    <dt className="text-xs text-muted-foreground">Tonnage</dt>
                    <dd className="text-xl font-bold tabular-nums">{formatTonnes(v.tonnes)}</dd>
                  </div>
                </dl>
                <div className="flex flex-wrap gap-1.5">
                  {v.destinations.length === 0 ? (
                    <span className="text-xs text-muted-foreground">No destinations yet</span>
                  ) : (
                    v.destinations.map((d) => (
                      <Badge key={d} variant="secondary">
                        {d}
                      </Badge>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="size-4 text-primary" aria-hidden="true" />
              Driver Trips
            </CardTitle>
            <CardDescription>Normal vs. untime trips per driver.</CardDescription>
          </CardHeader>
          <CardContent>
            {driverBoard.length === 0 ? (
              <p className="text-sm text-muted-foreground">No drivers in roster.</p>
            ) : (
              <ol className="flex flex-col divide-y">
                {driverBoard.map((d, i) => (
                  <li key={d.worker.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="flex items-center gap-3">
                      <span className="flex size-7 items-center justify-center rounded-full bg-secondary text-xs font-bold">
                        {i + 1}
                      </span>
                      <div className="flex flex-col">
                        <span className="font-medium">{d.worker.name}</span>
                        <span className="text-xs text-muted-foreground">
                          Allowance earned {formatINR(d.allowance)}
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <Badge variant="secondary">{d.normal} normal</Badge>
                      <Badge className="bg-accent text-accent-foreground">{d.untime} untime</Badge>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Scale className="size-4 text-primary" aria-hidden="true" />
              Labourer Fair Workload
            </CardTitle>
            <CardDescription>
              Cumulative tonnes unloaded · average {formatTonnes(labourBoard.avg)}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {labourBoard.list.length === 0 ? (
              <p className="text-sm text-muted-foreground">No labourers in roster.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {labourBoard.list.map((l) => {
                  const pct = (l.tonnes / labourBoard.max) * 100
                  const above = labourBoard.avg > 0 && l.tonnes > labourBoard.avg * 1.2
                  const below = labourBoard.avg > 0 && l.tonnes < labourBoard.avg * 0.8
                  return (
                    <li key={l.worker.id} className="flex flex-col gap-1">
                      <div className="flex justify-between text-sm">
                        <span className="font-medium">{l.worker.name}</span>
                        <span className="tabular-nums text-muted-foreground">
                          {formatTonnes(l.tonnes)}
                          {above && <span className="text-destructive"> · heavy</span>}
                          {below && <span className="text-primary"> · light</span>}
                        </span>
                      </div>
                      <div
                        className="h-2.5 overflow-hidden rounded-full bg-muted"
                        role="meter"
                        aria-label={`${l.worker.name} workload`}
                        aria-valuemin={0}
                        aria-valuemax={labourBoard.max}
                        aria-valuenow={Number(l.tonnes.toFixed(2))}
                      >
                        <div
                          className={`h-full rounded-full ${above ? 'bg-destructive' : 'bg-primary'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <PayrollLog />
    </div>
  )
}
