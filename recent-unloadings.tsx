'use client'

import { useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import type { Unloading } from '@/lib/fleet/types'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useFleet } from './fleet-store'
import { computeTrip, formatINR, formatTonnes } from '@/lib/fleet/calc'

interface RecentUnloadingsProps {
  editingId: string | null
  onEdit: (u: Unloading) => void
  onDeleted: (id: string) => void
}

export function RecentUnloadings({ editingId, onEdit, onDeleted }: RecentUnloadingsProps) {
  const { data, deleteUnloading } = useFleet()
  const [showAll, setShowAll] = useState(false)
  const list = showAll ? data.unloadings : data.unloadings.slice(0, 10)
  const nameOf = (id: string) => data.workers.find((w) => w.id === id)?.name ?? '—'
  const truckOf = (id: string) => data.settings.trucks.find((t) => t.id === id)?.name ?? '—'
  const tripOf = (id: string) => data.trips.find((t) => t.id === id)

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <CardTitle>{showAll ? 'All Unloadings' : 'Recent Unloadings'}</CardTitle>
          <CardDescription>Unloading pool is split equally across the crew on the unloading date.</CardDescription>
        </div>
        {data.unloadings.length > 10 && (
          <Button variant="outline" size="sm" onClick={() => setShowAll((v) => !v)}>
            {showAll ? 'Show recent 10' : `Show all (${data.unloadings.length})`}
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {list.length === 0 ? (
          <p className="text-sm text-muted-foreground">No unloadings logged yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Vehicle</TableHead>
                  <TableHead>Sites</TableHead>
                  <TableHead>Crew</TableHead>
                  <TableHead className="text-right">Tonnes</TableHead>
                  <TableHead className="text-right">Pool</TableHead>
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((u) => {
                  const b = computeTrip(u)
                  const trip = tripOf(u.tripId)
                  const crew = [
                    ...(u.includeDriver && u.driverId ? [nameOf(u.driverId)] : []),
                    ...u.labourerIds.map(nameOf),
                  ]
                  return (
                    <TableRow key={u.id} data-state={editingId === u.id ? 'selected' : undefined}>
                      <TableCell className="whitespace-nowrap text-xs">
                        {u.unloadDate}
                        {trip && (
                          <>
                            <br />
                            <span className="text-muted-foreground">Trip {trip.tripDate}</span>
                          </>
                        )}
                      </TableCell>
                      <TableCell>{truckOf(u.truckId)}</TableCell>
                      <TableCell className="text-xs">
                        {u.stops.map((s) => `${s.site} (${s.tonnes}t)`).join(', ')}
                      </TableCell>
                      <TableCell className="text-xs">{crew.join(', ') || '—'}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatTonnes(b.totalTonnes)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatINR(b.pool)}</TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant={editingId === u.id ? 'secondary' : 'ghost'}
                            size="icon-sm"
                            aria-label={`Edit unloading on ${u.unloadDate}`}
                            aria-pressed={editingId === u.id}
                            onClick={() => onEdit(u)}
                          >
                            <Pencil />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Delete unloading on ${u.unloadDate}`}
                            onClick={() => {
                              if (window.confirm('Delete this unloading entry?')) {
                                deleteUnloading(u.id)
                                onDeleted(u.id)
                              }
                            }}
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
