'use client'

import { useState, useMemo } from 'react'
import { X, Download, Loader } from 'lucide-react'
import toast from 'react-hot-toast'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { accountsApi, sellersApi, icloudTypesApi, type ExportParams } from '@/lib/api'

interface ExportModalProps {
  isOpen: boolean
  onClose: () => void
  selectedIds: number[]
}

type PostAction = 'none' | 'mark_sold' | 'mark_check' | 'mark_remove'
type ExportMode = 'full_info' | 'for_sale' | 'full_tab'

const EXPORT_MODES: { value: ExportMode; label: string; desc: string; preview: string }[] = [
  {
    value: 'full_info',
    label: 'Full Information',
    desc: 'Separator: ----',
    preview: 'email----password----Q1----Q2----Q3----DOB----Created',
  },
  {
    value: 'for_sale',
    label: 'For Sale (with explanation)',
    desc: 'Same as Full Info + readable labels for customer',
    preview: 'email----pass----Q1----Q2----Q3----DOB----Created |||| (Email: ... | Password: ... | ...)',
  },
  {
    value: 'full_tab',
    label: 'Full Info (Tab separated)',
    desc: 'Tab between fields, no separator text',
    preview: 'email  password  q1  q2  q3  dob  created',
  },
]

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return ''
  try {
    const d = new Date(dateStr)
    if (isNaN(d.getTime())) return dateStr
    return d.toLocaleDateString('en-US', { year: 'numeric', month: '2-digit', day: '2-digit' })
  } catch {
    return dateStr || ''
  }
}

function formatAccount(acc: any, mode: ExportMode): string {
  const email = acc.icloud || ''
  const password = acc.password || ''
  const q1 = acc.q1 || ''
  const q2 = acc.q2 || ''
  const q3 = acc.q3 || ''
  const dob = acc.dob || ''
  const created = formatDate(acc.created)

  if (mode === 'full_info') {
    const parts = [email, password, q1, q2, q3, dob]
    if (created) parts.push(created)
    return parts.join('----')
  }

  if (mode === 'for_sale') {
    const parts = [email, password, q1, q2, q3, dob]
    if (created) parts.push(created)
    const mainPart = parts.join('----')

    const labelParts = [
      `Email: ${email}`,
      `Password: ${password}`,
      `Q1: ${q1}`,
      `Q2: ${q2}`,
      `Q3: ${q3}`,
      `DOB: ${dob}`,
    ]
    if (created) labelParts.push(`Day created: ${created}`)
    const labelPart = labelParts.join(' | ')

    return `${mainPart} |||| (${labelPart})`
  }

  if (mode === 'full_tab') {
    const parts = [email, password, q1, q2, q3, dob]
    if (created) parts.push(created)
    return parts.join('\t')
  }

  return email
}

export function ExportModal({ isOpen, onClose, selectedIds }: ExportModalProps) {
  const queryClient = useQueryClient()
  const [idFrom, setIdFrom] = useState<string>('')
  const [idTo, setIdTo] = useState<string>('')
  const [limit, setLimit] = useState<string>('')
  const [filterType, setFilterType] = useState<string>('')
  const [filterSeller, setFilterSeller] = useState<string>('')
  const [filterCheckLive, setFilterCheckLive] = useState<string>('')
  const [filterSoldStatus, setFilterSoldStatus] = useState<string>('')
  const [postAction, setPostAction] = useState<PostAction>('none')
  const [customerName, setCustomerName] = useState<string>('')
  const [dateSell, setDateSell] = useState<string>(new Date().toISOString().split('T')[0])
  const [exportMode, setExportMode] = useState<ExportMode>('full_info')
  const [isLoading, setIsLoading] = useState(false)

  // Fetch sellers and types for dropdowns
  const { data: sellersData } = useQuery({
    queryKey: ['sellers'],
    queryFn: async () => {
      const response = await sellersApi.getAll()
      return response.data
    },
    enabled: isOpen,
    staleTime: 60000,
  })

  const { data: icloudTypesData } = useQuery({
    queryKey: ['icloudTypes'],
    queryFn: async () => {
      const response = await icloudTypesApi.getAll()
      return response.data
    },
    enabled: isOpen,
    staleTime: 60000,
  })

  // Preview count
  const previewParams = useMemo(() => ({
    icloudType: filterType || undefined,
    seller: filterSeller || undefined,
    checkLive: (filterCheckLive as any) || undefined,
    soldStatus: (filterSoldStatus as any) || undefined,
    page: 1,
    limit: 1,
  }), [filterType, filterSeller, filterCheckLive, filterSoldStatus])

  const { data: previewData, isLoading: previewLoading } = useQuery({
    queryKey: ['export-preview', previewParams],
    queryFn: async () => {
      const response = await accountsApi.getAll(previewParams)
      return response.data
    },
    enabled: isOpen,
    staleTime: 10000,
  })

  const matchingCount = previewData?.pagination?.total ?? 0
  const exportCount = limit ? Math.min(parseInt(limit) || 0, matchingCount) : matchingCount

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (matchingCount === 0) {
      toast.error('No accounts match your filters')
      return
    }

    try {
      setIsLoading(true)

      // Always request JSON so we get raw account objects to format ourselves
      const exportParams: ExportParams = {
        idFrom: idFrom ? parseInt(idFrom) : undefined,
        idTo: idTo ? parseInt(idTo) : undefined,
        limit: limit ? parseInt(limit) : undefined,
        icloudType: filterType || undefined,
        seller: filterSeller || undefined,
        checkLive: (filterCheckLive as any) || undefined,
        soldStatus: (filterSoldStatus as any) || undefined,
        postAction,
        format: 'json',
        customer: postAction === 'mark_sold' ? customerName : undefined,
        dateSell: postAction === 'mark_sold' ? dateSell : undefined,
      }

      const response = await accountsApi.export(exportParams)
      const accounts: any[] = response.data?.data || []

      if (accounts.length === 0) {
        toast.error('No accounts to export')
        return
      }

      // Format each account according to selected mode
      const lines = accounts.map((acc) => formatAccount(acc, exportMode))
      const content = lines.join('\n')

      // Download as .txt
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      const timestamp = new Date().toISOString().slice(0, 10)
      const modeSuffix = exportMode === 'for_sale' ? '-forsale' : exportMode === 'full_tab' ? '-tab' : ''
      a.download = `accounts${modeSuffix}-${timestamp}.txt`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)

      toast.success(`Exported ${accounts.length} accounts`)

      // If post-action was used, refresh the accounts table
      if (postAction !== 'none') {
        queryClient.invalidateQueries({ queryKey: ['accounts'] })
      }

      handleClose()
    } catch (error: any) {
      const message = error.response?.data?.message || 'Export failed'
      toast.error(message)
    } finally {
      setIsLoading(false)
    }
  }

  const handleClose = () => {
    setIdFrom('')
    setIdTo('')
    setLimit('')
    setFilterType('')
    setFilterSeller('')
    setFilterCheckLive('')
    setFilterSoldStatus('')
    setPostAction('none')
    setCustomerName('')
    setDateSell(new Date().toISOString().split('T')[0])
    setExportMode('full_info')
    onClose()
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between z-10">
          <div className="flex items-center gap-3">
            <Download className="w-5 h-5 text-primary-600" />
            <h2 className="text-xl font-bold text-gray-900">Export Accounts</h2>
          </div>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
            aria-label="Close modal"
          >
            <X size={24} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Filters Section */}
          <div className="border border-gray-200 rounded-lg p-4 space-y-4">
            <h3 className="font-semibold text-gray-900">Filters</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                >
                  <option value="">All Types</option>
                  {icloudTypesData?.map((type: any) => (
                    <option key={type.id} value={type.name}>{type.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Seller</label>
                <select
                  value={filterSeller}
                  onChange={(e) => setFilterSeller(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                >
                  <option value="">All Sellers</option>
                  {sellersData?.map((seller: any) => (
                    <option key={seller.id} value={seller.name}>{seller.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Check Live</label>
                <select
                  value={filterCheckLive}
                  onChange={(e) => setFilterCheckLive(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                >
                  <option value="">All</option>
                  <option value="LIVE">LIVE</option>
                  <option value="DIE">DIE</option>
                  <option value="UNLOCK">UNLOCK</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Sold Status</label>
                <select
                  value={filterSoldStatus}
                  onChange={(e) => setFilterSoldStatus(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                >
                  <option value="">All</option>
                  <option value="AVAILABLE">Available</option>
                  <option value="SOLD">Sold</option>
                  <option value="CHECK">Check</option>
                  <option value="REMOVE">Remove</option>
                </select>
              </div>
            </div>
          </div>

          {/* Preview Count */}
          <div className={`rounded-lg p-4 ${
            matchingCount > 0 ? 'bg-green-50 border border-green-200' : 'bg-yellow-50 border border-yellow-200'
          }`}>
            <p className={`text-sm font-semibold ${matchingCount > 0 ? 'text-green-800' : 'text-yellow-800'}`}>
              {previewLoading ? (
                <span className="flex items-center gap-2">
                  <Loader className="w-4 h-4 animate-spin" />
                  Counting...
                </span>
              ) : (
                <>{matchingCount.toLocaleString()} account{matchingCount !== 1 ? 's' : ''} match your filters</>
              )}
            </p>
            {!previewLoading && limit && parseInt(limit) > 0 && (
              <p className="text-xs text-gray-600 mt-1">
                Will export: <strong>{exportCount.toLocaleString()}</strong> account{exportCount !== 1 ? 's' : ''}
                {parseInt(limit) > matchingCount && matchingCount > 0 && (
                  <span className="text-yellow-700"> (only {matchingCount} available)</span>
                )}
              </p>
            )}
          </div>

          {/* Range & Limit Section */}
          <div className="border border-gray-200 rounded-lg p-4 space-y-4">
            <h3 className="font-semibold text-gray-900">Range & Limit</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">ID From</label>
                <input
                  type="number"
                  value={idFrom}
                  onChange={(e) => setIdFrom(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                  placeholder="e.g., 1"
                  min="0"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">ID To</label>
                <input
                  type="number"
                  value={idTo}
                  onChange={(e) => setIdTo(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                  placeholder="e.g., 100"
                  min="0"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Limit <span className="text-gray-400">(accounts)</span>
                </label>
                <input
                  type="number"
                  value={limit}
                  onChange={(e) => setLimit(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                  placeholder="e.g., 100"
                  min="1"
                />
              </div>
            </div>
          </div>

          {/* Export Mode Section */}
          <div className="border border-gray-200 rounded-lg p-4 space-y-3">
            <h3 className="font-semibold text-gray-900">Export Format</h3>
            <div className="space-y-3">
              {EXPORT_MODES.map((mode) => (
                <label
                  key={mode.value}
                  className={`block border rounded-lg p-3 cursor-pointer transition-colors ${
                    exportMode === mode.value
                      ? 'border-primary-500 bg-primary-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="radio"
                      name="exportMode"
                      value={mode.value}
                      checked={exportMode === mode.value}
                      onChange={() => setExportMode(mode.value)}
                      className="w-4 h-4 mt-0.5"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-gray-900">{mode.label}</span>
                        <span className="text-xs text-gray-500">({mode.desc})</span>
                      </div>
                      <div className="mt-1 text-xs font-mono text-gray-500 bg-gray-100 rounded px-2 py-1 overflow-x-auto whitespace-nowrap">
                        {mode.preview}
                      </div>
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Post Action Section */}
          <div className="border border-gray-200 rounded-lg p-4 space-y-4">
            <h3 className="font-semibold text-gray-900">Post-Export Action</h3>
            <p className="text-xs text-gray-500">After exporting, automatically update the status of exported accounts</p>
            <select
              value={postAction}
              onChange={(e) => setPostAction(e.target.value as PostAction)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
            >
              <option value="none">None - Export only</option>
              <option value="mark_sold">Mark as SOLD</option>
              <option value="mark_check">Mark as CHECK</option>
              <option value="mark_remove">Mark as REMOVE</option>
            </select>

            {postAction === 'mark_sold' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-gray-200">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Customer Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                    placeholder="e.g., plati, ebay_buyer"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Date Sell <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={dateSell}
                    onChange={(e) => setDateSell(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                    required
                  />
                </div>
              </div>
            )}
          </div>

          {/* Buttons */}
          <div className="flex gap-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={handleClose}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 transition-colors font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading || matchingCount === 0}
              className="flex-1 px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium flex items-center justify-center gap-2"
            >
              <Download size={18} />
              {isLoading ? 'Exporting...' : `Export ${exportCount > 0 ? exportCount.toLocaleString() + ' ' : ''}Accounts`}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
