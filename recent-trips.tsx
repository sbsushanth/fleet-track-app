'use client'

import { useMemo, useState } from 'react'
import { Moon, Pencil, Trash2 } from 'lucide-react'
import type { Trip } from '@/lib/fleet/types'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useFleet } from './fleet-store'
import { formatINR, formatTonnes } from '@/lib/fleet/calc'

interface RecentTripsProps {
  editingId: string | null
  onEdit: (trip: Trip) => void
  onDeleted: (id: string) => void
}

export function RecentTrips({ editingId, onEdit, onDeleted }: RecentTripsProps) {
  const { data, deleteTrip } = useFleet()
  const [showAll, setShowAll] = useState(false)
  const trips = showAll ? data.trips : data.trips.slice(0, 10)
  const nameOf = (id: string) => data.workers.find((w) => w.id === id)?.name ?? '—'
  const truckOf = (id: string) => data.settings.trucks.find((t) => t.id === id)?.name ?? '—'
  const unloadedTripIds = useMemo(() => new Set(data.unloadings.map((u) => u.tripId)), [data.unloadings])

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <CardTitle>{showAll ? 'All Trips' : 'Recent Trips'}</CardTitle>
          <CardDescription>Driver trip allowances. Unloading status shows whether it has been logged.</CardDescription>
        </div>
        {data.trips.length > 10 && (
          <Button variant="outline" size="sm" onClick={() => setShowAll((v) => !v)}>
            {showAll ? 'Show recent 10' : `Show all (${data.trips.length})`}
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {trips.length === 0 ? (
          <p className="text-sm text-muted-foreground">No trips logged yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Vehicle</TableHead>
                  <TableHead>Destination</TableHead>
                  <TableHead>Driver</TableHead>
                  <TableHead className="text-right">Cargo</TableHead>
                  <TableHead className="text-right">Allowance</TableHead>
                  <TableHead>Unloading</TableHead>
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {trips.map((t) => (
                  <TableRow key={t.id} data-state={editingId === t.id ? 'selected' : undefined}>
                    <TableCell className="whitespace-nowrap text-xs">{t.tripDate}</TableCell>
                    <TableCell>{truckOf(t.truckId)}</TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium">{t.destination}</span>
                        {t.note && <span className="text-xs text-muted-foreground">{t.note}</span>}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        {nameOf(t.driverId)}
                        {t.untime && (
                          <Badge variant="outline" className="gap-1">
                            <Moon className="size-3" aria-hidden="true" />
                            Untime
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatTonnes(t.cargo || 0)}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{formatINR(t.allowance)}</TableCell>
                    <TableCell>
                      {unloadedTripIds.has(t.id) ? (
                        <Badge variant="secondary">Logged</Badge>
                      ) : (
                        <Badge variant="outline" className="text-muted-foreground">
                          Pending
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant={editingId === t.id ? 'secondary' : 'ghost'}
                          size="icon-sm"
                          aria-label={`Edit trip to ${t.destination}`}
                          aria-pressed={editingId === t.id}
                          onClick={() => onEdit(t)}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Delete trip to ${t.destination}`}
                          onClick={() => {
                            if (window.confirm('Delete this trip? Its unloading entry (if any) stays saved.')) {
                              deleteTrip(t.id)
                              onDeleted(t.id)
                            }
                          }}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
