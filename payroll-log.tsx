'use client'

import { useMemo, useState } from 'react'
import { Download, Search } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useFleet } from './fleet-store'
import { NativeSelect } from './native-select'
import { BUSINESS_NAME, buildPayroll, downloadFile, formatINR, formatTonnes, toCSV } from '@/lib/fleet/calc'

export function PayrollLog() {
  const { data } = useFleet()
  const [query, setQuery] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [truck, setTruck] = useState('')

  const allRows = useMemo(() => buildPayroll(data), [data])

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    const truckName = data.settings.trucks.find((t) => t.id === truck)?.name
    return allRows.filter((r) => {
      if (q && !r.name.toLowerCase().includes(q)) return false
      if (from && r.date < from) return false
      if (to && r.date > to) return false
      if (truckName && !r.trucks.includes(truckName)) return false
      return true
    })
  }, [allRows, query, from, to, truck, data.settings.trucks])

  const totals = rows.reduce(
    (acc, r) => ({
      base: acc.base + r.basePay,
      allowance: acc.allowance + r.tripAllowance,
      unload: acc.unload + r.unloadingShare,
      excess: acc.excess + r.excessAllowance,
      total: acc.total + r.total,
    }),
    { base: 0, allowance: 0, unload: 0, excess: 0, total: 0 },
  )

  const exportCSV = () => {
    const header = [
      'Date',
      'Worker',
      'Role',
      'Present',
      'Trucks',
      'Trips',
      'Tonnes Unloaded',
      'Base Pay (INR)',
      'Trip Allowance (INR)',
      'Unloading Share (INR)',
      'Excess Allowance (INR)',
      'Total Pay (INR)',
    ]
    const body = rows.map((r) => [
      r.date,
      r.name,
      r.role === 'driver' ? 'Driver' : 'Labourer',
      r.present ? 'Yes' : 'No',
      r.trucks.join(' / '),
      r.trips,
      r.tonnes.toFixed(2),
      r.basePay.toFixed(2),
      r.tripAllowance.toFixed(2),
      r.unloadingShare.toFixed(2),
      r.excessAllowance.toFixed(2),
      r.total.toFixed(2),
    ])
    const csv = toCSV([
      [BUSINESS_NAME],
      ['Master Payroll Log', `Exported ${new Date().toLocaleString('en-IN')}`],
      [],
      header,
      ...body,
      [],
      ['', '', '', '', '', '', 'Totals', totals.base.toFixed(2), totals.allowance.toFixed(2), totals.unload.toFixed(2), totals.excess.toFixed(2), totals.total.toFixed(2)],
    ])
    downloadFile(`snhp-payroll-${new Date().toISOString().slice(0, 10)}.csv`, csv)
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1">
          <CardTitle>Master Payroll Log</CardTitle>
          <CardDescription>Per worker, per day. Trip earnings credited on the unloading date.</CardDescription>
        </div>
        <Button onClick={exportCSV} disabled={rows.length === 0} className="bg-accent text-accent-foreground hover:bg-accent/85" size="lg">
          <Download data-icon="inline-start" />
          Export to CSV
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="col-span-2 flex flex-col gap-1.5 md:col-span-1">
            <Label htmlFor="pl-search">Worker name</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                id="pl-search"
                placeholder="Search…"
                className="pl-8"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pl-from">From</Label>
            <Input id="pl-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pl-to">To</Label>
            <Input id="pl-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="col-span-2 flex flex-col gap-1.5 md:col-span-1">
            <Label htmlFor="pl-truck">Truck</Label>
            <NativeSelect id="pl-truck" value={truck} onChange={(e) => setTruck(e.target.value)}>
              <option value="">All trucks</option>
              {data.settings.trucks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            No payroll entries match. Mark attendance or log a trip to get started.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Worker</TableHead>
                  <TableHead>Trucks</TableHead>
                  <TableHead className="text-right">Trips</TableHead>
                  <TableHead className="text-right">Tonnes</TableHead>
                  <TableHead className="text-right">Base</TableHead>
                  <TableHead className="text-right">Allowance</TableHead>
                  <TableHead className="text-right">Unloading</TableHead>
                  <TableHead className="text-right">Excess</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.key}>
                    <TableCell className="whitespace-nowrap">{r.date}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium">{r.name}</span>
                        <Badge variant={r.role === 'driver' ? 'default' : 'secondary'}>
                          {r.role === 'driver' ? 'D' : 'L'}
                        </Badge>
                        {!r.present && (
                          <Badge variant="outline" className="text-destructive">
                            Absent
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{r.trucks.join(', ') || '—'}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.trips}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatTonnes(r.tonnes)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatINR(r.basePay)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatINR(r.tripAllowance)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatINR(r.unloadingShare)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatINR(r.excessAllowance)}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{formatINR(r.total)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={5} className="font-semibold">
                    Totals ({rows.length} entries)
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatINR(totals.base)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatINR(totals.allowance)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatINR(totals.unload)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatINR(totals.excess)}</TableCell>
                  <TableCell className="text-right font-bold tabular-nums">{formatINR(totals.total)}</TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
