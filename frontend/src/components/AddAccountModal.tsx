'use client'

import { useState, useCallback, useMemo } from 'react'
import { X, Plus, Clipboard, FileText, CheckCircle, Trash2, AlertTriangle } from 'lucide-react'
import toast from 'react-hot-toast'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { accountsApi, sellersApi, icloudTypesApi, customersApi } from '@/lib/api'

interface AddAccountModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
}

interface ParsedAccount {
  email: string
  password: string
  q1: string
  q2: string
  q3: string
  dob?: string
  country?: string
  [key: string]: string | undefined
}

interface ParseResult {
  accounts: ParsedAccount[]
  columns: string[]
  separator: string
  errors: string[]
}

function detectSeparator(line: string): string {
  if (line.includes('\t')) return '\t'
  if (line.includes('----')) return '----'
  if (line.includes(',')) return ','
  if (line.includes('|')) return '|'
  if (line.includes(';')) return ';'
  return ','
}

// Check if a value looks like a date (DOB) vs a security question answer
function looksLikeDate(val: string): boolean {
  if (!val || val.length < 6) return false
  const s = val.trim()
  // DD/MM/YYYY, MM/DD/YYYY, DD-MM-YYYY, DD.MM.YYYY
  if (/^\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}$/.test(s)) return true
  // YYYY-MM-DD, YYYY/MM/DD
  if (/^\d{4}[\/\-\.]\d{1,2}[\/\-\.]\d{1,2}$/.test(s)) return true
  // YYYYMMDD
  if (/^\d{8}$/.test(s)) return true
  // Month name: Jan 1 1990, January 1, 1990, 1 Jan 1990
  if (/^[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{2,4}$/i.test(s)) return true
  if (/^\d{1,2}\s+[A-Za-z]{3,9}\s+\d{2,4}$/i.test(s)) return true
  // Month/Year only: MM/YYYY
  if (/^\d{1,2}[\/\-]\d{4}$/.test(s)) return true
  return false
}

function parseInput(text: string): ParseResult {
  const lines = text.trim().split('\n').filter(l => l.trim())
  if (lines.length === 0) {
    return { accounts: [], columns: [], separator: ',', errors: [] }
  }

  const separator = detectSeparator(lines[0])
  const errors: string[] = []

  const splitLines = lines.map(line => {
    if (separator === '----') return line.split('----').map(s => s.trim())
    if (separator === '\t') return line.split('\t').map(s => s.trim())
    return line.split(separator).map(s => s.trim())
  })

  // Check header
  const firstParts = splitLines[0]
  const looksLikeHeader = firstParts.some(p =>
    /^(email|icloud|password|q1|q2|q3|dob|country|seller|type|status|check_?live|sold_?status|date_?buy|info1|customer)$/i.test(p)
  )

  let columns: string[] = []
  let dataLines = splitLines

  if (looksLikeHeader) {
    columns = firstParts.map(h => h.toLowerCase().trim())
    dataLines = splitLines.slice(1)
  } else {
    // Guess columns by count
    const colCount = firstParts.length
    const defaultCols = ['email', 'password', 'q1', 'q2', 'q3', 'dob', 'country']
    columns = defaultCols.slice(0, Math.min(colCount, defaultCols.length))
    for (let i = columns.length; i < colCount; i++) {
      columns.push(`col${i + 1}`)
    }

    // Smart DOB detection: scan data to find which column is actually DOB
    // Q1/Q2/Q3 are security question answers, they never look like dates
    // DOB always looks like a date. If DOB is misplaced, fix it.
    if (colCount >= 6 && dataLines.length > 0) {
      // Sample up to 5 data lines to detect date columns
      const sampleLines = dataLines.slice(0, Math.min(5, dataLines.length))
      // Check columns 2-5 (positions after email+password)
      const dateScores: number[] = []
      for (let col = 2; col < Math.min(colCount, 7); col++) {
        let dateCount = 0
        for (const line of sampleLines) {
          if (line[col] && looksLikeDate(line[col])) dateCount++
        }
        dateScores.push(dateCount)
      }

      // Find which position has the most date-like values
      const maxScore = Math.max(...dateScores)
      if (maxScore > 0) {
        const dateColOffset = dateScores.indexOf(maxScore) // relative to position 2
        const dateColIdx = dateColOffset + 2 // absolute index

        // Current DOB position in default order
        const currentDobIdx = columns.indexOf('dob')

        // If the date-like column is NOT where we put 'dob', rearrange
        if (currentDobIdx !== -1 && dateColIdx !== currentDobIdx) {
          // Rearrange: put 'dob' at the date position, shift q1/q2/q3 around
          const newCols = [...columns]
          // Remove dob from current position
          newCols.splice(currentDobIdx, 1)
          // Insert dob at the detected position
          newCols.splice(dateColIdx > currentDobIdx ? dateColIdx - 1 : dateColIdx, 0, 'dob')
          // Re-label: positions 2 onwards that aren't 'dob' should be q1,q2,q3
          let qNum = 1
          for (let i = 2; i < newCols.length; i++) {
            if (newCols[i] === 'dob') continue
            if (newCols[i] === 'country') continue
            if (newCols[i].startsWith('col')) continue
            newCols[i] = `q${qNum}`
            qNum++
          }
          columns = newCols
        }
      }
    }
  }

  const accounts: ParsedAccount[] = []
  dataLines.forEach((parts, idx) => {
    if (parts.length === 0 || (parts.length === 1 && parts[0] === '')) return

    // Pad if needed
    while (parts.length < columns.length) parts.push('')

    if (parts.length > columns.length) {
      errors.push(`Line ${looksLikeHeader ? idx + 2 : idx + 1}: ${parts.length} columns (expected ${columns.length}), extra ignored`)
    }

    const record: any = {}
    columns.forEach((col, i) => {
      record[col] = parts[i] || ''
    })

    // Normalize: support both 'email' and 'icloud' column names
    const email = record.email || record.icloud || ''
    if (!email) {
      errors.push(`Line ${looksLikeHeader ? idx + 2 : idx + 1}: missing email, skipped`)
      return
    }

    accounts.push({
      email,
      password: record.password || '',
      q1: record.q1 || '',
      q2: record.q2 || '',
      q3: record.q3 || '',
      dob: record.dob || undefined,
      country: record.country || undefined,
      ...record,
    })
  })

  return { accounts, columns, separator, errors }
}

export function AddAccountModal({ isOpen, onClose, onSuccess }: AddAccountModalProps) {
  const queryClient = useQueryClient()

  const [rawText, setRawText] = useState('')
  const [fileName, setFileName] = useState<string | null>(null)
  const [parseResult, setParseResult] = useState<ParseResult | null>(null)
  const [step, setStep] = useState<'input' | 'configure'>('input')
  const [isLoading, setIsLoading] = useState(false)

  // Optional settings to apply to ALL imported accounts
  const [bulkSeller, setBulkSeller] = useState('')
  const [bulkType, setBulkType] = useState('')
  const [bulkCheckLive, setBulkCheckLive] = useState('')
  const [bulkSoldStatus, setBulkSoldStatus] = useState('')
  const [bulkDateBuy, setBulkDateBuy] = useState(new Date().toISOString().split('T')[0])
  const [bulkWarrantyDate, setBulkWarrantyDate] = useState('')
  const [bulkCustomer, setBulkCustomer] = useState('')
  const [bulkCountry, setBulkCountry] = useState('')
  const [bulkInfo1, setBulkInfo1] = useState('')

  const { data: sellers = [] } = useQuery({
    queryKey: ['sellers'],
    queryFn: async () => {
      const res = await sellersApi.getAll()
      return res.data
    },
    enabled: isOpen,
  })

  const { data: icloudTypes = [] } = useQuery({
    queryKey: ['icloudTypes'],
    queryFn: async () => {
      const res = await icloudTypesApi.getAll()
      return res.data
    },
    enabled: isOpen,
  })

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: async () => {
      const res = await customersApi.getAll()
      return res.data
    },
    enabled: isOpen,
  })

  const resetAll = useCallback(() => {
    setRawText('')
    setFileName(null)
    setParseResult(null)
    setStep('input')
    setIsLoading(false)
    setBulkSeller('')
    setBulkType('')
    setBulkCheckLive('')
    setBulkSoldStatus('')
    setBulkDateBuy(new Date().toISOString().split('T')[0])
    setBulkWarrantyDate('')
    setBulkCustomer('')
    setBulkCountry('')
    setBulkInfo1('')
  }, [])

  const handleClose = useCallback(() => {
    resetAll()
    onClose()
  }, [resetAll, onClose])

  const handleFileUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    const reader = new FileReader()
    reader.onload = (ev) => setRawText(ev.target?.result as string)
    reader.readAsText(file)
    e.target.value = ''
  }, [])

  const handlePasteFromClipboard = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (text) {
        setRawText(text)
        toast.success('Pasted from clipboard')
      } else {
        toast.error('Clipboard is empty')
      }
    } catch {
      toast.error('Cannot access clipboard')
    }
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const file = e.dataTransfer.files?.[0]
    if (file) {
      setFileName(file.name)
      const reader = new FileReader()
      reader.onload = (ev) => setRawText(ev.target?.result as string)
      reader.readAsText(file)
    }
  }, [])

  const handleProceed = useCallback(() => {
    if (!rawText.trim()) {
      toast.error('Paste data or upload a file first')
      return
    }
    const result = parseInput(rawText)
    if (result.accounts.length === 0) {
      toast.error('No valid accounts found')
      return
    }
    setParseResult(result)
    setStep('configure')
  }, [rawText])

  const previewData = useMemo(() => {
    if (!parseResult) return []
    return parseResult.accounts.slice(0, 5)
  }, [parseResult])

  const handleSubmit = useCallback(async () => {
    if (!parseResult || parseResult.accounts.length === 0) {
      toast.error('No data to import')
      return
    }

    setIsLoading(true)
    try {
      const accounts = parseResult.accounts.map(acc => {
        const item: any = {
          email: acc.email,
          password: acc.password,
          q1: acc.q1,
          q2: acc.q2,
          q3: acc.q3,
        }
        if (acc.dob) item.dob = acc.dob
        if (acc.country) item.country = acc.country
        if (acc.seller) item.seller = acc.seller
        if (acc.type || acc.icloudtype) item.type = acc.type || acc.icloudtype
        if (acc.customer) item.customer = acc.customer
        if (acc.info1) item.info1 = acc.info1
        if (acc.info2) item.info2 = acc.info2
        if (acc.info3) item.info3 = acc.info3
        if (acc.garciaeric) item.garciaEric = acc.garciaeric
        if (acc.aftercheck) item.afterCheck = acc.aftercheck
        if (acc.date_buy || acc.datebuy) item.dateBuy = acc.date_buy || acc.datebuy
        if (acc.date_sell || acc.datesell) item.dateSell = acc.date_sell || acc.datesell
        if (acc.warranty_date || acc.warrantydate) item.warrantyDate = acc.warranty_date || acc.warrantydate
        if (acc.created) item.created = acc.created
        if (acc.date_change || acc.datechange) item.dateChange = acc.date_change || acc.datechange
        if (acc.status || acc.checklive || acc.check_live) {
          item.checkLive = (acc.status || acc.checklive || acc.check_live || '').toUpperCase()
        }
        if (acc.sold_status || acc.soldstatus) {
          item.soldStatus = (acc.sold_status || acc.soldstatus || '').toUpperCase()
        }

        // Apply bulk overrides
        if (bulkSeller) item.seller = bulkSeller
        if (bulkType) item.type = bulkType
        if (bulkCheckLive) item.checkLive = bulkCheckLive
        if (bulkSoldStatus) item.soldStatus = bulkSoldStatus
        if (bulkDateBuy) item.dateBuy = bulkDateBuy
        if (bulkWarrantyDate) item.warrantyDate = bulkWarrantyDate
        if (bulkCustomer && !item.customer) item.customer = bulkCustomer
        if (bulkCountry && !item.country) item.country = bulkCountry
        if (bulkInfo1 && !item.info1) item.info1 = bulkInfo1

        return item
      })

      const result = await accountsApi.bulkCreate(accounts)
      const { created, skipped } = result.data
      toast.success(`Created ${created} accounts${skipped > 0 ? ` (${skipped} skipped)` : ''}`)

      queryClient.invalidateQueries({ queryKey: ['accounts'] })
      queryClient.invalidateQueries({ queryKey: ['stats'] })
      queryClient.invalidateQueries({ queryKey: ['sellers'] })
      queryClient.invalidateQueries({ queryKey: ['icloudTypes'] })
      onSuccess()
      handleClose()
    } catch (error: any) {
      const msg = error.response?.data?.message || error.message || 'Import failed'
      toast.error(typeof msg === 'string' ? msg : JSON.stringify(msg))
    } finally {
      setIsLoading(false)
    }
  }, [parseResult, bulkSeller, bulkType, bulkCheckLive, bulkSoldStatus, bulkDateBuy, bulkWarrantyDate, bulkCustomer, bulkCountry, bulkInfo1, queryClient, onSuccess, handleClose])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between z-10">
          <div className="flex items-center gap-3">
            <Plus className="w-5 h-5 text-green-600" />
            <div>
              <h2 className="text-xl font-bold text-gray-900">Import Accounts</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                {step === 'input' ? 'Step 1: Paste or upload data' : 'Step 2: Review & import'}
              </p>
            </div>
          </div>
          <button onClick={handleClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X size={24} />
          </button>
        </div>

        <div className="p-6">
          {/* ===================== STEP 1: INPUT ===================== */}
          {step === 'input' && (
            <div className="space-y-4">
              {/* Quick actions */}
              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={handlePasteFromClipboard}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition text-sm font-medium"
                >
                  <Clipboard className="w-4 h-4" />
                  Paste from Clipboard
                </button>
                <label className="flex items-center gap-2 px-4 py-2 bg-gray-50 text-gray-700 rounded-lg hover:bg-gray-100 transition text-sm font-medium cursor-pointer">
                  <FileText className="w-4 h-4" />
                  Upload CSV / TXT
                  <input
                    type="file"
                    accept=".csv,.txt,.tsv"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>

              {fileName && (
                <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                  <CheckCircle className="w-4 h-4 text-green-600" />
                  <span className="text-sm text-green-800 font-medium">{fileName}</span>
                  <button onClick={() => { setFileName(null); setRawText('') }} className="ml-auto text-green-600 hover:text-green-800">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Textarea / Drop Zone */}
              <div
                onDrop={handleDrop}
                onDragOver={(e) => { e.preventDefault(); e.stopPropagation() }}
              >
                <textarea
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  className="w-full px-4 py-3 border-2 border-dashed border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 font-mono text-sm resize-none"
                  rows={12}
                  placeholder={`Paste or drag & drop account data here...

Supported formats (auto-detected):

With headers (CSV):
email,password,q1,q2,q3,dob,country,seller,type
user@icloud.com,pass123,A1,A2,A3,1990-01-01,US,SellerA,TypeX

Without headers (---- separator):
user@icloud.com----pass123----A1----A2----A3----1990-01-01

Tab-separated:
user@icloud.com\tpass123\tA1\tA2\tA3\t1990-01-01

Column order (no header): email, password, q1, q2, q3, dob, country`}
                />
              </div>

              {rawText && (
                <div className="text-sm text-gray-500">
                  {rawText.trim().split('\n').filter(l => l.trim()).length} lines detected
                </div>
              )}

              {/* Buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={handleProceed}
                  disabled={!rawText.trim()}
                  className="flex-1 px-4 py-2.5 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition font-medium"
                >
                  Next: Review
                </button>
              </div>
            </div>
          )}

          {/* ===================== STEP 2: CONFIGURE ===================== */}
          {step === 'configure' && parseResult && (
            <div className="space-y-5">
              <button
                onClick={() => setStep('input')}
                className="text-sm text-blue-600 hover:text-blue-800 font-medium"
              >
                ← Back to input
              </button>

              {/* Summary */}
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-1">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                  <span className="text-sm font-semibold text-green-800">
                    {parseResult.accounts.length} accounts parsed
                  </span>
                </div>
                <p className="text-xs text-green-700 ml-7">
                  Detected columns: {parseResult.columns.join(', ')} | Separator: {
                    parseResult.separator === '\t' ? 'Tab' :
                    parseResult.separator === '----' ? '----' :
                    parseResult.separator
                  }
                </p>
              </div>

              {/* Bulk settings — apply to all */}
              <div>
                <h4 className="text-sm font-semibold text-gray-700 mb-3">
                  Apply to all imported accounts (optional)
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Seller</label>
                    <select
                      value={bulkSeller}
                      onChange={(e) => setBulkSeller(e.target.value)}
                      className="w-full px-2 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                    >
                      <option value="">From data</option>
                      {sellers.map((s: any) => (
                        <option key={s.id} value={s.name}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Type</label>
                    <select
                      value={bulkType}
                      onChange={(e) => setBulkType(e.target.value)}
                      className="w-full px-2 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                    >
                      <option value="">From data</option>
                      {icloudTypes.map((t: any) => (
                        <option key={t.id} value={t.name}>{t.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Date Buy</label>
                    <input
                      type="date"
                      value={bulkDateBuy}
                      onChange={(e) => setBulkDateBuy(e.target.value)}
                      className="w-full px-2 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Warranty Date</label>
                    <input
                      type="date"
                      value={bulkWarrantyDate}
                      onChange={(e) => setBulkWarrantyDate(e.target.value)}
                      className="w-full px-2 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Check Live</label>
                    <select
                      value={bulkCheckLive}
                      onChange={(e) => setBulkCheckLive(e.target.value)}
                      className="w-full px-2 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                    >
                      <option value="">Default (LIVE)</option>
                      <option value="LIVE">LIVE</option>
                      <option value="DIE">DIE</option>
                      <option value="UNLOCK">UNLOCK</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Sold Status</label>
                    <select
                      value={bulkSoldStatus}
                      onChange={(e) => setBulkSoldStatus(e.target.value)}
                      className="w-full px-2 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                    >
                      <option value="">Default (AVAILABLE)</option>
                      <option value="AVAILABLE">AVAILABLE</option>
                      <option value="SOLD">SOLD</option>
                      <option value="CHECK">CHECK</option>
                      <option value="REMOVE">REMOVE</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Customer</label>
                    <input
                      type="text"
                      list="customer-add-list"
                      value={bulkCustomer}
                      onChange={(e) => setBulkCustomer(e.target.value)}
                      placeholder="Customer name"
                      className="w-full px-2 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                    />
                    <datalist id="customer-add-list">
                      {customers.map((c: any) => <option key={c.id} value={c.name} />)}
                    </datalist>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Country</label>
                    <input
                      type="text"
                      value={bulkCountry}
                      onChange={(e) => setBulkCountry(e.target.value)}
                      placeholder="e.g. US, VN"
                      className="w-full px-2 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Info1</label>
                    <input
                      type="text"
                      value={bulkInfo1}
                      onChange={(e) => setBulkInfo1(e.target.value)}
                      placeholder="Extra info"
                      className="w-full px-2 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                    />
                  </div>
                </div>
              </div>

              {/* Preview table */}
              <div>
                <h4 className="text-sm font-semibold text-gray-700 mb-2">
                  Preview (first {Math.min(5, parseResult.accounts.length)} of {parseResult.accounts.length})
                </h4>
                <div className="overflow-x-auto border border-gray-200 rounded-lg">
                  <table className="w-full text-xs">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-3 py-2 text-left font-semibold text-gray-600">#</th>
                        {parseResult.columns.slice(0, 7).map((col, i) => (
                          <th key={i} className="px-3 py-2 text-left font-semibold text-gray-600">{col}</th>
                        ))}
                        {parseResult.columns.length > 7 && (
                          <th className="px-3 py-2 text-left font-semibold text-gray-600">...</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {previewData.map((acc, idx) => (
                        <tr key={idx} className="hover:bg-gray-50">
                          <td className="px-3 py-2 text-gray-400 font-mono">{idx + 1}</td>
                          {parseResult.columns.slice(0, 7).map((col, i) => (
                            <td key={i} className="px-3 py-2 font-mono text-gray-700 max-w-[180px] truncate">
                              {(acc as any)[col] || ''}
                            </td>
                          ))}
                          {parseResult.columns.length > 7 && (
                            <td className="px-3 py-2 text-gray-400">...</td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Errors/warnings */}
              {parseResult.errors.length > 0 && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <AlertTriangle className="w-4 h-4 text-yellow-600" />
                    <span className="text-sm font-semibold text-yellow-800">Warnings</span>
                  </div>
                  <ul className="text-xs text-yellow-700 space-y-0.5 ml-6">
                    {parseResult.errors.slice(0, 5).map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                    {parseResult.errors.length > 5 && (
                      <li>...and {parseResult.errors.length - 5} more</li>
                    )}
                  </ul>
                </div>
              )}

              {/* Action buttons */}
              <div className="flex gap-3 pt-2 border-t border-gray-200">
                <button
                  type="button"
                  onClick={handleClose}
                  className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={isLoading}
                  className="flex-1 px-4 py-2.5 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition font-medium flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Importing...
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      Import {parseResult.accounts.length} Accounts
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
