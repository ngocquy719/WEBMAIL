'use client'

import { LayoutDashboard, Database, Settings, Menu, X } from 'lucide-react'

type View = 'accounts' | 'dashboard' | 'settings'

interface SidebarProps {
  currentView: string
  onViewChange: (view: View) => void
  isOpen: boolean
  onToggle: () => void
}

export function Sidebar({ currentView, onViewChange, isOpen, onToggle }: SidebarProps) {
  const handleNav = (view: View) => {
    onViewChange(view)
    // Auto-close on mobile
    if (window.innerWidth < 768) onToggle()
  }

  return (
    <>
      {/* Mobile hamburger */}
      <button
        onClick={onToggle}
        className="md:hidden fixed top-3 left-3 z-50 p-2 bg-white border border-gray-200 rounded-lg shadow-sm"
        aria-label="Toggle menu"
      >
        {isOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Mobile overlay */}
      {isOpen && (
        <div className="md:hidden fixed inset-0 bg-black bg-opacity-50 z-30" onClick={onToggle} />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed md:static inset-y-0 left-0 z-40
        w-64 bg-white border-r border-gray-200 flex flex-col
        transform transition-transform duration-200 ease-in-out
        ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        <div className="p-6 border-b border-gray-200">
          <h1 className="text-2xl font-bold text-primary-600">Webmail</h1>
          <p className="text-sm text-gray-500 mt-1">Account Management</p>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          <button
            onClick={() => handleNav('accounts')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
              currentView === 'accounts'
                ? 'bg-primary-50 text-primary-700 font-medium'
                : 'text-gray-700 hover:bg-gray-50'
            }`}
          >
            <Database size={20} />
            <span>Accounts</span>
          </button>

          <button
            onClick={() => handleNav('dashboard')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
              currentView === 'dashboard'
                ? 'bg-primary-50 text-primary-700 font-medium'
                : 'text-gray-700 hover:bg-gray-50'
            }`}
          >
            <LayoutDashboard size={20} />
            <span>Dashboard</span>
          </button>

          <button
            onClick={() => handleNav('settings')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
              currentView === 'settings'
                ? 'bg-primary-50 text-primary-700 font-medium'
                : 'text-gray-700 hover:bg-gray-50'
            }`}
          >
            <Settings size={20} />
            <span>Settings</span>
          </button>
        </nav>

        <div className="p-4 border-t border-gray-200">
          <div className="text-xs text-gray-500">
            <p className="font-medium">Version 1.0.0</p>
            <p className="mt-1">Built with Next.js & NestJS</p>
          </div>
        </div>
      </aside>
    </>
  )
}
