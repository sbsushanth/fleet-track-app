'use client'

import { useRef, useState } from 'react'
import { Download, KeyRound, Loader2, RotateCcw, ShieldCheck, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useFleet } from './fleet-store'
import { postAuth } from './auth-gate'
import { todayISO } from '@/lib/fleet/calc'

export function DataSecuritySection({ onDone }: { onDone: () => void }) {
  const { restoreBackup, resetAll, lastSyncedAt } = useFleet()
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [busy, setBusy] = useState<'backup' | 'restore' | 'reset' | 'passcode' | null>(null)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')

  const downloadBackup = async () => {
    setBusy('backup')
    setMsg(null)
    try {
      const res = await fetch('/api/backup', { credentials: 'include', cache: 'no-store' })
      if (!res.ok) throw new Error('Backup failed')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `snhp-fleet-backup-${todayISO()}.json`
      a.click()
      URL.revokeObjectURL(url)
      setMsg({ kind: 'ok', text: 'Backup downloaded. Keep the file somewhere safe.' })
    } catch (err) {
      setMsg({ kind: 'error', text: err instanceof Error ? err.message : 'Backup failed' })
    } finally {
      setBusy(null)
    }
  }

  const handleRestoreFile = async (file: File) => {
    setMsg(null)
    let parsed: unknown
    try {
      parsed = JSON.parse(await file.text())
    } catch {
      setMsg({ kind: 'error', text: 'That file is not a valid backup.' })
      return
    }
    if (!window.confirm('Restore this backup? All current data on every device will be replaced.')) return
    setBusy('restore')
    try {
      const counts = await restoreBackup(parsed)
      setMsg({
        kind: 'ok',
        text: `Restored ${counts.trips} trips, ${counts.unloadings} unloadings and ${counts.workers} workers.`,
      })
    } catch (err) {
      setMsg({ kind: 'error', text: err instanceof Error ? err.message : 'Restore failed' })
    } finally {
      setBusy(null)
    }
  }

  const changePasscode = async (e: React.FormEvent) => {
    e.preventDefault()
    setMsg(null)
    if (!/^\d{4,8}$/.test(next)) return setMsg({ kind: 'error', text: 'New passcode must be 4 to 8 digits.' })
    setBusy('passcode')
    try {
      await postAuth({ action: 'change', passcode: current, newPasscode: next })
      setCurrent('')
      setNext('')
      setMsg({ kind: 'ok', text: 'Passcode changed. Other devices will need the new passcode.' })
    } catch (err) {
      setMsg({ kind: 'error', text: err instanceof Error ? err.message : 'Could not change passcode' })
    } finally {
      setBusy(null)
    }
  }

  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 8)

  return (
    <section className="flex flex-col gap-4 border-t pt-4">
      <div className="flex flex-col gap-1">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
          Sync, Backup & Security
        </h3>
        <p className="text-xs text-muted-foreground">
          Data is stored in the cloud and shared with every device that unlocks with your passcode.
          {lastSyncedAt && ` Last synced ${new Date(lastSyncedAt).toLocaleTimeString()}.`}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={downloadBackup} disabled={busy !== null}>
          {busy === 'backup' ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Download data-icon="inline-start" />}
          Download backup
        </Button>
        <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={busy !== null}>
          {busy === 'restore' ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Upload data-icon="inline-start" />}
          Restore from backup
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          aria-label="Choose backup file"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void handleRestoreFile(file)
          }}
        />
      </div>

      <form onSubmit={changePasscode} className="grid grid-cols-1 gap-3 rounded-lg border bg-muted/40 p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="cur-pass">Current passcode</Label>
          <Input
            id="cur-pass"
            type="password"
            inputMode="numeric"
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(digits(e.target.value))}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="new-pass">New passcode</Label>
          <Input
            id="new-pass"
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            placeholder="4–8 digits"
            value={next}
            onChange={(e) => setNext(digits(e.target.value))}
          />
        </div>
        <Button type="submit" variant="outline" disabled={busy !== null || !current || !next}>
          <KeyRound data-icon="inline-start" />
          Change
        </Button>
      </form>

      {msg && (
        <p
          role={msg.kind === 'error' ? 'alert' : 'status'}
          className={
            msg.kind === 'error'
              ? 'rounded-lg bg-destructive/10 p-3 text-sm text-destructive'
              : 'rounded-lg bg-primary/10 p-3 text-sm text-primary'
          }
        >
          {msg.text}
        </p>
      )}

      <Button
        variant="destructive"
        size="sm"
        className="self-start"
        disabled={busy !== null}
        onClick={async () => {
          if (!window.confirm('Clear all trips, unloadings, attendance and settings on every device? Download a backup first.'))
            return
          setBusy('reset')
          try {
            await resetAll()
            onDone()
          } catch (err) {
            setMsg({ kind: 'error', text: err instanceof Error ? err.message : 'Reset failed' })
          } finally {
            setBusy(null)
          }
        }}
      >
        <RotateCcw data-icon="inline-start" />
        Reset all data
      </Button>
    </section>
  )
}
