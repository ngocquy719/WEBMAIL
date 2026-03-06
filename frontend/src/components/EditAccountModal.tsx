'use client'

import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { X, Save, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { accountsApi, sellersApi, icloudTypesApi, type Account, type CheckLive, type SoldStatus } from '@/lib/api'

interface EditAccountModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
  account: Account | null
}

export function EditAccountModal({ isOpen, onClose, onSuccess, account }: EditAccountModalProps) {
  const queryClient = useQueryClient()

  // Form state
  const [password, setPassword] = useState('')
  const [q1, setQ1] = useState('')
  const [q2, setQ2] = useState('')
  const [q3, setQ3] = useState('')
  const [dob, setDob] = useState('')
  const [country, setCountry] = useState('')
  const [sellerId, setSellerId] = useState<string>('')
  const [icloudTypeId, setIcloudTypeId] = useState<string>('')
  const [checkLive, setCheckLive] = useState<CheckLive>('LIVE')
  const [soldStatus, setSoldStatus] = useState<SoldStatus>('AVAILABLE')
  const [customer, setCustomer] = useState('')
  const [info1, setInfo1] = useState('')
  const [info2, setInfo2] = useState('')
  const [info3, setInfo3] = useState('')
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  // Sync form state when account prop changes
  useEffect(() => {
    if (account) {
      setPassword(account.password || '')
      setQ1(account.q1 || '')
      setQ2(account.q2 || '')
      setQ3(account.q3 || '')
      setDob(account.dob || '')
      setCountry(account.country || '')
      setSellerId(account.seller?.id?.toString() || '')
      setIcloudTypeId(account.icloudType?.id?.toString() || '')
      setCheckLive(account.checkLive as CheckLive)
      setSoldStatus(account.soldStatus as SoldStatus)
      setCustomer(account.customer || '')
      setInfo1(account.info1 || '')
      setInfo2(account.info2 || '')
      setInfo3(account.info3 || '')
      setShowDeleteConfirm(false)
    }
  }, [account])

  // Fetch sellers for dropdown
  const { data: sellersData } = useQuery({
    queryKey: ['sellers'],
    queryFn: async () => {
      const response = await sellersApi.getAll()
      return response.data
    },
    staleTime: 60000,
    gcTime: 120000,
  })

  // Fetch icloud types for dropdown
  const { data: icloudTypesData } = useQuery({
    queryKey: ['icloudTypes'],
    queryFn: async () => {
      const response = await icloudTypesApi.getAll()
      return response.data
    },
    staleTime: 60000,
    gcTime: 120000,
  })

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async (data: Record<string, any>) => {
      if (!account) throw new Error('No account selected')
      return accountsApi.update(account.id, data)
    },
    onSuccess: () => {
      toast.success('Account updated successfully')
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
      onSuccess()
      onClose()
    },
    onError: (error: any) => {
      const message = error.response?.data?.message || 'Failed to update account'
      toast.error(message)
    },
  })

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!account) throw new Error('No account selected')
      return accountsApi.delete(account.id)
    },
    onSuccess: () => {
      toast.success('Account deleted successfully')
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
      onSuccess()
      onClose()
    },
    onError: (error: any) => {
      const message = error.response?.data?.message || 'Failed to delete account'
      toast.error(message)
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    const data: Record<string, any> = {
      password,
      q1,
      q2,
      q3,
      dob: dob || undefined,
      country: country || undefined,
      sellerId: sellerId ? parseInt(sellerId) : null,
      icloudTypeId: icloudTypeId ? parseInt(icloudTypeId) : null,
      checkLive,
      soldStatus,
      customer: customer || undefined,
      info1: info1 || undefined,
      info2: info2 || undefined,
      info3: info3 || undefined,
    }

    updateMutation.mutate(data)
  }

  const handleDelete = () => {
    deleteMutation.mutate()
  }

  const handleClose = () => {
    setShowDeleteConfirm(false)
    onClose()
  }

  if (!isOpen || !account) return null

  const isLoading = updateMutation.isPending || deleteMutation.isPending

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Save className="w-5 h-5 text-primary-600" />
            <h2 className="text-xl font-bold text-gray-900">Edit Account</h2>
            <span className="text-sm text-gray-500 font-mono">#{account.id}</span>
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
          {/* iCloud Email (read-only) */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              iCloud Email
            </label>
            <div className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-md text-gray-700 font-mono text-sm">
              {account.icloud}
            </div>
          </div>

          {/* Password */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Password
            </label>
            <input
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 font-mono text-sm"
              placeholder="Password"
            />
          </div>

          {/* Security Questions */}
          <div className="border border-gray-200 rounded-lg p-4 space-y-4">
            <h3 className="font-semibold text-gray-900">Security Questions</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Question 1
                </label>
                <input
                  type="text"
                  value={q1}
                  onChange={(e) => setQ1(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                  placeholder="Security question 1"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Question 2
                </label>
                <input
                  type="text"
                  value={q2}
                  onChange={(e) => setQ2(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                  placeholder="Security question 2"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Question 3
                </label>
                <input
                  type="text"
                  value={q3}
                  onChange={(e) => setQ3(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                  placeholder="Security question 3"
                />
              </div>
            </div>
          </div>

          {/* Personal Info */}
          <div className="border border-gray-200 rounded-lg p-4 space-y-4">
            <h3 className="font-semibold text-gray-900">Personal Info</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Date of Birth
                </label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Country
                </label>
                <input
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                  placeholder="e.g., US, VN"
                />
              </div>
            </div>
          </div>

          {/* Seller & Type */}
          <div className="border border-gray-200 rounded-lg p-4 space-y-4">
            <h3 className="font-semibold text-gray-900">Classification</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Seller
                </label>
                <select
                  value={sellerId}
                  onChange={(e) => setSellerId(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                >
                  <option value="">-- No Seller --</option>
                  {sellersData?.map((seller: any) => (
                    <option key={seller.id} value={seller.id}>
                      {seller.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  iCloud Type
                </label>
                <select
                  value={icloudTypeId}
                  onChange={(e) => setIcloudTypeId(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                >
                  <option value="">-- No Type --</option>
                  {icloudTypesData?.map((type: any) => (
                    <option key={type.id} value={type.id}>
                      {type.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Status */}
          <div className="border border-gray-200 rounded-lg p-4 space-y-4">
            <h3 className="font-semibold text-gray-900">Status</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Check Live
                </label>
                <select
                  value={checkLive}
                  onChange={(e) => setCheckLive(e.target.value as CheckLive)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                >
                  <option value="LIVE">Live</option>
                  <option value="DIE">Die</option>
                  <option value="UNLOCK">Unlock</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Sold Status
                </label>
                <select
                  value={soldStatus}
                  onChange={(e) => setSoldStatus(e.target.value as SoldStatus)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                >
                  <option value="AVAILABLE">Available</option>
                  <option value="SOLD">Sold</option>
                  <option value="REMOVE">Remove</option>
                  <option value="CHECK">Check</option>
                </select>
              </div>
            </div>
          </div>

          {/* Customer */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Customer
            </label>
            <input
              type="text"
              value={customer}
              onChange={(e) => setCustomer(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
              placeholder="Customer name"
            />
          </div>

          {/* Extra Info */}
          <div className="border border-gray-200 rounded-lg p-4 space-y-4">
            <h3 className="font-semibold text-gray-900">Additional Info</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Info 1
                </label>
                <input
                  type="text"
                  value={info1}
                  onChange={(e) => setInfo1(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                  placeholder="Additional info 1"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Info 2
                </label>
                <input
                  type="text"
                  value={info2}
                  onChange={(e) => setInfo2(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                  placeholder="Additional info 2"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Info 3
                </label>
                <input
                  type="text"
                  value={info3}
                  onChange={(e) => setInfo3(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                  placeholder="Additional info 3"
                />
              </div>
            </div>
          </div>

          {/* Delete Section */}
          <div className="border border-red-200 rounded-lg p-4 space-y-3">
            <h3 className="font-semibold text-red-700">Danger Zone</h3>
            {!showDeleteConfirm ? (
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="px-4 py-2 bg-red-50 text-red-700 border border-red-300 rounded-md hover:bg-red-100 transition-colors font-medium text-sm flex items-center gap-2"
              >
                <Trash2 size={16} />
                Delete Account
              </button>
            ) : (
              <div className="bg-red-50 border border-red-300 rounded-md p-4 space-y-3">
                <p className="text-sm text-red-800">
                  Are you sure you want to delete account <strong className="font-mono">{account.icloud}</strong>? This action cannot be undone.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={isLoading}
                    className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium text-sm flex items-center gap-2"
                  >
                    <Trash2 size={16} />
                    {deleteMutation.isPending ? 'Deleting...' : 'Yes, Delete'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(false)}
                    className="px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 transition-colors font-medium text-sm"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons */}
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
              disabled={isLoading}
              className="flex-1 px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium flex items-center justify-center gap-2"
            >
              <Save size={18} />
              {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
