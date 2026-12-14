'use client'

import { useState } from 'react'
import { CalendarDays, CheckCheck } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useFleet } from './fleet-store'
import { baseRateFor, dayBasePay, formatINR, todayISO } from '@/lib/fleet/calc'
import type { AttendanceEntry } from '@/lib/fleet/types'

const EMPTY: AttendanceEntry = { present: false, inTime: '', outTime: '' }

function nowTime() {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function AttendanceTab() {
  const { data, setAttendance } = useFleet()
  const [date, setDate] = useState(todayISO())
  const day = data.attendance[date] ?? {}

  const presentCount = data.workers.filter((w) => day[w.id]?.present).length
  const baseTotal = data.workers
    .filter((w) => day[w.id]?.present)
    .reduce((sum, w) => sum + dayBasePay(day[w.id], w, data.settings), 0)

  const togglePresent = (workerId: string, present: boolean) => {
    const current = day[workerId] ?? EMPTY
    setAttendance(date, workerId, {
      ...current,
      present,
      inTime: present && !current.inTime ? nowTime() : current.inTime,
    })
  }

  const markAllPresent = () => {
    const time = nowTime()
    for (const w of data.workers) {
      const current = day[w.id] ?? EMPTY
      if (!current.present) {
        setAttendance(date, w.id, { ...current, present: true, inTime: current.inTime || time })
      }
    }
  }

  const groups = [
    { title: 'Drivers', workers: data.workers.filter((w) => w.role === 'driver') },
    { title: 'Labourers', workers: data.workers.filter((w) => w.role === 'labourer') },
  ]

  return (
    <Card>
      <CardHeader className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-1">
          <CardTitle>Attendance & Shift Tracker</CardTitle>
          <CardDescription>
            Marking a worker present credits their daily base pay. Edit the amount to change pay for that day only.
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="att-date" className="flex items-center gap-1.5">
              <CalendarDays className="size-3.5" aria-hidden="true" />
              Date
            </Label>
            <Input id="att-date" type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          </div>
          <Button variant="outline" onClick={markAllPresent}>
            <CheckCheck data-icon="inline-start" />
            Mark all present
          </Button>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="flex flex-wrap gap-2 text-sm">
          <Badge variant="secondary">
            Present: {presentCount}/{data.workers.length}
          </Badge>
          <Badge variant="secondary">Base pay total: {formatINR(baseTotal)}</Badge>
        </div>

        {groups.map((group) => (
          <section key={group.title} className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-muted-foreground">{group.title}</h3>
            {group.workers.length === 0 ? (
              <p className="text-sm text-muted-foreground">No {group.title.toLowerCase()} yet. Add them in Settings.</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Present</TableHead>
                      <TableHead>In-Time</TableHead>
                      <TableHead>Out-Time</TableHead>
                      <TableHead className="text-right">Base Pay</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {group.workers.map((w) => {
                      const entry = day[w.id] ?? EMPTY
                      return (
                        <TableRow key={w.id} data-state={entry.present ? 'selected' : undefined}>
                          <TableCell className="font-medium">{w.name}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Switch
                                id={`p-${w.id}`}
                                checked={entry.present}
                                onCheckedChange={(checked) => togglePresent(w.id, checked)}
                                aria-label={`${w.name} present`}
                              />
                              <span className="text-xs text-muted-foreground">
                                {entry.present ? 'Present' : 'Absent'}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Input
                              type="time"
                              className="w-28"
                              aria-label={`${w.name} in-time`}
                              value={entry.inTime}
                              disabled={!entry.present}
                              onChange={(e) => setAttendance(date, w.id, { ...entry, inTime: e.target.value })}
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              type="time"
                              className="w-28"
                              aria-label={`${w.name} out-time`}
                              value={entry.outTime}
                              disabled={!entry.present}
                              onChange={(e) => setAttendance(date, w.id, { ...entry, outTime: e.target.value })}
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            {entry.present ? (
                              <div className="flex flex-col items-end gap-0.5">
                                <Input
                                  type="number"
                                  min={0}
                                  inputMode="numeric"
                                  className="w-28 text-right tabular-nums"
                                  aria-label={`${w.name} base pay for ${date}`}
                                  value={dayBasePay(entry, w, data.settings)}
                                  onChange={(e) => {
                                    const n = Number(e.target.value)
                                    setAttendance(date, w.id, {
                                      ...entry,
                                      basePay: Number.isFinite(n) && n >= 0 ? n : 0,
                                    })
                                  }}
                                />
                                {typeof entry.basePay === 'number' &&
                                entry.basePay !== baseRateFor(w, data.settings) ? (
                                  <button
                                    type="button"
                                    className="text-xs text-primary underline-offset-2 hover:underline"
                                    onClick={() => setAttendance(date, w.id, { ...entry, basePay: undefined })}
                                  >
                                    Reset to {formatINR(baseRateFor(w, data.settings))}
                                  </button>
                                ) : null}
                              </div>
                            ) : (
                              <span className="tabular-nums text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </section>
        ))}
      </CardContent>
    </Card>
  )
}
