import { Calculator } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formatINR, formatTonnes, type TripBreakdown } from '@/lib/fleet/calc'
import type { Worker } from '@/lib/fleet/types'

interface PayoutPreviewProps {
  breakdown: TripBreakdown
  driver?: Worker
  driverBase: number
  allowance: number
  includeDriver: boolean
  labourers: { worker: Worker; base: number }[]
  capacity: number
}

export function PayoutPreview({
  breakdown,
  driver,
  driverBase,
  allowance,
  includeDriver,
  labourers,
  capacity,
}: PayoutPreviewProps) {
  const overCapacity = capacity > 0 && breakdown.totalTonnes > capacity
  const driverShare = includeDriver && driver ? breakdown.share : 0

  return (
    <Card className="border-accent/60 bg-card lg:sticky lg:top-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calculator className="size-4 text-primary" aria-hidden="true" />
          Live Payout Breakdown
        </CardTitle>
        <CardDescription>Updates as you type. Base pay applies once per day via attendance.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm" aria-live="polite">
        <div className="flex flex-col gap-1.5">
          <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Destinations</h4>
          {breakdown.stops.length === 0 ? (
            <p className="text-muted-foreground">No unloading rows.</p>
          ) : (
            <ul className="flex flex-col gap-1">
              {breakdown.stops.map((s, i) => (
                <li key={s.id} className="flex justify-between gap-2">
                  <span className="truncate">
                    {s.site || `Site ${i + 1}`}
                    <span className="text-muted-foreground">
                      {' '}
                      · {formatTonnes(s.tonnes)} × {formatINR(s.rate)}
                    </span>
                  </span>
                  <span className="tabular-nums">{formatINR(s.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <dl className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-3">
          <dt className="text-muted-foreground">Total tonnes</dt>
          <dd className={`text-right font-medium tabular-nums ${overCapacity ? 'text-destructive' : ''}`}>
            {formatTonnes(breakdown.totalTonnes)}
          </dd>
          <dt className="text-muted-foreground">Unloading pool</dt>
          <dd className="text-right font-medium tabular-nums">{formatINR(breakdown.pool)}</dd>
          <dt className="text-muted-foreground">Crew count</dt>
          <dd className="text-right font-medium tabular-nums">
            {breakdown.crewCount}
            <span className="text-xs text-muted-foreground">
              {' '}
              ({includeDriver && driver ? '1 driver + ' : ''}
              {labourers.length} lab.)
            </span>
          </dd>
          <dt className="text-muted-foreground">Share / member</dt>
          <dd className="text-right font-semibold tabular-nums">{formatINR(breakdown.share)}</dd>
        </dl>
        {overCapacity && (
          <p className="text-xs text-destructive">
            Unloaded tonnage exceeds truck capacity of {formatTonnes(capacity)}.
          </p>
        )}

        <div className="flex flex-col gap-2">
          <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Driver</h4>
          {driver ? (
            <div className="rounded-lg border p-3">
              <div className="flex justify-between font-medium">
                <span>{driver.name}</span>
                <span className="tabular-nums text-primary">{formatINR(driverBase + allowance + driverShare)}</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                Base {formatINR(driverBase)} + Trip {formatINR(allowance)}
                {includeDriver ? ` + Unload ${formatINR(driverShare)}` : ''}
              </p>
            </div>
          ) : (
            <p className="text-muted-foreground">Select a driver.</p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Labourers</h4>
          {labourers.length === 0 ? (
            <p className="text-muted-foreground">No labourers assigned.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {labourers.map(({ worker, base }) => (
                <li key={worker.id} className="rounded-lg border p-3">
                  <div className="flex justify-between font-medium">
                    <span>{worker.name}</span>
                    <span className="tabular-nums text-primary">{formatINR(base + breakdown.share)}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                    Base {formatINR(base)} + Unload {formatINR(breakdown.share)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
