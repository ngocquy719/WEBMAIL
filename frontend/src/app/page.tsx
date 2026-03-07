'use client'

import { useState } from 'react'
import { Sidebar } from '@/components/Sidebar'
import AccountsTable from '@/components/AccountsTable'
import { Dashboard } from '@/components/Dashboard'
import { SettingsPage } from '@/components/SettingsPage'

type View = 'accounts' | 'dashboard' | 'settings'

export default function Home() {
  const [currentView, setCurrentView] = useState<View>('accounts')
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar
        currentView={currentView}
        onViewChange={setCurrentView}
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen(!sidebarOpen)}
      />

      <main className="flex-1 overflow-auto">
        {currentView === 'accounts' && <AccountsTable />}
        {currentView === 'dashboard' && <Dashboard />}
        {currentView === 'settings' && <SettingsPage />}
      </main>
    </div>
  )
}
