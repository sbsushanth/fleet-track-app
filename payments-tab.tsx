'use client'

import { useMemo, useState } from 'react'
import { Plus, Trash2, Wallet } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useFleet } from './fleet-store'
import { NativeSelect } from './native-select'
import { buildBalances, formatINR, todayISO, uid } from '@/lib/fleet/calc'
import type { PaymentMode, Role } from '@/lib/fleet/types'

const MODES: PaymentMode[] = ['Cash', 'UPI', 'Bank']

export function PaymentsTab() {
  const { data, addPayment, deletePayment } = useFleet()
  const [date, setDate] = useState(todayISO())
  const [workerId, setWorkerId] = useState('')
  const [amount, setAmount] = useState('')
  const [mode, setMode] = useState<PaymentMode>('Cash')
  const [note, setNote] = useState('')
  const [roleFilter, setRoleFilter] = useState<Role | ''>('labourer')
  const [historyWorker, setHistoryWorker] = useState('')

  const balances = useMemo(() => buildBalances(data), [data])
  const balanceOf = (id: string) => balances.find((b) => b.workerId === id)
  const workerName = (id: string) => data.workers.find((w) => w.id === id)?.name ?? 'Removed worker'

  const visible = balances.filter((b) => !roleFilter || b.role === roleFilter)
  const totals = visible.reduce(
    (t, b) => ({ earned: t.earned + b.earned, paid: t.paid + b.paid, arrears: t.arrears + Math.max(0, b.arrears) }),
    { earned: 0, paid: 0, arrears: 0 },
  )
  const pendingCount = visible.filter((b) => b.arrears > 0).length

  const selected = workerId ? balanceOf(workerId) : undefined
  const amountNum = Number(amount)
  const canSave = Boolean(workerId && date && amountNum > 0)

  const startPayment = (id: string) => {
    const b = balanceOf(id)
    setWorkerId(id)
    setAmount(b && b.arrears > 0 ? String(b.arrears) : '')
    document.getElementById('pay-amount')?.focus()
  }

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSave) return
    addPayment({ id: uid(), date, workerId, amount: amountNum, mode, note: note.trim(), createdAt: Date.now() })
    setAmount('')
    setNote('')
  }

  const history = useMemo(
    () =>
      data.payments
        .filter((p) => !historyWorker || p.workerId === historyWorker)
        .sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date))),
    [data.payments, historyWorker],
  )
  const historyTotal = history.reduce((s, p) => s + (Number(p.amount) || 0), 0)

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <SummaryCard label="Total earned" value={formatINR(totals.earned)} />
        <SummaryCard label="Total paid" value={formatINR(totals.paid)} />
        <SummaryCard
          label={`Arrears (${pendingCount} ${pendingCount === 1 ? 'person' : 'people'})`}
          value={formatINR(totals.arrears)}
          alert={totals.arrears > 0}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Record Payment</CardTitle>
            <CardDescription>Mark money paid to a person. It is deducted from their arrears.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={save} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pay-worker">Person</Label>
                <NativeSelect id="pay-worker" value={workerId} onChange={(e) => startPayment(e.target.value)} required>
                  <option value="">Select a person…</option>
                  <optgroup label="Labourers">
                    {data.workers
                      .filter((w) => w.role === 'labourer')
                      .map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                  </optgroup>
                  <optgroup label="Drivers">
                    {data.workers
                      .filter((w) => w.role === 'driver')
                      .map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                  </optgroup>
                </NativeSelect>
                {selected && (
                  <p className="text-sm text-muted-foreground">
                    {selected.arrears > 0 ? (
                      <>
                        Pending: <span className="font-semibold text-destructive">{formatINR(selected.arrears)}</span>
                      </>
                    ) : selected.arrears < 0 ? (
                      <>Advance paid: {formatINR(-selected.arrears)}</>
                    ) : (
                      <>Fully paid</>
                    )}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="pay-date">Paid on</Label>
                  <Input id="pay-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="pay-amount">Amount (₹)</Label>
                  <Input
                    id="pay-amount"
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
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="pay-mode">Mode</Label>
                  <NativeSelect id="pay-mode" value={mode} onChange={(e) => setMode(e.target.value as PaymentMode)}>
                    {MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="pay-note">Note</Label>
                  <Input id="pay-note" placeholder="Optional" value={note} onChange={(e) => setNote(e.target.value)} />
                </div>
              </div>
              <Button type="submit" size="lg" disabled={!canSave}>
                <Plus data-icon="inline-start" />
                Record payment
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-1">
              <CardTitle>Balances &amp; Arrears</CardTitle>
              <CardDescription>Earned (base + trips + excess) minus paid.</CardDescription>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pay-role">Show</Label>
              <NativeSelect id="pay-role" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as Role | '')}>
                <option value="labourer">Labourers</option>
                <option value="driver">Drivers</option>
                <option value="">Everyone</option>
              </NativeSelect>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Person</TableHead>
                    <TableHead className="text-right">Earned</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Arrears</TableHead>
                    <TableHead>
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((b) => (
                    <TableRow key={b.workerId} className={b.arrears > 0 ? 'bg-destructive/5' : undefined}>
                      <TableCell>
                        <div className="font-medium">{b.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {b.lastPaidOn ? `Last paid ${b.lastPaidOn}` : 'Never paid'}
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatINR(b.earned)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatINR(b.paid)}</TableCell>
                      <TableCell className="text-right">
                        {b.arrears > 0 ? (
                          <Badge variant="destructive" className="tabular-nums">
                            {formatINR(b.arrears)}
                          </Badge>
                        ) : b.arrears < 0 ? (
                          <Badge variant="secondary" className="tabular-nums">
                            Adv {formatINR(-b.arrears)}
                          </Badge>
                        ) : (
                          <Badge variant="outline">Paid</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={b.arrears <= 0}
                          onClick={() => startPayment(b.workerId)}
                          aria-label={`Pay ${b.name}`}
                        >
                          <Wallet data-icon="inline-start" />
                          Pay
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell className="font-semibold">Total</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{formatINR(totals.earned)}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{formatINR(totals.paid)}</TableCell>
                    <TableCell className="text-right font-bold tabular-nums text-destructive">
                      {formatINR(totals.arrears)}
                    </TableCell>
                    <TableCell />
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-1">
            <CardTitle>Payment History</CardTitle>
            <CardDescription>Newest first.</CardDescription>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pay-history">Filter by person</Label>
            <NativeSelect id="pay-history" value={historyWorker} onChange={(e) => setHistoryWorker(e.target.value)}>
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
          {history.length === 0 ? (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No payments recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Person</TableHead>
                    <TableHead>Mode</TableHead>
                    <TableHead>Note</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {history.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="whitespace-nowrap">{p.date}</TableCell>
                      <TableCell className="font-medium">{workerName(p.workerId)}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{p.mode}</Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{p.note || '—'}</TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">{formatINR(p.amount)}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete payment to ${workerName(p.workerId)} on ${p.date}`}
                          onClick={() => {
                            if (window.confirm('Delete this payment entry?')) deletePayment(p.id)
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
                    <TableCell colSpan={4} className="font-semibold">
                      Total ({history.length} payments)
                    </TableCell>
                    <TableCell className="text-right font-bold tabular-nums">{formatINR(historyTotal)}</TableCell>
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

function SummaryCard({ label, value, alert }: { label: string; value: string; alert?: boolean }) {
  return (
    <Card className="py-4">
      <CardContent className="flex flex-col gap-1 px-4">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span className={`text-2xl font-bold tabular-nums ${alert ? 'text-destructive' : ''}`}>{value}</span>
      </CardContent>
    </Card>
  )
}
