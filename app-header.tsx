'use client'

import { Cloud, CloudOff, IndianRupee, Loader2, Lock, Paintbrush, RefreshCw, Truck, Weight } from 'lucide-react'
import { useMemo } from 'react'
import { Button } from '@/components/ui/button'
import { useFleet } from './fleet-store'
import { SettingsDialog } from './settings-dialog'
import { postAuth } from './auth-gate'
import { BUSINESS_NAME, buildPayroll, computeTrip, formatINR, formatTonnes, todayISO } from '@/lib/fleet/calc'

function SyncBadge() {
  const { syncStatus, pendingCount, syncNow } = useFleet()
  const config = {
    synced: { icon: Cloud, label: 'Synced', spin: false },
    syncing: { icon: Loader2, label: pendingCount > 0 ? `Saving ${pendingCount}` : 'Syncing', spin: true },
    offline: { icon: CloudOff, label: pendingCount > 0 ? `Offline · ${pendingCount} pending` : 'Offline', spin: false },
    error: { icon: RefreshCw, label: 'Retry sync', spin: false },
  }[syncStatus]

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => void syncNow()}
      className="text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
      aria-label={`Sync status: ${config.label}. Sync now`}
    >
      <config.icon className={config.spin ? 'animate-spin' : undefined} data-icon="inline-start" aria-hidden="true" />
      <span className="hidden sm:inline">{config.label}</span>
    </Button>
  )
}

export function AppHeader({ onLock }: { onLock: () => void }) {
  const { data } = useFleet()

  const stats = useMemo(() => {
    const today = todayISO()
    const trips = data.trips.filter((t) => t.tripDate === today).length
    const tonnes = data.unloadings
      .filter((u) => u.unloadDate === today)
      .reduce((sum, u) => sum + computeTrip(u).totalTonnes, 0)
    const payroll = buildPayroll(data)
      .filter((r) => r.date === today)
      .reduce((sum, r) => sum + r.total, 0)
    return { trips, tonnes, payroll }
  }, [data])

  const metrics = [
    { label: 'Trips Today', value: String(stats.trips), icon: Truck },
    { label: 'Tonnes Unloaded', value: formatTonnes(stats.tonnes), icon: Weight },
    { label: 'Daily Payroll', value: formatINR(stats.payroll), icon: IndianRupee },
  ]

  const lock = async () => {
    await postAuth({ action: 'logout' }).catch(() => {})
    onLock()
  }

  return (
    <header className="bg-primary text-primary-foreground">
      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-5 md:py-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <Paintbrush className="size-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-balance text-lg font-bold leading-tight md:text-2xl">{BUSINESS_NAME}</h1>
              <p className="text-sm text-primary-foreground/70">Fleet, Trips & Payroll Manager</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <SyncBadge />
            <SettingsDialog />
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={lock}
              aria-label="Lock app"
              className="text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
            >
              <Lock />
            </Button>
          </div>
        </div>

        <dl className="grid grid-cols-3 gap-2 md:gap-4">
          {metrics.map((m) => (
            <div key={m.label} className="flex flex-col gap-1 rounded-lg bg-primary-foreground/10 p-3 md:p-4">
              <dt className="flex items-center gap-1.5 text-xs text-primary-foreground/75 md:text-sm">
                <m.icon className="size-3.5 text-accent md:size-4" aria-hidden="true" />
                {m.label}
              </dt>
              <dd className="text-base font-bold tabular-nums md:text-2xl">{m.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </header>
  )
}
