'use client'

import React, { useState, useCallback, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Download,
  Plus,
  RefreshCw,
  AlertCircle,
  Loader,
  X,
  Upload,
  Trash2,
  AlertTriangle,
  Edit3,
  Copy,
  ClipboardCheck,
} from 'lucide-react'
import { accountsApi, sellersApi, icloudTypesApi, statsApi, FilterParams, Account } from '@/lib/api'
import toast from 'react-hot-toast'
import { ExportModal } from './ExportModal'
import { AddAccountModal } from './AddAccountModal'
import { EditAccountModal } from './EditAccountModal'
import { UpdateModal } from './UpdateModal'

const PAGE_SIZE_OPTIONS = [50, 100, 200, 500, 1000, 5000, 10000]

const CHECK_LIVE_COLORS: Record<string, { bg: string; text: string; label: string }> = {
  LIVE: { bg: 'bg-emerald-100', text: 'text-emerald-700', label: 'LIVE' },
  DIE: { bg: 'bg-red-100', text: 'text-red-700', label: 'DIE' },
  UNLOCK: { bg: 'bg-amber-100', text: 'text-amber-700', label: 'UNLOCK' },
}

const SOLD_STATUS_COLORS: Record<string, { bg: string; text: string; label: string }> = {
  AVAILABLE: { bg: 'bg-sky-100', text: 'text-sky-700', label: 'Avail' },
  SOLD: { bg: 'bg-violet-100', text: 'text-violet-700', label: 'Sold' },
  REMOVE: { bg: 'bg-gray-200', text: 'text-gray-500', label: 'Rmvd' },
  CHECK: { bg: 'bg-orange-100', text: 'text-orange-700', label: 'Check' },
}

function getRowTint(account: Account): string {
  if (account.checkLive === 'DIE') return 'bg-red-50/60'
  if (account.soldStatus === 'SOLD') return 'bg-violet-50/40'
  if (account.soldStatus === 'REMOVE') return 'bg-gray-50'
  if (account.soldStatus === 'CHECK') return 'bg-orange-50/40'
  return ''
}

function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function getEmailStyle(checkLive: string): string {
  if (checkLive === 'LIVE') return 'text-emerald-700 font-semibold'
  if (checkLive === 'DIE') return 'text-gray-400 line-through'
  return 'text-gray-900 font-medium'
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.left = '-9999px'
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    document.body.removeChild(ta)
  }
}

export default function AccountsTable() {
  const queryClient = useQueryClient()

  // State
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(50)
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [filterType, setFilterType] = useState<string>('')
  const [filterSeller, setFilterSeller] = useState<string>('')
  const [filterCheckLive, setFilterCheckLive] = useState<string>('')
  const [filterSoldStatus, setFilterSoldStatus] = useState<string>('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [fabOpen, setFabOpen] = useState(false)
  const [isCopyingAll, setIsCopyingAll] = useState(false)

  // Modal States
  const [showExportModal, setShowExportModal] = useState(false)
  const [showAddModal, setShowAddModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showUpdateModal, setShowUpdateModal] = useState(false)
  const [editingAccount, setEditingAccount] = useState<Account | null>(null)

  // Debounce search
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery)
      setCurrentPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchQuery])

  // Build filter params
  const filterParams: FilterParams = useMemo(
    () => ({
      search: debouncedSearch,
      icloudType: filterType || undefined,
      seller: filterSeller || undefined,
      checkLive: (filterCheckLive as any) || undefined,
      soldStatus: (filterSoldStatus as any) || undefined,
      page: currentPage,
      limit: pageSize,
    }),
    [debouncedSearch, filterType, filterSeller, filterCheckLive, filterSoldStatus, currentPage, pageSize]
  )

  // Queries
  const {
    data: accountsResponse,
    isLoading: accountsLoading,
    error: accountsError,
    refetch: refetchAccounts,
  } = useQuery({
    queryKey: ['accounts', filterParams],
    queryFn: async () => {
      const response = await accountsApi.getAll(filterParams)
      return response.data
    },
    staleTime: 30000,
    gcTime: 60000,
  })

  const { data: sellersData = [] } = useQuery({
    queryKey: ['sellers'],
    queryFn: async () => { const r = await sellersApi.getAll(); return r.data },
    staleTime: 60000,
    gcTime: 120000,
  })

  const { data: icloudTypesData = [] } = useQuery({
    queryKey: ['icloudTypes'],
    queryFn: async () => { const r = await icloudTypesApi.getAll(); return r.data },
    staleTime: 60000,
    gcTime: 120000,
  })

  const { data: statsData } = useQuery({
    queryKey: ['stats'],
    queryFn: async () => { const r = await statsApi.getDashboard(); return r.data },
    staleTime: 30000,
    gcTime: 60000,
  })

  // Extracted data
  const accounts = accountsResponse?.data || []
  const totalCount = accountsResponse?.pagination?.total || 0
  const totalPages = accountsResponse?.pagination?.totalPages || Math.ceil(totalCount / pageSize)

  // Selection handlers
  const handleSelectAll = useCallback(() => {
    if (selectedIds.length === accounts.length) {
      setSelectedIds([])
    } else {
      setSelectedIds(accounts.map((acc: Account) => acc.id))
    }
  }, [accounts, selectedIds])

  const handleSelectOne = useCallback((id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }, [])

  const handleClearSelection = useCallback(() => { setSelectedIds([]) }, [])

  const handleResetFilters = useCallback(() => {
    setSearchQuery('')
    setFilterType('')
    setFilterSeller('')
    setFilterCheckLive('')
    setFilterSoldStatus('')
    setCurrentPage(1)
  }, [])

  const handleQuickFilter = useCallback((checkLive: string, soldStatus: string) => {
    setFilterCheckLive(checkLive)
    setFilterSoldStatus(soldStatus)
    setCurrentPage(1)
  }, [])

  const handleEdit = useCallback((account: Account) => {
    setEditingAccount(account)
    setShowEditModal(true)
  }, [])

  // Bulk delete
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [isBulkDeleting, setIsBulkDeleting] = useState(false)

  const handleBulkDelete = useCallback(async () => {
    if (!deleteConfirm) { setDeleteConfirm(true); return }
    setIsBulkDeleting(true)
    try {
      const result = await accountsApi.bulkDelete(selectedIds)
      toast.success(`Deleted ${result.data.deleted} accounts`)
      setSelectedIds([])
      setDeleteConfirm(false)
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
      queryClient.invalidateQueries({ queryKey: ['stats'] })
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Delete failed')
    } finally {
      setIsBulkDeleting(false)
    }
  }, [selectedIds, deleteConfirm, queryClient])

  // Bulk status change
  const handleBulkStatusChange = useCallback(async (field: 'checkLive' | 'soldStatus', value: string) => {
    try {
      const params: any = { mode: 'custom', customUpdate: { ids: selectedIds, [field]: value } }
      const result = await accountsApi.batchUpdate(params)
      toast.success(`Updated ${result.data.updated} accounts`)
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
      queryClient.invalidateQueries({ queryKey: ['stats'] })
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Update failed')
    }
  }, [selectedIds, queryClient])

  // Copy selected accounts to clipboard
  const handleCopySelected = useCallback(async (format: 'check' | 'email' | 'full') => {
    const selected = accounts.filter((acc: Account) => selectedIds.includes(acc.id))
    if (selected.length === 0) { toast.error('No accounts selected'); return }

    let text = ''
    let label = ''
    if (format === 'check') {
      text = selected.map((acc: Account) => `${acc.icloud}:${acc.password}`).join('\n')
      label = 'email:pass'
    } else if (format === 'email') {
      text = selected.map((acc: Account) => acc.icloud).join('\n')
      label = 'emails'
    } else {
      text = selected.map((acc: Account) =>
        [acc.icloud, acc.password, acc.q1, acc.q2, acc.q3, acc.dob].filter(Boolean).join('----')
      ).join('\n')
      label = 'full info'
    }

    await copyText(text)
    toast.success(`Copied ${selected.length} (${label})`)
  }, [accounts, selectedIds])

  // Copy ALL matching accounts (for check tools - batch workflow)
  const handleCopyAllMatching = useCallback(async () => {
    if (totalCount === 0) { toast.error('No accounts to copy'); return }
    if (totalCount > 5000) {
      toast.error(`Too many (${totalCount.toLocaleString()}). Filter to narrow down, or select manually.`)
      return
    }
    setIsCopyingAll(true)
    try {
      const response = await accountsApi.getAll({ ...filterParams, page: 1, limit: 10000 })
      const all = response.data?.data || []
      if (all.length === 0) { toast.error('No accounts'); return }
      const text = all.map((acc: any) => `${acc.icloud}:${acc.password}`).join('\n')
      await copyText(text)
      toast.success(`Copied ${all.length} accounts (email:pass)`)
    } catch {
      toast.error('Copy failed')
    } finally {
      setIsCopyingAll(false)
    }
  }, [filterParams, totalCount])

  const handleModalSuccess = useCallback(() => {
    refetchAccounts()
    queryClient.invalidateQueries({ queryKey: ['stats'] })
  }, [refetchAccounts, queryClient])

  // Active quick filter for chip highlighting
  const activeQuickFilter = useMemo(() => {
    if (!filterCheckLive && !filterSoldStatus) return 'all'
    if (filterCheckLive === 'LIVE' && filterSoldStatus === 'AVAILABLE') return 'ready'
    if (filterCheckLive === 'DIE' && !filterSoldStatus) return 'die'
    if (!filterCheckLive && filterSoldStatus === 'SOLD') return 'sold'
    if (filterCheckLive === 'UNLOCK' && !filterSoldStatus) return 'unlock'
    if (!filterCheckLive && filterSoldStatus === 'CHECK') return 'check'
    return 'custom'
  }, [filterCheckLive, filterSoldStatus])

  // Loading state
  if (accountsLoading && accounts.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <Loader className="w-8 h-8 animate-spin mx-auto mb-2 text-blue-500" />
          <p className="text-gray-600">Loading accounts...</p>
        </div>
      </div>
    )
  }

  // Error state
  if (accountsError) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
        <div>
          <h3 className="font-semibold text-red-900">Error Loading Accounts</h3>
          <p className="text-red-800 text-sm mt-1">
            {(accountsError as any)?.message || 'Failed to load accounts.'}
          </p>
          <button onClick={() => refetchAccounts()} className="btn btn-primary btn-sm mt-3">
            <RefreshCw className="w-4 h-4 mr-1" /> Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 space-y-3">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex-1 pl-10 md:pl-0">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Accounts</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            {totalCount.toLocaleString()} accounts
            {selectedIds.length > 0 && <span className="text-primary-600 font-semibold"> &middot; {selectedIds.length} selected</span>}
          </p>
        </div>
        <div className="flex gap-1.5 flex-wrap">
          <button onClick={() => refetchAccounts()} className="p-1.5 border border-gray-200 rounded-lg hover:bg-gray-50 transition" title="Refresh">
            <RefreshCw className="w-4 h-4 text-gray-500" />
          </button>
          <button onClick={handleCopyAllMatching} disabled={isCopyingAll || totalCount === 0}
            className="p-1.5 sm:px-2.5 sm:py-1.5 border border-emerald-200 rounded-lg hover:bg-emerald-50 transition flex items-center gap-1 text-xs font-medium text-emerald-700"
            title={`Copy all ${totalCount} matching as email:password`}>
            <Copy className="w-4 h-4" />
            <span className="hidden sm:inline">{isCopyingAll ? '...' : `Copy ${totalCount > 0 ? totalCount.toLocaleString() : ''}`}</span>
          </button>
          <button onClick={() => setShowUpdateModal(true)}
            className="p-1.5 sm:px-2.5 sm:py-1.5 border border-gray-200 rounded-lg hover:bg-gray-50 transition flex items-center gap-1 text-xs font-medium text-gray-600" title="Paste check results / batch update">
            <Upload className="w-4 h-4" />
            <span className="hidden sm:inline">Update</span>
          </button>
          <button onClick={() => setShowExportModal(true)}
            className="p-1.5 sm:px-2.5 sm:py-1.5 border border-gray-200 rounded-lg hover:bg-gray-50 transition flex items-center gap-1 text-xs font-medium text-gray-600" title="Export & sell">
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Export</span>
          </button>
          <button onClick={() => setShowAddModal(true)}
            className="px-2.5 py-1.5 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition flex items-center gap-1 text-xs font-medium">
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Add</span>
          </button>
        </div>
      </div>

      {/* Inventory Stats Bar */}
      {statsData && (
        <div className="flex items-center gap-2 sm:gap-4 px-3 py-2 bg-gradient-to-r from-gray-50 to-slate-50 rounded-lg text-xs overflow-x-auto border border-gray-100">
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="font-bold text-gray-700">{statsData.totalAccounts?.toLocaleString()}</span>
            <span className="text-gray-400">total</span>
          </div>
          <span className="text-gray-200">|</span>
          <div className="flex items-center gap-1 whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0"></span>
            <span className="font-bold text-emerald-700">{statsData.checkLiveStats?.LIVE?.toLocaleString() || 0}</span>
            <span className="text-gray-400">live</span>
          </div>
          <div className="flex items-center gap-1 whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-sky-500 flex-shrink-0"></span>
            <span className="font-bold text-sky-700">{statsData.soldStatusStats?.AVAILABLE?.toLocaleString() || 0}</span>
            <span className="text-gray-400">avail</span>
          </div>
          <div className="flex items-center gap-1 whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-red-500 flex-shrink-0"></span>
            <span className="font-bold text-red-600">{statsData.checkLiveStats?.DIE?.toLocaleString() || 0}</span>
            <span className="text-gray-400">die</span>
          </div>
          <div className="flex items-center gap-1 whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-violet-500 flex-shrink-0"></span>
            <span className="font-bold text-violet-600">{statsData.soldStatusStats?.SOLD?.toLocaleString() || 0}</span>
            <span className="text-gray-400">sold</span>
          </div>
          {(statsData.soldStatusStats?.CHECK || 0) > 0 && (
            <div className="flex items-center gap-1 whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-orange-500 flex-shrink-0"></span>
              <span className="font-bold text-orange-600">{statsData.soldStatusStats.CHECK.toLocaleString()}</span>
              <span className="text-gray-400">check</span>
            </div>
          )}
        </div>
      )}

      {/* Quick Filter Chips */}
      <div className="flex gap-1.5 overflow-x-auto pb-0.5 -mx-1 px-1">
        <button onClick={() => handleQuickFilter('', '')}
          className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition ${
            activeQuickFilter === 'all' ? 'bg-gray-800 text-white shadow-sm' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
          }`}>All</button>
        <button onClick={() => handleQuickFilter('LIVE', 'AVAILABLE')}
          className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition ${
            activeQuickFilter === 'ready' ? 'bg-emerald-600 text-white shadow-sm' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
          }`}>Ready to Sell</button>
        <button onClick={() => handleQuickFilter('DIE', '')}
          className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition ${
            activeQuickFilter === 'die' ? 'bg-red-600 text-white shadow-sm' : 'bg-red-50 text-red-600 hover:bg-red-100'
          }`}>DIE</button>
        <button onClick={() => handleQuickFilter('', 'SOLD')}
          className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition ${
            activeQuickFilter === 'sold' ? 'bg-violet-600 text-white shadow-sm' : 'bg-violet-50 text-violet-600 hover:bg-violet-100'
          }`}>Sold</button>
        <button onClick={() => handleQuickFilter('UNLOCK', '')}
          className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition ${
            activeQuickFilter === 'unlock' ? 'bg-amber-600 text-white shadow-sm' : 'bg-amber-50 text-amber-600 hover:bg-amber-100'
          }`}>Unlock</button>
        <button onClick={() => handleQuickFilter('', 'CHECK')}
          className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition ${
            activeQuickFilter === 'check' ? 'bg-orange-600 text-white shadow-sm' : 'bg-orange-50 text-orange-600 hover:bg-orange-100'
          }`}>Check</button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
        <input
          type="text"
          placeholder="Search email, password, customer..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-9 pr-3 py-1.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-xs sm:text-sm"
        />
      </div>

      {/* Detail Filters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2">
        <select value={filterType} onChange={(e) => { setFilterType(e.target.value); setCurrentPage(1) }}
          className="px-2 py-1.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-xs">
          <option value="">All Types</option>
          {(Array.isArray(icloudTypesData) ? icloudTypesData : []).map((type: any) => (
            <option key={type.id} value={type.name}>{type.name}</option>
          ))}
        </select>
        <select value={filterSeller} onChange={(e) => { setFilterSeller(e.target.value); setCurrentPage(1) }}
          className="px-2 py-1.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-xs">
          <option value="">All Sellers</option>
          {(Array.isArray(sellersData) ? sellersData : []).map((seller: any) => (
            <option key={seller.id} value={seller.name}>{seller.name}</option>
          ))}
        </select>
        <select value={filterCheckLive} onChange={(e) => { setFilterCheckLive(e.target.value); setCurrentPage(1) }}
          className="px-2 py-1.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-xs">
          <option value="">All Live</option>
          <option value="LIVE">Live</option>
          <option value="DIE">Die</option>
          <option value="UNLOCK">Unlock</option>
        </select>
        <select value={filterSoldStatus} onChange={(e) => { setFilterSoldStatus(e.target.value); setCurrentPage(1) }}
          className="px-2 py-1.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-xs">
          <option value="">All Status</option>
          <option value="AVAILABLE">Available</option>
          <option value="SOLD">Sold</option>
          <option value="REMOVE">Removed</option>
          <option value="CHECK">Check</option>
        </select>
        <button onClick={handleResetFilters}
          className="px-2 py-1.5 border border-gray-200 rounded-lg hover:bg-gray-50 transition text-xs font-medium text-gray-500 col-span-2 sm:col-span-1">
          Reset
        </button>
      </div>

      {/* Selection Toolbar */}
      {selectedIds.length > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-2.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-blue-900">{selectedIds.length} selected</span>
            <button onClick={() => { handleClearSelection(); setDeleteConfirm(false) }}
              className="text-blue-600 hover:text-blue-900 text-xs font-medium flex items-center gap-0.5">
              <X className="w-3.5 h-3.5" /> Clear
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {/* Copy - Primary action for check workflow */}
            <button onClick={() => handleCopySelected('check')}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 border border-emerald-300 rounded text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 transition">
              <Copy className="w-3.5 h-3.5" /> Copy
            </button>
            <button onClick={() => handleCopySelected('full')}
              className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-gray-200 rounded text-[11px] font-medium text-gray-500 hover:bg-gray-50 transition" title="Copy full info (email----pass----q1----q2----q3----dob)">
              <Copy className="w-3 h-3" /> Full
            </button>

            <div className="w-px h-5 bg-blue-200 mx-0.5 self-center" />

            <button onClick={() => setShowExportModal(true)}
              className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-gray-200 rounded text-[11px] font-medium text-gray-600 hover:bg-gray-50 transition">
              <Download className="w-3 h-3" /> Export
            </button>
            <button onClick={() => setShowUpdateModal(true)}
              className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-gray-200 rounded text-[11px] font-medium text-gray-600 hover:bg-gray-50 transition">
              <Edit3 className="w-3 h-3" /> Edit
            </button>

            <div className="w-px h-5 bg-blue-200 mx-0.5 self-center" />

            <button onClick={() => handleBulkStatusChange('checkLive', 'LIVE')}
              className="px-2 py-1 bg-emerald-50 border border-emerald-200 rounded text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 transition">
              LIVE
            </button>
            <button onClick={() => handleBulkStatusChange('checkLive', 'DIE')}
              className="px-2 py-1 bg-red-50 border border-red-200 rounded text-[11px] font-bold text-red-600 hover:bg-red-100 transition">
              DIE
            </button>
            <button onClick={() => handleBulkStatusChange('checkLive', 'UNLOCK')}
              className="px-2 py-1 bg-amber-50 border border-amber-200 rounded text-[11px] font-bold text-amber-600 hover:bg-amber-100 transition">
              UNLK
            </button>

            <div className="w-px h-5 bg-blue-200 mx-0.5 self-center hidden sm:block" />

            <button onClick={() => handleBulkStatusChange('soldStatus', 'AVAILABLE')}
              className="px-2 py-1 bg-sky-50 border border-sky-200 rounded text-[11px] font-bold text-sky-700 hover:bg-sky-100 transition">
              AVAIL
            </button>
            <button onClick={() => handleBulkStatusChange('soldStatus', 'SOLD')}
              className="px-2 py-1 bg-violet-50 border border-violet-200 rounded text-[11px] font-bold text-violet-600 hover:bg-violet-100 transition">
              SOLD
            </button>
            <button onClick={() => handleBulkStatusChange('soldStatus', 'CHECK')}
              className="px-2 py-1 bg-orange-50 border border-orange-200 rounded text-[11px] font-bold text-orange-600 hover:bg-orange-100 transition">
              CHK
            </button>

            <div className="w-px h-5 bg-blue-200 mx-0.5 self-center hidden sm:block" />

            {!deleteConfirm ? (
              <button onClick={handleBulkDelete}
                className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-red-200 rounded text-[11px] font-medium text-red-600 hover:bg-red-50 transition">
                <Trash2 className="w-3 h-3" /> Del
              </button>
            ) : (
              <div className="inline-flex items-center gap-1.5">
                <span className="text-[11px] text-red-600 font-medium flex items-center gap-0.5">
                  <AlertTriangle className="w-3 h-3" /> Delete {selectedIds.length}?
                </span>
                <button onClick={handleBulkDelete} disabled={isBulkDeleting}
                  className="px-2 py-1 bg-red-600 text-white rounded text-[11px] font-medium hover:bg-red-700 disabled:opacity-50 transition">
                  {isBulkDeleting ? '...' : 'Yes'}
                </button>
                <button onClick={() => setDeleteConfirm(false)}
                  className="px-2 py-1 bg-white border border-gray-200 text-gray-600 rounded text-[11px] font-medium hover:bg-gray-50 transition">
                  No
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Table - Desktop */}
      <div className="hidden md:block overflow-x-auto bg-white rounded-lg border border-gray-200">
        <table className="w-full">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="px-3 py-2.5 text-left">
                <input type="checkbox"
                  checked={selectedIds.length === accounts.length && accounts.length > 0}
                  onChange={handleSelectAll}
                  className="rounded cursor-pointer w-4 h-4" />
              </th>
              <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-gray-600 uppercase">ID</th>
              <th className="hidden xl:table-cell px-3 py-2.5 text-left text-[11px] font-semibold text-gray-600 uppercase">Date Buy</th>
              <th className="hidden lg:table-cell px-3 py-2.5 text-left text-[11px] font-semibold text-gray-600 uppercase">Type</th>
              <th className="hidden sm:table-cell px-3 py-2.5 text-left text-[11px] font-semibold text-gray-600 uppercase">Seller</th>
              <th className="hidden xl:table-cell px-3 py-2.5 text-left text-[11px] font-semibold text-gray-600 uppercase">Warranty</th>
              <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-gray-600 uppercase">Live</th>
              <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-gray-600 uppercase">Sold</th>
              <th className="hidden xl:table-cell px-3 py-2.5 text-left text-[11px] font-semibold text-gray-600 uppercase">Date Sell</th>
              <th className="hidden lg:table-cell px-3 py-2.5 text-left text-[11px] font-semibold text-gray-600 uppercase">Customer</th>
              <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-gray-600 uppercase">iCloud</th>
              <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-gray-600 uppercase">Password</th>
              <th className="hidden 2xl:table-cell px-3 py-2.5 text-left text-[11px] font-semibold text-gray-600 uppercase">Q1</th>
              <th className="hidden 2xl:table-cell px-3 py-2.5 text-left text-[11px] font-semibold text-gray-600 uppercase">Q2</th>
              <th className="hidden 2xl:table-cell px-3 py-2.5 text-left text-[11px] font-semibold text-gray-600 uppercase">Q3</th>
              <th className="hidden 2xl:table-cell px-3 py-2.5 text-left text-[11px] font-semibold text-gray-600 uppercase">DOB</th>
              <th className="px-3 py-2.5 text-center text-[11px] font-semibold text-gray-600 uppercase">Act</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {accounts.length > 0 ? (
              accounts.map((account: Account) => (
                <tr key={account.id}
                  className={`hover:bg-blue-50/50 transition cursor-pointer ${
                    selectedIds.includes(account.id) ? 'bg-blue-50/80 ring-1 ring-inset ring-blue-200' : getRowTint(account)
                  }`}
                  onClick={() => handleEdit(account)}>
                  <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" checked={selectedIds.includes(account.id)}
                      onChange={() => handleSelectOne(account.id)}
                      className="rounded cursor-pointer w-4 h-4" />
                  </td>
                  <td className="px-3 py-2 text-xs font-mono text-gray-400">{account.id}</td>
                  <td className="hidden xl:table-cell px-3 py-2 text-xs text-gray-500">
                    {account.dateBuy ? new Date(account.dateBuy).toLocaleDateString('en-GB') : '-'}
                  </td>
                  <td className="hidden lg:table-cell px-3 py-2 text-xs max-w-[100px] truncate">
                    {account.icloudType ? (
                      <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold truncate max-w-full"
                        style={{
                          backgroundColor: hexToRgba(account.icloudType.color || '#6b7280', 0.15),
                          color: account.icloudType.color || '#6b7280',
                        }}>
                        {account.icloudType.name}
                      </span>
                    ) : <span className="text-gray-400">-</span>}
                  </td>
                  <td className="hidden sm:table-cell px-3 py-2 text-xs text-gray-500">{account.seller?.name || '-'}</td>
                  <td className="hidden xl:table-cell px-3 py-2 text-xs text-gray-500">
                    {account.warrantyDate ? new Date(account.warrantyDate).toLocaleDateString('en-GB') : '-'}
                  </td>
                  <td className="px-3 py-2">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      CHECK_LIVE_COLORS[account.checkLive]?.bg || 'bg-gray-100'
                    } ${CHECK_LIVE_COLORS[account.checkLive]?.text || 'text-gray-800'}`}>
                      {CHECK_LIVE_COLORS[account.checkLive]?.label || account.checkLive}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      SOLD_STATUS_COLORS[account.soldStatus]?.bg || 'bg-gray-100'
                    } ${SOLD_STATUS_COLORS[account.soldStatus]?.text || 'text-gray-800'}`}>
                      {SOLD_STATUS_COLORS[account.soldStatus]?.label || account.soldStatus}
                    </span>
                  </td>
                  <td className="hidden xl:table-cell px-3 py-2 text-xs text-gray-500">
                    {account.dateSell ? new Date(account.dateSell).toLocaleDateString('en-GB') : '-'}
                  </td>
                  <td className="hidden lg:table-cell px-3 py-2 text-xs text-gray-600 max-w-[100px] truncate">{account.customer || '-'}</td>
                  <td className="px-3 py-2 text-xs">
                    <div className={`truncate max-w-[180px] ${getEmailStyle(account.checkLive)}`}>{account.icloud}</div>
                  </td>
                  <td className="px-3 py-2">
                    <code className="bg-gray-100 px-1.5 py-0.5 rounded text-[11px] font-mono text-gray-700 truncate block max-w-[100px]">{account.password}</code>
                  </td>
                  <td className="hidden 2xl:table-cell px-3 py-2 text-xs text-gray-500 max-w-[120px] truncate">{account.q1 || '-'}</td>
                  <td className="hidden 2xl:table-cell px-3 py-2 text-xs text-gray-500 max-w-[120px] truncate">{account.q2 || '-'}</td>
                  <td className="hidden 2xl:table-cell px-3 py-2 text-xs text-gray-500 max-w-[120px] truncate">{account.q3 || '-'}</td>
                  <td className="hidden 2xl:table-cell px-3 py-2 text-xs text-gray-500">{account.dob || '-'}</td>
                  <td className="px-3 py-2 text-center" onClick={(e) => e.stopPropagation()}>
                    <button onClick={() => handleEdit(account)}
                      className="text-blue-500 hover:text-blue-700 text-xs font-medium">Edit</button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={17} className="px-4 py-8 text-center text-gray-500">
                  No accounts found. Try adjusting your filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Card View */}
      <div className="md:hidden space-y-1.5">
        {accounts.length > 0 ? (
          accounts.map((account: Account) => (
            <div key={account.id}
              className={`border rounded-lg p-2.5 space-y-1.5 transition ${
                selectedIds.includes(account.id)
                  ? 'border-blue-300 bg-blue-50/60'
                  : account.checkLive === 'DIE'
                  ? 'border-red-200 bg-red-50/30'
                  : account.soldStatus === 'SOLD'
                  ? 'border-violet-200 bg-violet-50/20'
                  : account.soldStatus === 'REMOVE'
                  ? 'border-gray-300 bg-gray-50'
                  : 'border-gray-200 bg-white'
              }`}
              onClick={() => handleEdit(account)}>
              {/* Row 1: Checkbox + ID + Email + Badges */}
              <div className="flex items-center gap-2">
                <input type="checkbox" checked={selectedIds.includes(account.id)}
                  onChange={() => handleSelectOne(account.id)} onClick={(e) => e.stopPropagation()}
                  className="rounded cursor-pointer w-4 h-4 flex-shrink-0" />
                <span className="font-mono text-[10px] text-gray-400 w-8">#{account.id}</span>
                <div className={`flex-1 min-w-0 text-xs truncate ${getEmailStyle(account.checkLive)}`}>{account.icloud}</div>
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                  CHECK_LIVE_COLORS[account.checkLive]?.bg || 'bg-gray-100'
                } ${CHECK_LIVE_COLORS[account.checkLive]?.text || 'text-gray-800'}`}>
                  {CHECK_LIVE_COLORS[account.checkLive]?.label || account.checkLive}
                </span>
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                  SOLD_STATUS_COLORS[account.soldStatus]?.bg || 'bg-gray-100'
                } ${SOLD_STATUS_COLORS[account.soldStatus]?.text || 'text-gray-800'}`}>
                  {SOLD_STATUS_COLORS[account.soldStatus]?.label || account.soldStatus}
                </span>
              </div>

              {/* Row 2: Password + details */}
              <div className="flex items-center gap-2 text-[11px]">
                <code className="bg-gray-100 px-1.5 py-0.5 rounded font-mono text-gray-600 truncate max-w-[120px]">{account.password}</code>
                <span className="text-gray-300">|</span>
                {account.icloudType ? (
                  <span className="px-1 py-0.5 rounded text-[10px] font-bold truncate"
                    style={{
                      backgroundColor: hexToRgba(account.icloudType.color || '#6b7280', 0.15),
                      color: account.icloudType.color || '#6b7280',
                    }}>
                    {account.icloudType.name}
                  </span>
                ) : <span className="text-gray-400">-</span>}
                <span className="text-gray-300">|</span>
                <span className="text-gray-500 truncate">{account.seller?.name || '-'}</span>
                {account.customer && (<>
                  <span className="text-gray-300">|</span>
                  <span className="text-violet-600 truncate font-medium">{account.customer}</span>
                </>)}
              </div>

              {/* Row 3: Dates */}
              <div className="flex items-center gap-3 text-[10px] text-gray-400">
                {account.dateBuy && <span>Buy: {new Date(account.dateBuy).toLocaleDateString('en-GB')}</span>}
                {account.warrantyDate && <span>War: {new Date(account.warrantyDate).toLocaleDateString('en-GB')}</span>}
                {account.dateSell && <span className="text-violet-500">Sell: {new Date(account.dateSell).toLocaleDateString('en-GB')}</span>}
                {account.dob && <span>DOB: {account.dob}</span>}
              </div>
            </div>
          ))
        ) : (
          <div className="text-center py-8 text-gray-500 text-sm">
            No accounts found. Try adjusting your filters.
          </div>
        )}
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between gap-2 py-3 border-t border-gray-100">
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-gray-500">
            {totalCount > 0 ? `${(currentPage - 1) * pageSize + 1}-${Math.min(currentPage * pageSize, totalCount)}/${totalCount}` : '0'}
          </span>
          <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1) }}
            className="px-1.5 py-1 border border-gray-200 rounded text-[11px] focus:outline-none focus:ring-1 focus:ring-blue-500">
            {PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>{size.toLocaleString()}</option>
            ))}
          </select>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center gap-1">
            <button onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={currentPage === 1}
              className="p-1 border border-gray-200 rounded hover:bg-gray-50 disabled:opacity-30 transition">
              <ChevronLeft className="w-4 h-4 text-gray-500" />
            </button>
            <div className="flex gap-0.5">
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum
                if (totalPages <= 5) { pageNum = i + 1 }
                else if (currentPage <= 3) { pageNum = i + 1 }
                else if (currentPage >= totalPages - 2) { pageNum = totalPages - 4 + i }
                else { pageNum = currentPage - 2 + i }

                return (
                  <button key={pageNum} onClick={() => setCurrentPage(pageNum)}
                    className={`w-7 h-7 rounded text-[11px] font-medium transition ${
                      currentPage === pageNum
                        ? 'bg-primary-600 text-white'
                        : 'border border-gray-200 text-gray-600 hover:bg-gray-50'
                    }`}>
                    {pageNum}
                  </button>
                )
              })}
            </div>
            <button onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}
              className="p-1 border border-gray-200 rounded hover:bg-gray-50 disabled:opacity-30 transition">
              <ChevronRight className="w-4 h-4 text-gray-500" />
            </button>
          </div>
        )}
      </div>

      {/* FAB - Mobile */}
      <div className="md:hidden fixed bottom-4 right-4 z-40 flex flex-col-reverse items-end gap-2">
        {fabOpen && (
          <>
            {selectedIds.length > 0 && (
              <button onClick={() => { handleCopySelected('check'); setFabOpen(false) }}
                className="w-12 h-12 bg-emerald-500 rounded-full shadow-lg flex items-center justify-center active:scale-95 transition"
                title="Copy selected for check">
                <Copy className="w-5 h-5 text-white" />
              </button>
            )}
            <button onClick={() => { setShowUpdateModal(true); setFabOpen(false) }}
              className="w-12 h-12 bg-white border border-gray-200 rounded-full shadow-lg flex items-center justify-center active:scale-95 transition"
              title="Paste check results">
              <ClipboardCheck className="w-5 h-5 text-orange-500" />
            </button>
            <button onClick={() => { setShowExportModal(true); setFabOpen(false) }}
              className="w-12 h-12 bg-white border border-gray-200 rounded-full shadow-lg flex items-center justify-center active:scale-95 transition"
              title="Export & sell">
              <Download className="w-5 h-5 text-violet-500" />
            </button>
            <button onClick={() => { setShowAddModal(true); setFabOpen(false) }}
              className="w-12 h-12 bg-white border border-gray-200 rounded-full shadow-lg flex items-center justify-center active:scale-95 transition"
              title="Add accounts">
              <Plus className="w-5 h-5 text-primary-600" />
            </button>
          </>
        )}
        <button onClick={() => setFabOpen(!fabOpen)}
          className={`w-14 h-14 rounded-full shadow-lg flex items-center justify-center transition-all duration-200 active:scale-95 ${
            fabOpen ? 'bg-gray-700' : 'bg-primary-600'
          }`}>
          <Plus className={`w-7 h-7 text-white transition-transform duration-200 ${fabOpen ? 'rotate-45' : ''}`} />
        </button>
      </div>

      {/* FAB backdrop */}
      {fabOpen && (
        <div className="md:hidden fixed inset-0 z-30 bg-black/20" onClick={() => setFabOpen(false)} />
      )}

      {/* Modals */}
      <ExportModal isOpen={showExportModal} onClose={() => setShowExportModal(false)} selectedIds={selectedIds} />
      <AddAccountModal isOpen={showAddModal} onClose={() => setShowAddModal(false)} onSuccess={handleModalSuccess} />
      <EditAccountModal isOpen={showEditModal}
        onClose={() => { setShowEditModal(false); setEditingAccount(null) }}
        onSuccess={handleModalSuccess} account={editingAccount} />
      <UpdateModal isOpen={showUpdateModal} onClose={() => setShowUpdateModal(false)} selectedIds={selectedIds} />
    </div>
  )
}
