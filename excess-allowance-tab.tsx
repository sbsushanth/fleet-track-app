'use client'

import { useMemo, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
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
import { formatINR, todayISO, uid } from '@/lib/fleet/calc'

const REASONS = ['Overtime', 'Night halt', 'Food / Bata', 'Toll / Parking', 'Extra loading', 'Bonus', 'Other']

export function ExcessAllowanceTab() {
  const { data, addAllowance, deleteAllowance } = useFleet()
  const [date, setDate] = useState(todayISO())
  const [workerId, setWorkerId] = useState('')
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState(REASONS[0])
  const [note, setNote] = useState('')
  const [filterWorker, setFilterWorker] = useState('')

  const workerName = (id: string) => data.workers.find((w) => w.id === id)?.name ?? 'Removed worker'
  const amountNum = Number(amount)
  const canSave = Boolean(workerId && date && amountNum > 0)

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSave) return
    addAllowance({
      id: uid(),
      date,
      workerId,
      amount: amountNum,
      reason: note.trim() ? `${reason} – ${note.trim()}` : reason,
      createdAt: Date.now(),
    })
    setAmount('')
    setNote('')
  }

  const entries = useMemo(
    () =>
      data.allowances
        .filter((a) => !filterWorker || a.workerId === filterWorker)
        .sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date))),
    [data.allowances, filterWorker],
  )

  const perPerson = useMemo(() => {
    const totals = new Map<string, { amount: number; count: number }>()
    for (const a of data.allowances) {
      const t = totals.get(a.workerId) ?? { amount: 0, count: 0 }
      t.amount += Number(a.amount) || 0
      t.count += 1
      totals.set(a.workerId, t)
    }
    return Array.from(totals.entries())
      .map(([id, t]) => ({ id, name: workerName(id), ...t }))
      .sort((a, b) => b.amount - a.amount)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.allowances, data.workers])

  const listTotal = entries.reduce((s, a) => s + (Number(a.amount) || 0), 0)

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Add Excess Allowance</CardTitle>
            <CardDescription>
              Extra money for a person on a day. It is added to their total in the payroll log.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={save} className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="ea-date">Date</Label>
                  <Input id="ea-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="ea-amount">Amount (₹)</Label>
                  <Input
                    id="ea-amount"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="1"
                    placeholder="0"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ea-worker">Person</Label>
                <NativeSelect id="ea-worker" value={workerId} onChange={(e) => setWorkerId(e.target.value)} required>
                  <option value="">Select a person…</option>
                  <optgroup label="Drivers">
                    {data.workers
                      .filter((w) => w.role === 'driver')
                      .map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                  </optgroup>
                  <optgroup label="Labourers">
                    {data.workers
                      .filter((w) => w.role === 'labourer')
                      .map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                  </optgroup>
                </NativeSelect>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ea-reason">Reason</Label>
                <NativeSelect id="ea-reason" value={reason} onChange={(e) => setReason(e.target.value)}>
                  {REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ea-note">Note (optional)</Label>
                <Input
                  id="ea-note"
                  placeholder="e.g. Stayed late at Madurai site"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
              <Button type="submit" size="lg" disabled={!canSave}>
                <Plus data-icon="inline-start" />
                Add allowance
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Total per Person</CardTitle>
            <CardDescription>All excess allowances given so far.</CardDescription>
          </CardHeader>
          <CardContent>
            {perPerson.length === 0 ? (
              <p className="text-sm text-muted-foreground">No allowances recorded yet.</p>
            ) : (
              <ul className="flex flex-col divide-y">
                {perPerson.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                    <span className="font-medium">{p.name}</span>
                    <span className="flex items-center gap-2">
                      <Badge variant="secondary">{p.count}×</Badge>
                      <span className="font-semibold tabular-nums">{formatINR(p.amount)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-1">
            <CardTitle>Allowance Records</CardTitle>
            <CardDescription>Newest first.</CardDescription>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ea-filter">Filter by person</Label>
            <NativeSelect id="ea-filter" value={filterWorker} onChange={(e) => setFilterWorker(e.target.value)}>
              <option value="">Everyone</option>
              {data.workers.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </NativeSelect>
          </div>
        </CardHeader>
        <CardContent>
          {entries.length === 0 ? (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No excess allowance entries yet.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Person</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {entries.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="whitespace-nowrap">{a.date}</TableCell>
                      <TableCell className="font-medium">{workerName(a.workerId)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{a.reason}</TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">{formatINR(a.amount)}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete allowance for ${workerName(a.workerId)} on ${a.date}`}
                          onClick={() => {
                            if (window.confirm('Delete this allowance entry?')) deleteAllowance(a.id)
                          }}
                        >
                          <Trash2 className="text-destructive" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={3} className="font-semibold">
                      Total ({entries.length} entries)
                    </TableCell>
                    <TableCell className="text-right font-bold tabular-nums">{formatINR(listTotal)}</TableCell>
                    <TableCell />
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
