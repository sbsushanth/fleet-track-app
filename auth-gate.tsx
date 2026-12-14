'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { Loader2, LockKeyhole, Paintbrush } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { BUSINESS_NAME } from '@/lib/fleet/calc'

interface AuthState {
  configured: boolean
  authenticated: boolean
}

const fetchAuth = async (url: string): Promise<AuthState> => {
  const res = await fetch(url, { cache: 'no-store', credentials: 'include' })
  if (!res.ok) throw new Error('Could not reach the server')
  return res.json()
}

export async function postAuth(body: Record<string, string>) {
  const res = await fetch('/api/auth', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json.error ?? 'Something went wrong')
  return json
}

export function useAuthState() {
  return useSWR('/api/auth', fetchAuth, { revalidateOnFocus: false })
}

export function AuthGate({ children }: { children: (lock: () => void) => React.ReactNode }) {
  const { data, error, mutate, isLoading } = useAuthState()

  if (isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background" aria-busy="true">
        <Loader2 className="size-6 animate-spin text-primary" aria-label="Loading" />
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-background p-6 text-center">
        <p className="text-sm text-muted-foreground">Unable to connect. Check your internet connection.</p>
        <Button variant="outline" onClick={() => mutate()}>
          Retry
        </Button>
      </div>
    )
  }

  if (!data.authenticated) {
    return <PasscodeScreen mode={data.configured ? 'login' : 'setup'} onSuccess={() => mutate()} />
  }

  return <>{children(() => mutate({ ...data, authenticated: false }, { revalidate: true }))}</>
}

function PasscodeScreen({ mode, onSuccess }: { mode: 'login' | 'setup'; onSuccess: () => void }) {
  const [passcode, setPasscode] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const digitsOnly = (v: string) => v.replace(/\D/g, '').slice(0, 8)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!/^\d{4,8}$/.test(passcode)) return setError('Passcode must be 4 to 8 digits.')
    if (mode === 'setup' && passcode !== confirm) return setError('Passcodes do not match.')
    setBusy(true)
    try {
      await postAuth({ action: mode, passcode })
      onSuccess()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
      setPasscode('')
      setConfirm('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-primary p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <Paintbrush className="size-6" aria-hidden="true" />
          </div>
          <CardTitle className="text-balance">{BUSINESS_NAME}</CardTitle>
          <CardDescription>
            {mode === 'setup'
              ? 'Create a passcode. Use it on every device to access the same synced data.'
              : 'Enter your passcode to continue.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="passcode">{mode === 'setup' ? 'New passcode' : 'Passcode'}</Label>
              <Input
                id="passcode"
                type="password"
                inputMode="numeric"
                autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
                autoFocus
                placeholder="4–8 digits"
                className="h-12 text-center text-2xl tracking-[0.5em]"
                value={passcode}
                onChange={(e) => setPasscode(digitsOnly(e.target.value))}
              />
            </div>
            {mode === 'setup' && (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="passcode-confirm">Confirm passcode</Label>
                <Input
                  id="passcode-confirm"
                  type="password"
                  inputMode="numeric"
                  autoComplete="new-password"
                  className="h-12 text-center text-2xl tracking-[0.5em]"
                  value={confirm}
                  onChange={(e) => setConfirm(digitsOnly(e.target.value))}
                />
              </div>
            )}
            {error && (
              <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" size="lg" className="h-11" disabled={busy}>
              {busy ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <LockKeyhole data-icon="inline-start" />}
              {mode === 'setup' ? 'Set passcode' : 'Unlock'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  )
}
