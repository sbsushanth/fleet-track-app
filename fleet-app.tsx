'use client'

import { BarChart3, ClipboardCheck, HandCoins, PackageOpen, Truck, Wallet } from 'lucide-react'
import { PaymentsTab } from './payments-tab'
import { ExcessAllowanceTab } from './excess-allowance-tab'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { FleetProvider, useFleet } from './fleet-store'
import { AppHeader } from './app-header'
import { AttendanceTab } from './attendance-tab'
import { TripForm } from './trip-form'
import { UnloadingForm } from './unloading-form'
import { AnalyticsTab } from './analytics-tab'
import { AuthGate } from './auth-gate'

const TABS = [
  { value: 'attendance', label: 'Attendance', short: 'Attend.', icon: ClipboardCheck },
  { value: 'trips', label: 'Trip Entry', short: 'Trips', icon: Truck },
  { value: 'unloading', label: 'Unloading', short: 'Unload', icon: PackageOpen },
  { value: 'allowance', label: 'Excess Allowance', short: 'Excess', icon: HandCoins },
  { value: 'payments', label: 'Payments', short: 'Pay', icon: Wallet },
  { value: 'reports', label: 'Reports', short: 'Reports', icon: BarChart3 },
]

function FleetTabs() {
  const { hydrated } = useFleet()

  if (!hydrated) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading synced data">
        <div className="h-10 w-full max-w-md animate-pulse rounded-lg bg-muted" />
        <div className="h-96 animate-pulse rounded-xl bg-muted" />
      </div>
    )
  }

  return (
    <Tabs defaultValue="trips" className="gap-4">
      <div className="-mx-4 overflow-x-auto px-4">
        <TabsList className="h-auto! w-max min-w-full lg:min-w-0">
          {TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="flex-1 gap-1.5 px-3 py-1.5 lg:flex-none lg:px-4">
              <t.icon aria-hidden="true" />
              <span className="lg:hidden">{t.short}</span>
              <span className="hidden lg:inline">{t.label}</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      <TabsContent value="attendance">
        <AttendanceTab />
      </TabsContent>
      <TabsContent value="trips">
        <TripForm />
      </TabsContent>
      <TabsContent value="unloading">
        <UnloadingForm />
      </TabsContent>
      <TabsContent value="allowance">
        <ExcessAllowanceTab />
      </TabsContent>
      <TabsContent value="payments">
        <PaymentsTab />
      </TabsContent>
      <TabsContent value="reports">
        <AnalyticsTab />
      </TabsContent>
    </Tabs>
  )
}

export function FleetApp() {
  return (
    <AuthGate>
      {(lock) => (
        <FleetProvider onUnauthorized={lock}>
          <div className="min-h-dvh bg-background">
            <AppHeader onLock={lock} />
            <main className="mx-auto max-w-6xl px-4 py-6">
              <FleetTabs />
            </main>
          </div>
        </FleetProvider>
      )}
    </AuthGate>
  )
}
