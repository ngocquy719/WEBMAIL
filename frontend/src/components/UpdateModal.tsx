'use client'

import { useState, useCallback, useEffect, useMemo } from 'react'
import { X, Upload, FileText, Clipboard, AlertTriangle, CheckCircle, Trash2, Edit3, HelpCircle, Mail } from 'lucide-react'
import toast from 'react-hot-toast'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { accountsApi, sellersApi, icloudTypesApi, type BatchUpdateParams, type CheckLive, type SoldStatus } from '@/lib/api'

interface UpdateModalProps {
  isOpen: boolean
  onClose: () => void
  selectedIds: number[]
}

type UpdateMode = 'live_die' | 'full_data' | 'custom' | 'email_list'
type DetectedMode = UpdateMode | 'unknown'

interface ParsedRecord {
  email: string
  [key: string]: string
}

interface ParseResult {
  records: ParsedRecord[]
  detectedMode: DetectedMode
  separator: string
  columns: string[]
  errors: string[]
}

// Detect separator from text
function detectSeparator(line: string): string {
  if (line.includes('\t')) return '\t'
  if (line.includes('----')) return '----'
  if (line.includes(',')) return ','
  if (line.includes('|')) return '|'
  if (line.includes(';')) return ';'
  return ','
}

// Normalize column name aliases to standard names
function normalizeColumnName(col: string): string {
  const c = col.toLowerCase().trim()
  const aliases: Record<string, string> = {
    'icloud': 'email',
    'mail': 'email',
    'e-mail': 'email',
    'status': 'checklive',
    'check_live': 'checklive',
    'sold_status': 'soldstatus',
    'icloud_type': 'icloudtype',
    'type': 'icloudtype',
    'date_buy': 'datebuy',
    'date_sell': 'datesell',
    'warranty_date': 'warrantydate',
    'garcia_eric': 'garciaeric',
    'after_check': 'aftercheck',
    'date_change': 'datechange',
    'day_of_birth': 'dob',
    'dayofbirth': 'dob',
    'birthday': 'dob',
    'birth_day': 'dob',
    'ngaysinh': 'dob',
    'ngay_sinh': 'dob',
    'ngaytao': 'created',
    'ngay_tao': 'created',
  }
  return aliases[c] || c
}

// Check if a value looks like a date (DOB) vs a security question answer
function looksLikeDate(val: string): boolean {
  if (!val || val.length < 6) return false
  const s = val.trim()
  if (/^\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}$/.test(s)) return true
  if (/^\d{4}[\/\-\.]\d{1,2}[\/\-\.]\d{1,2}$/.test(s)) return true
  if (/^\d{8}$/.test(s)) return true
  if (/^[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{2,4}$/i.test(s)) return true
  if (/^\d{1,2}\s+[A-Za-z]{3,9}\s+\d{2,4}$/i.test(s)) return true
  if (/^\d{1,2}[\/\-]\d{4}$/.test(s)) return true
  return false
}

// Known header keywords
const KNOWN_HEADERS = /^(id|email|icloud|mail|e-mail|password|q1|q2|q3|dob|day.?of.?birth|birth.?day|birthday|status|check_?live|sold_?status|country|seller|type|icloud_?type|customer|date_?buy|date_?sell|warranty_?date|info1|info2|info3|garcia_?eric|after_?check|created|date_?change|ngay.?tao|ngay.?sinh)$/i

// Parse input text into records
function parseInputText(text: string): ParseResult {
  const lines = text.trim().split('\n').filter(l => l.trim())
  if (lines.length === 0) {
    return { records: [], detectedMode: 'unknown', separator: ',', columns: [], errors: [] }
  }

  const separator = detectSeparator(lines[0])
  const errors: string[] = []

  // Split all lines
  const splitLines = lines.map(line => {
    if (separator === '----') return line.split('----').map(s => s.trim())
    if (separator === '\t') return line.split('\t').map(s => s.trim())
    return line.split(separator).map(s => s.trim())
  })

  // Remove trailing empty columns (Sheets often adds extra tabs)
  const trimTrailing = (parts: string[]) => {
    while (parts.length > 0 && parts[parts.length - 1] === '') parts.pop()
    return parts
  }

  // Check if first line is header
  const firstLineParts = splitLines[0]
  const looksLikeHeader = firstLineParts.some(p => KNOWN_HEADERS.test(p))

  let columns: string[] = []
  let dataLines = splitLines

  if (looksLikeHeader) {
    // Use trimmed header to determine real column count
    columns = trimTrailing([...firstLineParts]).map(h => normalizeColumnName(h))
    dataLines = splitLines.slice(1)
  }

  // Try to detect mode
  let detectedMode: DetectedMode = 'unknown'

  if (columns.length === 0) {
    // No header — detect by content pattern
    const sampleLine = trimTrailing([...splitLines[0]])

    // Check if it's email-list format: each line is just one email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    const allSingleEmails = splitLines.every(parts => {
      const trimmed = trimTrailing([...parts])
      return trimmed.length === 1 && emailRegex.test(trimmed[0])
    })
    if (allSingleEmails) {
      detectedMode = 'email_list'
      columns = ['email']
    }

    // Check if it's live/die format: email, STATUS [, password]
    if (detectedMode === 'unknown' && sampleLine.length >= 2 && sampleLine.length <= 3) {
      const possibleStatus = sampleLine[1].toUpperCase()
      if (['LIVE', 'DIE', 'UNLOCK'].includes(possibleStatus)) {
        detectedMode = 'live_die'
        columns = sampleLine.length === 3 ? ['email', 'status', 'password'] : ['email', 'status']
      }
    }

    // Check if it's full data format (many columns)
    if (detectedMode === 'unknown' && sampleLine.length >= 4) {
      detectedMode = 'full_data'
      // Guess columns based on count — full order matching typical Sheets export
      const guessColumns = ['email', 'password', 'q1', 'q2', 'q3', 'dob', 'country', 'seller', 'icloudtype', 'checklive', 'soldstatus', 'customer', 'datebuy', 'datesell', 'warrantydate', 'info1', 'info2', 'info3', 'garciaeric', 'aftercheck', 'created', 'datechange']
      columns = guessColumns.slice(0, sampleLine.length)

      // Smart DOB detection: Q1/Q2/Q3 never look like dates, DOB always does
      if (sampleLine.length >= 6) {
        const sampleRows = dataLines.slice(0, Math.min(5, dataLines.length))
        const dateScores: number[] = []
        for (let col = 2; col < Math.min(sampleLine.length, 7); col++) {
          let dateCount = 0
          for (const row of sampleRows) {
            if (row[col] && looksLikeDate(row[col])) dateCount++
          }
          dateScores.push(dateCount)
        }
        const maxScore = Math.max(...dateScores)
        if (maxScore > 0) {
          const dateColIdx = dateScores.indexOf(maxScore) + 2
          const currentDobIdx = columns.indexOf('dob')
          if (currentDobIdx !== -1 && dateColIdx !== currentDobIdx) {
            const newCols = [...columns]
            newCols.splice(currentDobIdx, 1)
            newCols.splice(dateColIdx > currentDobIdx ? dateColIdx - 1 : dateColIdx, 0, 'dob')
            let qNum = 1
            for (let i = 2; i < newCols.length; i++) {
              if (['dob', 'country'].includes(newCols[i]) || newCols[i].startsWith('col')) continue
              if (['q1', 'q2', 'q3'].includes(newCols[i])) { newCols[i] = `q${qNum}`; qNum++ }
            }
            columns = newCols
          }
        }
      }
    }

    // 2 columns that aren't status → probably email + password
    if (detectedMode === 'unknown' && sampleLine.length === 2) {
      const maybeStatus = sampleLine[1].toUpperCase()
      if (!['LIVE', 'DIE', 'UNLOCK'].includes(maybeStatus)) {
        detectedMode = 'full_data'
        columns = ['email', 'password']
      }
    }
  } else {
    // Has header — detect mode from columns
    const hasStatusCol = columns.some(c => ['status', 'checklive'].includes(c))
    const hasQ1Col = columns.includes('q1')

    if (hasStatusCol && !hasQ1Col && columns.length <= 3) {
      detectedMode = 'live_die'
    } else if (columns.length >= 3) {
      detectedMode = 'full_data'
    }
  }

  // Build records
  const records: ParsedRecord[] = []
  dataLines.forEach((parts, idx) => {
    // Skip completely empty rows
    if (parts.length === 0 || parts.every(p => p === '')) return

    if (columns.length > 0 && parts.length < columns.length) {
      // Pad with empty strings (don't warn for minor differences)
      while (parts.length < columns.length) parts.push('')
    }

    const record: ParsedRecord = { email: '' }
    if (columns.length > 0) {
      columns.forEach((col, i) => {
        record[col] = parts[i] || ''
      })
      // Normalize email column
      if (!record.email && record.icloud) {
        record.email = record.icloud
      }
    }
    if (record.email) {
      records.push(record)
    }
  })

  return { records, detectedMode, separator, columns, errors }
}

export function UpdateModal({ isOpen, onClose, selectedIds }: UpdateModalProps) {
  const queryClient = useQueryClient()

  // Step tracking
  const [step, setStep] = useState<'input' | 'configure'>('input')

  // Input state
  const [rawText, setRawText] = useState('')
  const [fileName, setFileName] = useState<string | null>(null)

  // Mode state
  const [mode, setMode] = useState<UpdateMode>('live_die')
  const [autoDetected, setAutoDetected] = useState<DetectedMode>('unknown')

  // Parsed data
  const [parseResult, setParseResult] = useState<ParseResult | null>(null)

  // Live/Die options
  const [autoDieOthers, setAutoDieOthers] = useState(false)

  // Custom mode options (no paste needed)
  const [customPassword, setCustomPassword] = useState<string>('')
  const [customQ1, setCustomQ1] = useState<string>('')
  const [customQ2, setCustomQ2] = useState<string>('')
  const [customQ3, setCustomQ3] = useState<string>('')
  const [customDob, setCustomDob] = useState<string>('')
  const [customCountry, setCustomCountry] = useState<string>('')
  const [customCheckLive, setCustomCheckLive] = useState<string>('')
  const [customSoldStatus, setCustomSoldStatus] = useState<string>('')
  const [customSeller, setCustomSeller] = useState<string>('')
  const [customType, setCustomType] = useState<string>('')
  const [customCustomer, setCustomCustomer] = useState<string>('')
  const [customWarrantyDate, setCustomWarrantyDate] = useState<string>('')
  const [customDateBuy, setCustomDateBuy] = useState<string>('')
  const [customDateSell, setCustomDateSell] = useState<string>('')
  const [customInfo1, setCustomInfo1] = useState<string>('')
  const [customInfo2, setCustomInfo2] = useState<string>('')
  const [customInfo3, setCustomInfo3] = useState<string>('')

  // Fetch sellers & types for custom mode dropdowns
  const { data: sellersData = [] } = useQuery({
    queryKey: ['sellers'],
    queryFn: async () => { const res = await sellersApi.getAll(); return res.data },
    staleTime: 60000,
    enabled: isOpen,
  })
  const { data: typesData = [] } = useQuery({
    queryKey: ['icloudTypes'],
    queryFn: async () => { const res = await icloudTypesApi.getAll(); return res.data },
    staleTime: 60000,
    enabled: isOpen,
  })

  // Email list mode: email text for pasting
  const [emailListText, setEmailListText] = useState('')
  const [emailListEmails, setEmailListEmails] = useState<string[]>([])

  // Format guide toggle
  const [showFormatGuide, setShowFormatGuide] = useState(false)

  // Loading
  const [isLoading, setIsLoading] = useState(false)

  // Reset everything
  const resetAll = useCallback(() => {
    setStep('input')
    setRawText('')
    setFileName(null)
    setMode('live_die')
    setAutoDetected('unknown')
    setParseResult(null)
    setAutoDieOthers(false)
    setCustomPassword('')
    setCustomQ1('')
    setCustomQ2('')
    setCustomQ3('')
    setCustomDob('')
    setCustomCountry('')
    setCustomCheckLive('')
    setCustomSoldStatus('')
    setCustomSeller('')
    setCustomType('')
    setCustomCustomer('')
    setCustomWarrantyDate('')
    setCustomDateBuy('')
    setCustomDateSell('')
    setCustomInfo1('')
    setCustomInfo2('')
    setCustomInfo3('')
    setEmailListText('')
    setEmailListEmails([])
    setShowFormatGuide(false)
    setIsLoading(false)
  }, [])

  const handleClose = useCallback(() => {
    resetAll()
    onClose()
  }, [resetAll, onClose])

  // Handle file upload
  const handleFileUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    const reader = new FileReader()
    reader.onload = (ev) => {
      const text = ev.target?.result as string
      setRawText(text)
    }
    reader.readAsText(file)
    // Reset file input
    e.target.value = ''
  }, [])

  // Handle paste from clipboard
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

  // Handle drag and drop
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const file = e.dataTransfer.files?.[0]
    if (file) {
      setFileName(file.name)
      const reader = new FileReader()
      reader.onload = (ev) => {
        const text = ev.target?.result as string
        setRawText(text)
      }
      reader.readAsText(file)
    }
  }, [])

  // Proceed to configure step
  const handleProceed = useCallback(() => {
    if (!rawText.trim()) {
      toast.error('Please paste data or upload a file first')
      return
    }

    const result = parseInputText(rawText)
    if (result.records.length === 0) {
      toast.error('No valid records found in the data')
      return
    }

    setParseResult(result)
    if (result.detectedMode === 'email_list') {
      // Extract emails for email_list mode
      const emails = result.records.map(r => r.email).filter(e => e)
      setEmailListEmails(emails)
      setEmailListText(emails.join('\n'))
      setMode('email_list')
      setAutoDetected('email_list')
    } else if (result.detectedMode !== 'unknown') {
      setMode(result.detectedMode)
      setAutoDetected(result.detectedMode)
    } else {
      setAutoDetected('unknown')
    }
    setStep('configure')
  }, [rawText])

  // Preview data based on mode
  const previewData = useMemo(() => {
    if (!parseResult) return []
    return parseResult.records.slice(0, 5)
  }, [parseResult])

  // Count stats for live/die
  const liveDieStats = useMemo(() => {
    if (!parseResult || mode !== 'live_die') return null
    const stats = { LIVE: 0, DIE: 0, UNLOCK: 0, total: parseResult.records.length }
    parseResult.records.forEach(r => {
      const status = (r.checklive || r.status || '').toUpperCase()
      if (status === 'LIVE') stats.LIVE++
      else if (status === 'DIE') stats.DIE++
      else if (status === 'UNLOCK') stats.UNLOCK++
    })
    return stats
  }, [parseResult, mode])

  // Submit update
  const handleSubmit = useCallback(async () => {
    if (mode !== 'email_list' && mode !== 'custom') {
      if (!parseResult || parseResult.records.length === 0) {
        toast.error('No data to update')
        return
      }
    }

    setIsLoading(true)
    try {
      if (mode === 'live_die') {
        const liveDieUpdates = parseResult!.records.map(r => ({
          email: r.email || '',
          status: (r.checklive || r.status || 'LIVE').toUpperCase() as CheckLive,
          password: r.password || undefined,
        })).filter(r => r.email && ['LIVE', 'DIE', 'UNLOCK'].includes(r.status))

        if (liveDieUpdates.length === 0) {
          toast.error('No valid live/die records found')
          return
        }

        const params: BatchUpdateParams = {
          mode: 'live_die',
          liveDieUpdates,
        }

        const result = await accountsApi.batchUpdate(params)
        toast.success(`Updated ${result.data.updated} accounts (${result.data.notFound} not found)`)
      } else if (mode === 'full_data') {
        const fullDataUpdates = parseResult!.records.map(r => {
          const update: any = { email: r.email || '' }
          if (r.password) update.password = r.password
          if (r.q1) update.q1 = r.q1
          if (r.q2) update.q2 = r.q2
          if (r.q3) update.q3 = r.q3
          if (r.dob) update.dob = r.dob
          if (r.country) update.country = r.country
          if (r.seller) update.seller = r.seller
          if (r.icloudtype) update.icloudType = r.icloudtype
          if (r.customer) update.customer = r.customer
          if (r.datebuy) update.dateBuy = r.datebuy
          if (r.datesell) update.dateSell = r.datesell
          if (r.warrantydate) update.warrantyDate = r.warrantydate
          if (r.info1) update.info1 = r.info1
          if (r.info2) update.info2 = r.info2
          if (r.info3) update.info3 = r.info3
          if (r.garciaeric) update.garciaEric = r.garciaeric
          if (r.aftercheck) update.afterCheck = r.aftercheck
          if (r.created) update.created = r.created
          if (r.datechange) update.dateChange = r.datechange
          if (r.checklive) update.checkLive = r.checklive.toUpperCase()
          if (r.soldstatus) update.soldStatus = r.soldstatus.toUpperCase()
          return update
        }).filter(r => r.email)

        if (fullDataUpdates.length === 0) {
          toast.error('No valid records found')
          return
        }

        const params: BatchUpdateParams = {
          mode: 'full_data',
          fullDataUpdates,
        }

        const result = await accountsApi.batchUpdate(params)
        toast.success(`Updated ${result.data.updated} accounts (${result.data.notFound} not found)`)
      } else if (mode === 'custom') {
        if (selectedIds.length === 0) {
          toast.error('Select accounts from the table first')
          return
        }

        const customUpdate: any = { ids: selectedIds }
        if (customPassword) customUpdate.password = customPassword
        if (customQ1) customUpdate.q1 = customQ1
        if (customQ2) customUpdate.q2 = customQ2
        if (customQ3) customUpdate.q3 = customQ3
        if (customDob) customUpdate.dob = customDob
        if (customCountry) customUpdate.country = customCountry
        if (customCheckLive) customUpdate.checkLive = customCheckLive
        if (customSoldStatus) customUpdate.soldStatus = customSoldStatus
        if (customSeller) customUpdate.seller = customSeller
        if (customType) customUpdate.icloudType = customType
        if (customCustomer) customUpdate.customer = customCustomer
        if (customWarrantyDate) customUpdate.warrantyDate = customWarrantyDate
        if (customDateBuy) customUpdate.dateBuy = customDateBuy
        if (customDateSell) customUpdate.dateSell = customDateSell
        if (customInfo1) customUpdate.info1 = customInfo1
        if (customInfo2) customUpdate.info2 = customInfo2
        if (customInfo3) customUpdate.info3 = customInfo3

        // Check at least one field is set
        const hasAnyField = customPassword || customQ1 || customQ2 || customQ3 ||
          customDob || customCountry || customCheckLive || customSoldStatus || customSeller || customType ||
          customCustomer || customWarrantyDate || customDateBuy || customDateSell ||
          customInfo1 || customInfo2 || customInfo3
        if (!hasAnyField) {
          toast.error('Choose at least one field to update')
          return
        }

        const params: BatchUpdateParams = {
          mode: 'custom',
          customUpdate,
        }

        const result = await accountsApi.batchUpdate(params)
        toast.success(`Updated ${result.data.updated} accounts`)
      } else if (mode === 'email_list') {
        if (emailListEmails.length === 0) {
          toast.error('No emails in the list')
          return
        }

        const emailListUpdate: any = { emails: emailListEmails }
        if (customPassword) emailListUpdate.password = customPassword
        if (customQ1) emailListUpdate.q1 = customQ1
        if (customQ2) emailListUpdate.q2 = customQ2
        if (customQ3) emailListUpdate.q3 = customQ3
        if (customDob) emailListUpdate.dob = customDob
        if (customCountry) emailListUpdate.country = customCountry
        if (customCheckLive) emailListUpdate.checkLive = customCheckLive
        if (customSoldStatus) emailListUpdate.soldStatus = customSoldStatus
        if (customSeller) emailListUpdate.seller = customSeller
        if (customType) emailListUpdate.icloudType = customType
        if (customCustomer) emailListUpdate.customer = customCustomer
        if (customWarrantyDate) emailListUpdate.warrantyDate = customWarrantyDate
        if (customDateBuy) emailListUpdate.dateBuy = customDateBuy
        if (customDateSell) emailListUpdate.dateSell = customDateSell
        if (customInfo1) emailListUpdate.info1 = customInfo1
        if (customInfo2) emailListUpdate.info2 = customInfo2
        if (customInfo3) emailListUpdate.info3 = customInfo3

        const hasAnyField = customPassword || customQ1 || customQ2 || customQ3 ||
          customDob || customCountry || customCheckLive || customSoldStatus || customSeller || customType ||
          customCustomer || customWarrantyDate || customDateBuy || customDateSell ||
          customInfo1 || customInfo2 || customInfo3
        if (!hasAnyField) {
          toast.error('Choose at least one field to update')
          return
        }

        const params: BatchUpdateParams = {
          mode: 'email_list',
          emailListUpdate,
        }

        const result = await accountsApi.batchUpdate(params)
        toast.success(`Updated ${result.data.updated} accounts (${result.data.notFound} not found)`)
      }

      queryClient.invalidateQueries({ queryKey: ['accounts'] })
      queryClient.invalidateQueries({ queryKey: ['stats'] })
      queryClient.invalidateQueries({ queryKey: ['sellers'] })
      queryClient.invalidateQueries({ queryKey: ['icloudTypes'] })
      handleClose()
    } catch (error: any) {
      const msg = error.response?.data?.message || error.message || 'Update failed'
      toast.error(typeof msg === 'string' ? msg : JSON.stringify(msg))
    } finally {
      setIsLoading(false)
    }
  }, [parseResult, mode, selectedIds, emailListEmails, customPassword, customQ1, customQ2, customQ3, customDob, customCountry, customCheckLive, customSoldStatus, customSeller, customType, customCustomer, customWarrantyDate, customDateBuy, customDateSell, customInfo1, customInfo2, customInfo3, queryClient, handleClose])

  if (!isOpen) return null

  const modeLabels: Record<UpdateMode, string> = {
    live_die: 'Live / Die',
    full_data: 'Full Data',
    custom: 'Custom (Selected)',
    email_list: 'Email List',
  }

  const modeDescriptions: Record<UpdateMode, string> = {
    live_die: 'Update check live status (LIVE/DIE/UNLOCK) by email. Optionally update password.',
    full_data: 'Update multiple fields (password, Q1-Q3, DOB, etc.) by email.',
    custom: 'Apply the same changes to all selected accounts.',
    email_list: 'Paste email list, then choose what to update for all matched accounts.',
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between z-10">
          <div className="flex items-center gap-3">
            <Upload className="w-5 h-5 text-primary-600" />
            <div>
              <h2 className="text-xl font-bold text-gray-900">Batch Update</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                {step === 'input' ? 'Step 1: Paste or upload data' : 'Step 2: Configure & update'}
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
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handlePasteFromClipboard}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition text-sm font-medium"
                >
                  <Clipboard className="w-4 h-4" />
                  Paste
                </button>
                <label className="flex items-center gap-2 px-4 py-2 bg-gray-50 text-gray-700 rounded-lg hover:bg-gray-100 transition text-sm font-medium cursor-pointer">
                  <FileText className="w-4 h-4" />
                  Upload File
                  <input
                    type="file"
                    accept=".csv,.txt,.tsv"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
                <button
                  onClick={() => setShowFormatGuide(!showFormatGuide)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg transition text-sm font-medium ${
                    showFormatGuide ? 'bg-amber-100 text-amber-800' : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                  }`}
                  title="Show accepted file/paste formats"
                >
                  <HelpCircle className="w-4 h-4" />
                  Format
                </button>
                {/* Shortcuts */}
                <div className="flex gap-2 ml-auto">
                  <button
                    onClick={() => { setMode('email_list'); setStep('configure'); setParseResult({ records: [], detectedMode: 'email_list', separator: ',', columns: ['email'], errors: [] }) }}
                    className="flex items-center gap-2 px-3 py-2 bg-teal-50 text-teal-700 rounded-lg hover:bg-teal-100 transition text-sm font-medium"
                    title="Paste a list of emails and choose what to update"
                  >
                    <Mail className="w-4 h-4" />
                    Email List
                  </button>
                  <button
                    onClick={() => { setMode('custom'); setStep('configure'); setParseResult({ records: [], detectedMode: 'custom', separator: ',', columns: [], errors: [] }) }}
                    className="flex items-center gap-2 px-3 py-2 bg-purple-50 text-purple-700 rounded-lg hover:bg-purple-100 transition text-sm font-medium"
                    title="Bulk update selected accounts without pasting data"
                  >
                    <Edit3 className="w-4 h-4" />
                    Edit Selected ({selectedIds.length})
                  </button>
                </div>
              </div>

              {/* Format guide */}
              {showFormatGuide && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm space-y-3">
                  <h4 className="font-semibold text-amber-900 flex items-center gap-2">
                    <HelpCircle className="w-4 h-4" />
                    Accepted Formats
                  </h4>
                  <div className="grid gap-3 text-amber-800">
                    <div>
                      <div className="font-medium text-amber-900 mb-1">Live/Die (2-3 columns)</div>
                      <code className="block bg-white/60 rounded px-2 py-1.5 text-xs font-mono whitespace-pre leading-relaxed">user@icloud.com,LIVE{'\n'}user2@icloud.com,DIE{'\n'}user3@icloud.com,UNLOCK,newpass123</code>
                    </div>
                    <div>
                      <div className="font-medium text-amber-900 mb-1">Full Data (with headers)</div>
                      <code className="block bg-white/60 rounded px-2 py-1.5 text-xs font-mono whitespace-pre leading-relaxed">email,password,q1,q2,q3,dob,seller,type{'\n'}user@icloud.com,pass123,A1,A2,A3,1990-01-01,Nader,iCloud</code>
                    </div>
                    <div>
                      <div className="font-medium text-amber-900 mb-1">Full Data (no headers, auto-detect)</div>
                      <code className="block bg-white/60 rounded px-2 py-1.5 text-xs font-mono whitespace-pre leading-relaxed">user@icloud.com,pass123,A1,A2,A3,1990-01-01</code>
                    </div>
                    <div>
                      <div className="font-medium text-amber-900 mb-1">Email List Only (one per line)</div>
                      <code className="block bg-white/60 rounded px-2 py-1.5 text-xs font-mono whitespace-pre leading-relaxed">user1@icloud.com{'\n'}user2@icloud.com{'\n'}user3@icloud.com</code>
                    </div>
                    <div className="text-xs text-amber-700 border-t border-amber-200 pt-2">
                      <strong>Separators:</strong> comma, tab, pipe (|), semicolon (;), four dashes (----){'\n'}
                      <strong>Files:</strong> .csv, .txt, .tsv &mdash; same formats as paste{'\n'}
                      <strong>Google Sheets:</strong> Select rows &rarr; Ctrl+C &rarr; paste here (tab-separated)
                    </div>
                  </div>
                </div>
              )}

              {fileName && (
                <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                  <CheckCircle className="w-4 h-4 text-green-600" />
                  <span className="text-sm text-green-800 font-medium">{fileName}</span>
                  <button
                    onClick={() => { setFileName(null); setRawText('') }}
                    className="ml-auto text-green-600 hover:text-green-800"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Textarea / Drop Zone */}
              <div
                onDrop={handleDrop}
                onDragOver={(e) => { e.preventDefault(); e.stopPropagation() }}
                className="relative"
              >
                <textarea
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  className="w-full px-4 py-3 border-2 border-dashed border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 font-mono text-sm resize-none"
                  rows={12}
                  placeholder={`Paste or drag & drop data here...

Supported formats:

Copy from Google Sheets (tab-separated):
Select rows in Sheets → Ctrl+C → Ctrl+V here
Supports all columns: email, password, q1-q3, dob, seller, type, status...

Live/Die:
user@icloud.com,LIVE
user@icloud.com,DIE,newpassword

Full Data with headers (comma/tab/----):
email,password,q1,q2,q3,dob,seller,type,checklive
user@icloud.com,pass123,A1,A2,A3,1990-01-01,Nader,iCloud,LIVE`}
                />
                {!rawText && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-0 hover:opacity-100 transition-opacity">
                    <div className="bg-blue-50 rounded-lg px-4 py-2 text-blue-600 text-sm font-medium">
                      Drop file here
                    </div>
                  </div>
                )}
              </div>

              {/* Line count */}
              {rawText && (
                <div className="text-sm text-gray-500">
                  {rawText.trim().split('\n').filter(l => l.trim()).length} lines detected
                </div>
              )}

              {/* Next button */}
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
                  className="flex-1 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition font-medium"
                >
                  Next: Configure
                </button>
              </div>
            </div>
          )}

          {/* ===================== STEP 2: CONFIGURE ===================== */}
          {step === 'configure' && (
            <div className="space-y-5">
              {/* Back button */}
              <button
                onClick={() => setStep('input')}
                className="text-sm text-blue-600 hover:text-blue-800 font-medium"
              >
                ← Back to input
              </button>

              {/* Mode selector */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Update Mode
                  {autoDetected !== 'unknown' && autoDetected === mode && (
                    <span className="ml-2 text-xs font-normal text-green-600 bg-green-50 px-2 py-0.5 rounded-full">
                      Auto-detected
                    </span>
                  )}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['live_die', 'full_data', 'custom', 'email_list'] as UpdateMode[]).map((m) => (
                    <button
                      key={m}
                      onClick={() => setMode(m)}
                      className={`px-3 py-3 rounded-lg border-2 text-sm font-medium transition text-left ${
                        mode === m
                          ? 'border-blue-500 bg-blue-50 text-blue-700'
                          : 'border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      <div className="font-semibold">{modeLabels[m]}</div>
                      <div className="text-xs mt-1 opacity-75 line-clamp-2">{modeDescriptions[m]}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Mode-specific options */}
              {mode === 'live_die' && (
                <div className="space-y-4">
                  {/* Stats */}
                  {liveDieStats && (
                    <div className="grid grid-cols-4 gap-3">
                      <div className="bg-gray-50 rounded-lg p-3 text-center">
                        <div className="text-xl font-bold text-gray-900">{liveDieStats.total}</div>
                        <div className="text-xs text-gray-500 font-medium">Total</div>
                      </div>
                      <div className="bg-green-50 rounded-lg p-3 text-center">
                        <div className="text-xl font-bold text-green-700">{liveDieStats.LIVE}</div>
                        <div className="text-xs text-green-600 font-medium">LIVE</div>
                      </div>
                      <div className="bg-red-50 rounded-lg p-3 text-center">
                        <div className="text-xl font-bold text-red-700">{liveDieStats.DIE}</div>
                        <div className="text-xs text-red-600 font-medium">DIE</div>
                      </div>
                      <div className="bg-yellow-50 rounded-lg p-3 text-center">
                        <div className="text-xl font-bold text-yellow-700">{liveDieStats.UNLOCK}</div>
                        <div className="text-xs text-yellow-600 font-medium">UNLOCK</div>
                      </div>
                    </div>
                  )}

                  {/* Options */}
                  <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                    <h4 className="text-sm font-semibold text-gray-700">Options</h4>
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoDieOthers}
                        onChange={(e) => setAutoDieOthers(e.target.checked)}
                        className="w-4 h-4 mt-0.5 rounded"
                      />
                      <div>
                        <div className="text-sm font-medium text-gray-700">Mark all others as DIE</div>
                        <div className="text-xs text-gray-500">Accounts NOT in this list will be marked as DIE</div>
                      </div>
                    </label>
                  </div>
                </div>
              )}

              {mode === 'full_data' && parseResult && (
                <div className="space-y-4">
                  {/* Detected columns */}
                  <div className="bg-gray-50 rounded-lg p-4">
                    <h4 className="text-sm font-semibold text-gray-700 mb-2">Detected Columns</h4>
                    <div className="flex flex-wrap gap-2">
                      {parseResult.columns.map((col, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 bg-white border border-gray-200 rounded-md text-xs font-mono text-gray-700"
                        >
                          {col}
                        </span>
                      ))}
                    </div>
                    <p className="text-xs text-gray-500 mt-2">
                      {parseResult.records.length} records will be matched by email and updated
                    </p>
                  </div>
                </div>
              )}

              {mode === 'email_list' && (
                <div className="space-y-4">
                  {/* Email list input */}
                  <div className="bg-teal-50 border border-teal-200 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Mail className="w-4 h-4 text-teal-600" />
                      <p className="text-sm text-teal-800 font-semibold">
                        Paste emails (one per line) — then choose fields to update below
                      </p>
                    </div>
                    <textarea
                      value={emailListText}
                      onChange={(e) => {
                        setEmailListText(e.target.value)
                        const emails = e.target.value.trim().split('\n').map(l => l.trim()).filter(l => l && l.includes('@'))
                        setEmailListEmails(emails)
                      }}
                      className="w-full px-3 py-2 border border-teal-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 font-mono text-sm resize-none"
                      rows={5}
                      placeholder={`user1@icloud.com\nuser2@icloud.com\nuser3@icloud.com`}
                    />
                    <div className="text-xs text-teal-700 mt-1 font-medium">
                      {emailListEmails.length} email(s) detected
                    </div>
                  </div>
                </div>
              )}

              {(mode === 'custom' || mode === 'email_list') && (
                <div className="space-y-4">
                  {mode === 'custom' && (
                    <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                      <div className="flex items-center gap-2">
                        <Edit3 className="w-4 h-4 text-purple-600" />
                        <p className="text-sm text-purple-800">
                          <span className="font-semibold">{selectedIds.length}</span> account(s) selected.
                          Only filled fields will be updated — leave blank to skip.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Status */}
                  <div>
                    <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Status</h4>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Check Live</label>
                        <select
                          value={customCheckLive}
                          onChange={(e) => setCustomCheckLive(e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                        >
                          <option value="">-- Don&apos;t change --</option>
                          <option value="LIVE">LIVE</option>
                          <option value="DIE">DIE</option>
                          <option value="UNLOCK">UNLOCK</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Sold Status</label>
                        <select
                          value={customSoldStatus}
                          onChange={(e) => setCustomSoldStatus(e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                        >
                          <option value="">-- Don&apos;t change --</option>
                          <option value="AVAILABLE">AVAILABLE</option>
                          <option value="SOLD">SOLD</option>
                          <option value="CHECK">CHECK</option>
                          <option value="REMOVE">REMOVE</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Classification - Seller & Type as selects */}
                  <div>
                    <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Classification</h4>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Seller</label>
                        <select
                          value={customSeller}
                          onChange={(e) => setCustomSeller(e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                        >
                          <option value="">-- Don&apos;t change --</option>
                          {(Array.isArray(sellersData) ? sellersData : []).map((s: any) => (
                            <option key={s.id} value={s.name}>{s.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
                        <select
                          value={customType}
                          onChange={(e) => setCustomType(e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                        >
                          <option value="">-- Don&apos;t change --</option>
                          {(Array.isArray(typesData) ? typesData : []).map((t: any) => (
                            <option key={t.id} value={t.name}>{t.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Account Data - Password, Q1, Q2, Q3, DOB, Country */}
                  <div>
                    <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Account Data</h4>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                        <input
                          type="text"
                          value={customPassword}
                          onChange={(e) => setCustomPassword(e.target.value)}
                          placeholder="-- Don't change --"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">DOB</label>
                        <input
                          type="text"
                          value={customDob}
                          onChange={(e) => setCustomDob(e.target.value)}
                          placeholder="-- Don't change --"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Q1</label>
                        <input
                          type="text"
                          value={customQ1}
                          onChange={(e) => setCustomQ1(e.target.value)}
                          placeholder="-- Don't change --"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Q2</label>
                        <input
                          type="text"
                          value={customQ2}
                          onChange={(e) => setCustomQ2(e.target.value)}
                          placeholder="-- Don't change --"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Q3</label>
                        <input
                          type="text"
                          value={customQ3}
                          onChange={(e) => setCustomQ3(e.target.value)}
                          placeholder="-- Don't change --"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Country</label>
                        <input
                          type="text"
                          value={customCountry}
                          onChange={(e) => setCustomCountry(e.target.value)}
                          placeholder="-- Don't change --"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Customer & Dates */}
                  <div>
                    <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Customer & Dates</h4>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Customer</label>
                        <input
                          type="text"
                          value={customCustomer}
                          onChange={(e) => setCustomCustomer(e.target.value)}
                          placeholder="-- Don't change --"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Warranty Date</label>
                        <input
                          type="date"
                          value={customWarrantyDate}
                          onChange={(e) => setCustomWarrantyDate(e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Date Buy</label>
                        <input
                          type="date"
                          value={customDateBuy}
                          onChange={(e) => setCustomDateBuy(e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Date Sell</label>
                        <input
                          type="date"
                          value={customDateSell}
                          onChange={(e) => setCustomDateSell(e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Additional Info */}
                  <div>
                    <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Additional Info</h4>
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Info 1</label>
                        <input
                          type="text"
                          value={customInfo1}
                          onChange={(e) => setCustomInfo1(e.target.value)}
                          placeholder="-- Don't change --"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Info 2</label>
                        <input
                          type="text"
                          value={customInfo2}
                          onChange={(e) => setCustomInfo2(e.target.value)}
                          placeholder="-- Don't change --"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Info 3</label>
                        <input
                          type="text"
                          value={customInfo3}
                          onChange={(e) => setCustomInfo3(e.target.value)}
                          placeholder="-- Don't change --"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Preview table */}
              {parseResult && parseResult.records.length > 0 && mode !== 'custom' && mode !== 'email_list' && (
                <div>
                  <h4 className="text-sm font-semibold text-gray-700 mb-2">
                    Preview (first {Math.min(5, parseResult.records.length)} of {parseResult.records.length})
                  </h4>
                  <div className="overflow-x-auto border border-gray-200 rounded-lg">
                    <table className="w-full text-xs">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-3 py-2 text-left font-semibold text-gray-600">#</th>
                          {parseResult.columns.map((col, i) => (
                            <th key={i} className="px-3 py-2 text-left font-semibold text-gray-600">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {previewData.map((record, idx) => (
                          <tr key={idx} className="hover:bg-gray-50">
                            <td className="px-3 py-2 text-gray-400 font-mono">{idx + 1}</td>
                            {parseResult.columns.map((col, i) => (
                              <td key={i} className="px-3 py-2 font-mono text-gray-700 max-w-[200px] truncate">
                                {mode === 'live_die' && col === 'status' ? (
                                  <span className={`px-1.5 py-0.5 rounded text-xs font-semibold ${
                                    (record[col] || '').toUpperCase() === 'LIVE' ? 'bg-green-100 text-green-700' :
                                    (record[col] || '').toUpperCase() === 'DIE' ? 'bg-red-100 text-red-700' :
                                    'bg-yellow-100 text-yellow-700'
                                  }`}>
                                    {(record[col] || '').toUpperCase()}
                                  </span>
                                ) : (
                                  record[col] || ''
                                )}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Parse errors */}
              {parseResult && parseResult.errors.length > 0 && (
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
                  className="flex-1 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition font-medium flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Updating...
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      Update {mode === 'custom' ? `${selectedIds.length} Accounts` : mode === 'email_list' ? `${emailListEmails.length} Emails` : `${parseResult?.records.length || 0} Records`}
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
