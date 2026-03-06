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
  CheckCircle,
  XCircle,
  AlertTriangle,
  Edit3,
} from 'lucide-react'
import { accountsApi, sellersApi, icloudTypesApi, FilterParams, Account } from '@/lib/api'
import toast from 'react-hot-toast'
import { ExportModal } from './ExportModal'
import { AddAccountModal } from './AddAccountModal'
import { EditAccountModal } from './EditAccountModal'
import { UpdateModal } from './UpdateModal'

const PAGE_SIZE_OPTIONS = [20, 50, 100, 200, 500, 1000, 5000, 10000]
const CHECK_LIVE_COLORS: Record<string, { bg: string; text: string; label: string }> = {
  LIVE: { bg: 'bg-green-100', text: 'text-green-800', label: 'Live' },
  DIE: { bg: 'bg-red-100', text: 'text-red-800', label: 'Die' },
  UNLOCK: { bg: 'bg-yellow-100', text: 'text-yellow-800', label: 'Unlock' },
}

const SOLD_STATUS_COLORS: Record<string, { bg: string; text: string; label: string }> = {
  AVAILABLE: { bg: 'bg-blue-100', text: 'text-blue-800', label: 'Available' },
  SOLD: { bg: 'bg-purple-100', text: 'text-purple-800', label: 'Sold' },
  REMOVE: { bg: 'bg-gray-100', text: 'text-gray-800', label: 'Removed' },
  CHECK: { bg: 'bg-orange-100', text: 'text-orange-800', label: 'Check' },
}

export default function AccountsTable() {
  const queryClient = useQueryClient()

  // State Management
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [filterType, setFilterType] = useState<string>('')
  const [filterSeller, setFilterSeller] = useState<string>('')
  const [filterCheckLive, setFilterCheckLive] = useState<string>('')
  const [filterSoldStatus, setFilterSoldStatus] = useState<string>('')
  const [debouncedSearch, setDebouncedSearch] = useState('')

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

  // Fetch accounts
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

  // Fetch sellers for dropdown
  const { data: sellersData = [] } = useQuery({
    queryKey: ['sellers'],
    queryFn: async () => {
      const response = await sellersApi.getAll()
      return response.data
    },
    staleTime: 60000,
    gcTime: 120000,
  })

  // Fetch icloud types for dropdown
  const { data: icloudTypesData = [] } = useQuery({
    queryKey: ['icloudTypes'],
    queryFn: async () => {
      const response = await icloudTypesApi.getAll()
      return response.data
    },
    staleTime: 60000,
    gcTime: 120000,
  })

  // Extracted data - fix: use pagination.total instead of total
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
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id)
      }
      return [...prev, id]
    })
  }, [])

  const handleClearSelection = useCallback(() => {
    setSelectedIds([])
  }, [])

  const handleResetFilters = useCallback(() => {
    setSearchQuery('')
    setFilterType('')
    setFilterSeller('')
    setFilterCheckLive('')
    setFilterSoldStatus('')
    setCurrentPage(1)
  }, [])

  // Edit handler
  const handleEdit = useCallback((account: Account) => {
    setEditingAccount(account)
    setShowEditModal(true)
  }, [])

  // Bulk delete
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [isBulkDeleting, setIsBulkDeleting] = useState(false)

  const handleBulkDelete = useCallback(async () => {
    if (!deleteConfirm) {
      setDeleteConfirm(true)
      return
    }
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

  // Quick bulk status change
  const handleBulkStatusChange = useCallback(async (field: 'checkLive' | 'soldStatus', value: string) => {
    try {
      const params: any = {
        mode: 'custom',
        customUpdate: { ids: selectedIds, [field]: value },
      }
      const result = await accountsApi.batchUpdate(params)
      toast.success(`Updated ${result.data.updated} accounts`)
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
      queryClient.invalidateQueries({ queryKey: ['stats'] })
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Update failed')
    }
  }, [selectedIds, queryClient])

  // After any modal success
  const handleModalSuccess = useCallback(() => {
    refetchAccounts()
  }, [refetchAccounts])

  // Render loading state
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

  // Render error state
  if (accountsError) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
        <div>
          <h3 className="font-semibold text-red-900">Error Loading Accounts</h3>
          <p className="text-red-800 text-sm mt-1">
            {(accountsError as any)?.message || 'Failed to load accounts. Please try again.'}
          </p>
          <button
            onClick={() => refetchAccounts()}
            className="btn btn-primary btn-sm mt-3"
          >
            <RefreshCw className="w-4 h-4 mr-1" />
            Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 space-y-4">
      {/* Header Section */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex-1 pl-10 md:pl-0">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Accounts</h2>
          <p className="text-sm text-gray-600 mt-1">
            Total: {totalCount.toLocaleString()} accounts
            {selectedIds.length > 0 && ` | ${selectedIds.length} selected`}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => refetchAccounts()} className="btn btn-sm" title="Refresh">
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => setShowUpdateModal(true)}
            className="btn btn-sm"
            title="Batch Update"
          >
            <Upload className="w-4 h-4" />
            <span className="hidden sm:inline ml-1">Update</span>
          </button>
          <button
            onClick={() => setShowExportModal(true)}
            className="btn btn-sm"
            title="Export"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline ml-1">Export</span>
          </button>
          <button onClick={() => setShowAddModal(true)} className="btn btn-primary btn-sm">
            <Plus className="w-4 h-4 mr-1" />
            <span className="hidden sm:inline">Add New</span>
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          type="text"
          placeholder="Search by email, password, or customer..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <select
          value={filterType}
          onChange={(e) => {
            setFilterType(e.target.value)
            setCurrentPage(1)
          }}
          className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
        >
          <option value="">All Types</option>
          {(Array.isArray(icloudTypesData) ? icloudTypesData : []).map((type: any) => (
            <option key={type.id} value={type.name}>
              {type.name}
            </option>
          ))}
        </select>

        <select
          value={filterSeller}
          onChange={(e) => {
            setFilterSeller(e.target.value)
            setCurrentPage(1)
          }}
          className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
        >
          <option value="">All Sellers</option>
          {(Array.isArray(sellersData) ? sellersData : []).map((seller: any) => (
            <option key={seller.id} value={seller.name}>
              {seller.name}
            </option>
          ))}
        </select>

        <select
          value={filterCheckLive}
          onChange={(e) => {
            setFilterCheckLive(e.target.value)
            setCurrentPage(1)
          }}
          className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
        >
          <option value="">All Status</option>
          <option value="LIVE">Live</option>
          <option value="DIE">Die</option>
          <option value="UNLOCK">Unlock</option>
        </select>

        <select
          value={filterSoldStatus}
          onChange={(e) => {
            setFilterSoldStatus(e.target.value)
            setCurrentPage(1)
          }}
          className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
        >
          <option value="">All Sold Status</option>
          <option value="AVAILABLE">Available</option>
          <option value="SOLD">Sold</option>
          <option value="REMOVE">Removed</option>
          <option value="CHECK">Check</option>
        </select>

        <button
          onClick={handleResetFilters}
          className="px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition text-sm font-medium text-gray-700"
        >
          Reset Filters
        </button>
      </div>

      {/* Selection Toolbar */}
      {selectedIds.length > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 space-y-3">
          {/* Top row: count + clear */}
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-blue-900">
              {selectedIds.length} account{selectedIds.length !== 1 ? 's' : ''} selected
            </span>
            <button
              onClick={() => { handleClearSelection(); setDeleteConfirm(false) }}
              className="text-blue-600 hover:text-blue-900 text-sm font-medium flex items-center gap-1"
            >
              <X className="w-4 h-4" />
              Clear
            </button>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap gap-2">
            {/* Export */}
            <button
              onClick={() => setShowExportModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
            >
              <Download className="w-3.5 h-3.5" />
              Export
            </button>

            {/* Batch Update */}
            <button
              onClick={() => setShowUpdateModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
            >
              <Upload className="w-3.5 h-3.5" />
              Update
            </button>

            {/* Bulk Edit (Custom mode) */}
            <button
              onClick={() => { setShowUpdateModal(true) }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 border border-purple-300 rounded-md text-sm font-medium text-purple-700 hover:bg-purple-100 transition"
              title="Bulk edit selected accounts (seller, type, customer, etc.)"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Bulk Edit
            </button>

            {/* Divider */}
            <div className="w-px h-7 bg-blue-200 mx-1" />

            {/* Quick mark LIVE */}
            <button
              onClick={() => handleBulkStatusChange('checkLive', 'LIVE')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-green-50 border border-green-300 rounded-md text-sm font-medium text-green-700 hover:bg-green-100 transition"
            >
              <CheckCircle className="w-3.5 h-3.5" />
              LIVE
            </button>

            {/* Quick mark DIE */}
            <button
              onClick={() => handleBulkStatusChange('checkLive', 'DIE')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-50 border border-red-300 rounded-md text-sm font-medium text-red-700 hover:bg-red-100 transition"
            >
              <XCircle className="w-3.5 h-3.5" />
              DIE
            </button>

            {/* Quick mark SOLD */}
            <button
              onClick={() => handleBulkStatusChange('soldStatus', 'SOLD')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 border border-purple-300 rounded-md text-sm font-medium text-purple-700 hover:bg-purple-100 transition"
            >
              SOLD
            </button>

            {/* Quick mark AVAILABLE */}
            <button
              onClick={() => handleBulkStatusChange('soldStatus', 'AVAILABLE')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-100 border border-blue-300 rounded-md text-sm font-medium text-blue-700 hover:bg-blue-200 transition"
            >
              AVAILABLE
            </button>

            {/* Divider */}
            <div className="w-px h-7 bg-blue-200 mx-1" />

            {/* Delete */}
            {!deleteConfirm ? (
              <button
                onClick={handleBulkDelete}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-red-300 rounded-md text-sm font-medium text-red-600 hover:bg-red-50 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            ) : (
              <div className="inline-flex items-center gap-2">
                <span className="text-sm text-red-600 font-medium flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Delete {selectedIds.length}?
                </span>
                <button
                  onClick={handleBulkDelete}
                  disabled={isBulkDeleting}
                  className="px-3 py-1.5 bg-red-600 text-white rounded-md text-sm font-medium hover:bg-red-700 disabled:opacity-50 transition"
                >
                  {isBulkDeleting ? 'Deleting...' : 'Confirm'}
                </button>
                <button
                  onClick={() => setDeleteConfirm(false)}
                  className="px-3 py-1.5 bg-white border border-gray-300 text-gray-600 rounded-md text-sm font-medium hover:bg-gray-50 transition"
                >
                  Cancel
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
              <th className="px-4 py-3 text-left">
                <input
                  type="checkbox"
                  checked={selectedIds.length === accounts.length && accounts.length > 0}
                  onChange={handleSelectAll}
                  className="rounded cursor-pointer w-4 h-4"
                />
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                ID
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                iCloud
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                Password
              </th>
              <th className="hidden lg:table-cell px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                Type
              </th>
              <th className="hidden sm:table-cell px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                Seller
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                Status
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                Sold
              </th>
              <th className="px-4 py-3 text-center text-xs font-semibold text-gray-700 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {accounts.length > 0 ? (
              accounts.map((account: Account) => (
                <tr key={account.id} className="hover:bg-gray-50 transition cursor-pointer" onClick={() => handleEdit(account)}>
                  <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(account.id)}
                      onChange={() => handleSelectOne(account.id)}
                      className="rounded cursor-pointer w-4 h-4"
                    />
                  </td>
                  <td className="px-4 py-3 text-sm font-mono text-gray-900">{account.id}</td>
                  <td className="px-4 py-3 text-sm">
                    <div className="font-medium text-gray-900 truncate max-w-[200px]">{account.icloud}</div>
                    {account.customer && (
                      <div className="text-xs text-gray-500">{account.customer}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <code className="bg-gray-100 px-2 py-1 rounded text-xs font-mono text-gray-700 truncate block max-w-[120px]">
                      {account.password}
                    </code>
                  </td>
                  <td className="hidden lg:table-cell px-4 py-3 text-sm text-gray-600 max-w-[150px] truncate">
                    {account.icloudType?.name || '-'}
                  </td>
                  <td className="hidden sm:table-cell px-4 py-3 text-sm text-gray-600">
                    {account.seller?.name || '-'}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        CHECK_LIVE_COLORS[account.checkLive]?.bg || 'bg-gray-100'
                      } ${CHECK_LIVE_COLORS[account.checkLive]?.text || 'text-gray-800'}`}
                    >
                      {CHECK_LIVE_COLORS[account.checkLive]?.label || account.checkLive}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        SOLD_STATUS_COLORS[account.soldStatus]?.bg || 'bg-gray-100'
                      } ${SOLD_STATUS_COLORS[account.soldStatus]?.text || 'text-gray-800'}`}
                    >
                      {SOLD_STATUS_COLORS[account.soldStatus]?.label || account.soldStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => handleEdit(account)}
                      className="text-blue-600 hover:text-blue-900 font-medium text-sm"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-gray-500">
                  No accounts found. Try adjusting your filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Card View */}
      <div className="md:hidden space-y-3">
        {accounts.length > 0 ? (
          accounts.map((account: Account) => (
            <div key={account.id} className="bg-white border border-gray-200 rounded-lg p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-3 flex-1">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(account.id)}
                    onChange={() => handleSelectOne(account.id)}
                    className="rounded cursor-pointer w-4 h-4 mt-1 flex-shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-mono text-sm font-semibold text-gray-900">
                        ID: {account.id}
                      </span>
                    </div>
                    <div className="text-sm font-medium text-gray-900 truncate mb-1">
                      {account.icloud}
                    </div>
                    <code className="bg-gray-100 px-2 py-0.5 rounded text-xs font-mono text-gray-700 inline-block">
                      {account.password}
                    </code>
                  </div>
                </div>
                <button
                  onClick={() => handleEdit(account)}
                  className="px-3 py-2 bg-blue-50 text-blue-600 rounded text-sm font-medium hover:bg-blue-100 transition flex-shrink-0"
                >
                  Edit
                </button>
              </div>

              {account.customer && (
                <div className="text-xs text-gray-600">
                  <span className="font-medium">Customer:</span> {account.customer}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-gray-100">
                <div>
                  <p className="text-xs text-gray-500 font-medium mb-1">Type</p>
                  <p className="text-sm text-gray-900">{account.icloudType?.name || '-'}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-medium mb-1">Seller</p>
                  <p className="text-sm text-gray-900">{account.seller?.name || '-'}</p>
                </div>
              </div>

              <div className="flex gap-2">
                <span
                  className={`flex-1 inline-flex items-center justify-center px-2 py-1 rounded text-xs font-medium ${
                    CHECK_LIVE_COLORS[account.checkLive]?.bg || 'bg-gray-100'
                  } ${CHECK_LIVE_COLORS[account.checkLive]?.text || 'text-gray-800'}`}
                >
                  {CHECK_LIVE_COLORS[account.checkLive]?.label || account.checkLive}
                </span>
                <span
                  className={`flex-1 inline-flex items-center justify-center px-2 py-1 rounded text-xs font-medium ${
                    SOLD_STATUS_COLORS[account.soldStatus]?.bg || 'bg-gray-100'
                  } ${SOLD_STATUS_COLORS[account.soldStatus]?.text || 'text-gray-800'}`}
                >
                  {SOLD_STATUS_COLORS[account.soldStatus]?.label || account.soldStatus}
                </span>
              </div>
            </div>
          ))
        ) : (
          <div className="text-center py-8 text-gray-500">
            No accounts found. Try adjusting your filters.
          </div>
        )}
      </div>

      {/* Pagination */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 py-4 border-t border-gray-200">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="text-xs sm:text-sm text-gray-600">
            {totalCount > 0 ? `${(currentPage - 1) * pageSize + 1}-${Math.min(currentPage * pageSize, totalCount)} of ${totalCount}` : '0 accounts'}
            {selectedIds.length > 0 && ` | ${selectedIds.length} selected`}
          </div>
          <div className="flex items-center gap-1.5">
            <label className="text-xs sm:text-sm text-gray-500">Show</label>
            <select
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1) }}
              className="px-2 py-1 border border-gray-300 rounded text-xs sm:text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>{size.toLocaleString()}</option>
              ))}
            </select>
          </div>
        </div>

        {totalPages > 1 && (
          <div className="flex gap-2 justify-center sm:justify-end">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="btn btn-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {/* Page numbers */}
            <div className="flex gap-1">
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum
                if (totalPages <= 5) {
                  pageNum = i + 1
                } else if (currentPage <= 3) {
                  pageNum = i + 1
                } else if (currentPage >= totalPages - 2) {
                  pageNum = totalPages - 4 + i
                } else {
                  pageNum = currentPage - 2 + i
                }

                return (
                  <button
                    key={pageNum}
                    onClick={() => setCurrentPage(pageNum)}
                    className={`px-2.5 sm:px-3 py-1 rounded text-xs sm:text-sm font-medium transition ${
                      currentPage === pageNum
                        ? 'bg-blue-600 text-white'
                        : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    {pageNum}
                  </button>
                )
              })}
            </div>

            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="btn btn-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Modals */}
      <ExportModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
        selectedIds={selectedIds}
      />

      <AddAccountModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSuccess={handleModalSuccess}
      />

      <EditAccountModal
        isOpen={showEditModal}
        onClose={() => {
          setShowEditModal(false)
          setEditingAccount(null)
        }}
        onSuccess={handleModalSuccess}
        account={editingAccount}
      />

      <UpdateModal
        isOpen={showUpdateModal}
        onClose={() => setShowUpdateModal(false)}
        selectedIds={selectedIds}
      />
    </div>
  )
}
