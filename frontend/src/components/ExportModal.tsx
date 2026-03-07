'use client'

import { useState, useMemo } from 'react'
import { X, Download, Loader, FileText } from 'lucide-react'
import toast from 'react-hot-toast'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { accountsApi, sellersApi, icloudTypesApi, customersApi, type ExportParams } from '@/lib/api'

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
    label: 'Full Info',
    desc: '----',
    preview: 'email----password----Q1----Q2----Q3----DOB----Created',
  },
  {
    value: 'for_sale',
    label: 'For Sale',
    desc: '---- + labels',
    preview: 'email----pass----Q1...Q3----DOB |||| (Email: ... | Pass: ...)',
  },
  {
    value: 'full_tab',
    label: 'Tab separated',
    desc: 'TSV',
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

  // Fetch data for dropdowns
  const { data: sellersData } = useQuery({
    queryKey: ['sellers'],
    queryFn: async () => { const r = await sellersApi.getAll(); return r.data },
    enabled: isOpen,
    staleTime: 60000,
  })

  const { data: icloudTypesData } = useQuery({
    queryKey: ['icloudTypes'],
    queryFn: async () => { const r = await icloudTypesApi.getAll(); return r.data },
    enabled: isOpen,
    staleTime: 60000,
  })

  const { data: customersData } = useQuery({
    queryKey: ['customers'],
    queryFn: async () => { const r = await customersApi.getAll(); return r.data },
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

      // Format each account
      const lines = accounts.map((acc) => formatAccount(acc, exportMode))
      const content = lines.join('\n')

      // Smart filename: customer + date + count
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url

      const today = new Date().toISOString().slice(0, 10)
      const count = accounts.length
      const custPart = customerName ? `${customerName.replace(/[^a-zA-Z0-9_-]/g, '_')}_` : ''
      const modePart = exportMode === 'for_sale' ? '_forsale' : exportMode === 'full_tab' ? '_tab' : ''
      a.download = `${custPart}${today}_${count}${modePart}.txt`

      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)

      toast.success(`Exported ${accounts.length} accounts`)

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
      <div className="bg-white rounded-xl shadow-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-100 px-5 py-3.5 flex items-center justify-between z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-primary-50 rounded-lg flex items-center justify-center">
              <Download className="w-4 h-4 text-primary-600" />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900">Export</h2>
              <p className="text-[11px] text-gray-400">Download accounts as text file</p>
            </div>
          </div>
          <button onClick={handleClose} className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Filters */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Filters</h3>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white"
              >
                <option value="">All Types</option>
                {icloudTypesData?.map((t: any) => <option key={t.id} value={t.name}>{t.name}</option>)}
              </select>
              <select
                value={filterSeller}
                onChange={(e) => setFilterSeller(e.target.value)}
                className="px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white"
              >
                <option value="">All Sellers</option>
                {sellersData?.map((s: any) => <option key={s.id} value={s.name}>{s.name}</option>)}
              </select>
              <select
                value={filterCheckLive}
                onChange={(e) => setFilterCheckLive(e.target.value)}
                className="px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white"
              >
                <option value="">All Live</option>
                <option value="LIVE">LIVE</option>
                <option value="DIE">DIE</option>
                <option value="UNLOCK">UNLOCK</option>
              </select>
              <select
                value={filterSoldStatus}
                onChange={(e) => setFilterSoldStatus(e.target.value)}
                className="px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white"
              >
                <option value="">All Sold</option>
                <option value="AVAILABLE">Available</option>
                <option value="SOLD">Sold</option>
                <option value="CHECK">Check</option>
                <option value="REMOVE">Remove</option>
              </select>
            </div>
          </div>

          {/* Match count pill */}
          <div className={`rounded-lg px-3 py-2 text-xs font-medium ${
            matchingCount > 0 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'
          }`}>
            {previewLoading ? (
              <span className="flex items-center gap-1.5"><Loader className="w-3 h-3 animate-spin" /> Counting...</span>
            ) : (
              <span>{matchingCount.toLocaleString()} account{matchingCount !== 1 ? 's' : ''} match</span>
            )}
            {!previewLoading && limit && parseInt(limit) > 0 && (
              <span className="ml-2 text-gray-500">
                (will export {Math.min(parseInt(limit), matchingCount).toLocaleString()})
              </span>
            )}
          </div>

          {/* Range & Limit */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Range</h3>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] text-gray-400 mb-0.5">ID From</label>
                <input type="number" value={idFrom} onChange={(e) => setIdFrom(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:ring-2 focus:ring-primary-500" placeholder="1" min="0" />
              </div>
              <div>
                <label className="block text-[10px] text-gray-400 mb-0.5">ID To</label>
                <input type="number" value={idTo} onChange={(e) => setIdTo(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:ring-2 focus:ring-primary-500" placeholder="100" min="0" />
              </div>
              <div>
                <label className="block text-[10px] text-gray-400 mb-0.5">Limit</label>
                <input type="number" value={limit} onChange={(e) => setLimit(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:ring-2 focus:ring-primary-500" placeholder="100" min="1" />
              </div>
            </div>
          </div>

          {/* Export Format - compact radio pills */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Format</h3>
            <div className="flex gap-2">
              {EXPORT_MODES.map((mode) => (
                <button
                  key={mode.value}
                  type="button"
                  onClick={() => setExportMode(mode.value)}
                  className={`flex-1 px-3 py-2 rounded-lg border text-xs font-medium transition ${
                    exportMode === mode.value
                      ? 'border-primary-400 bg-primary-50 text-primary-700 ring-1 ring-primary-200'
                      : 'border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  <div className="font-semibold">{mode.label}</div>
                  <div className="text-[10px] mt-0.5 opacity-70">{mode.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Post Action */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">After Export</h3>
            <div className="flex gap-1.5 flex-wrap">
              {[
                { value: 'none', label: 'None', color: 'gray' },
                { value: 'mark_sold', label: 'Mark SOLD', color: 'purple' },
                { value: 'mark_check', label: 'Mark CHECK', color: 'orange' },
                { value: 'mark_remove', label: 'Mark REMOVE', color: 'red' },
              ].map((action) => (
                <button
                  key={action.value}
                  type="button"
                  onClick={() => setPostAction(action.value as PostAction)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium border transition ${
                    postAction === action.value
                      ? action.color === 'gray' ? 'border-gray-400 bg-gray-100 text-gray-800'
                      : action.color === 'purple' ? 'border-purple-400 bg-purple-50 text-purple-700'
                      : action.color === 'orange' ? 'border-orange-400 bg-orange-50 text-orange-700'
                      : 'border-red-400 bg-red-50 text-red-700'
                      : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                  }`}
                >
                  {action.label}
                </button>
              ))}
            </div>

            {postAction === 'mark_sold' && (
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-100">
                <div>
                  <label className="block text-[10px] text-gray-400 mb-0.5">Customer *</label>
                  <div className="relative">
                    <input
                      type="text"
                      list="customer-list"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:ring-2 focus:ring-primary-500"
                      placeholder="Customer name"
                      required
                    />
                    <datalist id="customer-list">
                      {customersData?.map((c: any) => <option key={c.id} value={c.name} />)}
                    </datalist>
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] text-gray-400 mb-0.5">Date Sell *</label>
                  <input type="date" value={dateSell} onChange={(e) => setDateSell(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:ring-2 focus:ring-primary-500" required />
                </div>
              </div>
            )}
          </div>

          {/* Filename preview */}
          <div className="bg-gray-50 rounded-lg px-3 py-2 flex items-center gap-2">
            <FileText className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
            <span className="text-[11px] text-gray-500 font-mono truncate">
              {customerName ? `${customerName.replace(/[^a-zA-Z0-9_-]/g, '_')}_` : ''}
              {new Date().toISOString().slice(0, 10)}_{exportCount}
              {exportMode === 'for_sale' ? '_forsale' : exportMode === 'full_tab' ? '_tab' : ''}.txt
            </span>
          </div>

          {/* Action buttons */}
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={handleClose}
              className="flex-1 px-3 py-2 border border-gray-200 text-gray-600 rounded-lg hover:bg-gray-50 transition text-xs font-medium">
              Cancel
            </button>
            <button type="submit" disabled={isLoading || matchingCount === 0}
              className="flex-1 px-3 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 transition text-xs font-medium flex items-center justify-center gap-1.5">
              {isLoading ? (
                <><Loader className="w-3.5 h-3.5 animate-spin" /> Exporting...</>
              ) : (
                <><Download className="w-3.5 h-3.5" /> Export {exportCount > 0 ? `${exportCount.toLocaleString()} ` : ''}Accounts</>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
