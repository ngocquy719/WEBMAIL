'use client'

import { useState, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, Check, X, Tag, Users, UserCheck } from 'lucide-react'
import toast from 'react-hot-toast'
import { sellersApi, icloudTypesApi, customersApi } from '@/lib/api'

type Tab = 'sellers' | 'types' | 'customers'

const PRESET_COLORS = [
  '#6b7280', '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#14b8a6', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899',
  '#84cc16', '#0ea5e9', '#a855f7', '#f43f5e', '#78716c',
]

export function SettingsPage() {
  const [activeTab, setActiveTab] = useState<Tab>('sellers')

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'sellers', label: 'Sellers', icon: <Users className="w-4 h-4" /> },
    { key: 'types', label: 'Email Types', icon: <Tag className="w-4 h-4" /> },
    { key: 'customers', label: 'Customers', icon: <UserCheck className="w-4 h-4" /> },
  ]

  return (
    <div className="p-4 sm:p-6 lg:p-8 min-h-screen">
      <div className="pl-10 md:pl-0 mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-600 mt-1">Manage sellers, types, customers and more</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 border-b border-gray-200">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition -mb-px ${
              activeTab === tab.key
                ? 'border-primary-600 text-primary-700'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'sellers' && <SellersManager />}
      {activeTab === 'types' && <TypesManager />}
      {activeTab === 'customers' && <CustomersManager />}
    </div>
  )
}

// ==================== GENERIC LIST MANAGER ====================
function SimpleListManager({
  title,
  description,
  placeholder,
  queryKey,
  apiFns,
  invalidateExtra,
}: {
  title: string
  description: string
  placeholder: string
  queryKey: string
  apiFns: {
    getAll: () => Promise<any>
    create: (name: string) => Promise<any>
    update: (id: number, name: string) => Promise<any>
    delete: (id: number) => Promise<any>
  }
  invalidateExtra?: string[]
}) {
  const queryClient = useQueryClient()
  const [newName, setNewName] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editingName, setEditingName] = useState('')
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null)

  const { data: items = [], isLoading } = useQuery({
    queryKey: [queryKey],
    queryFn: async () => { const res = await apiFns.getAll(); return res.data },
  })

  const createMutation = useMutation({
    mutationFn: (name: string) => apiFns.create(name),
    onSuccess: () => {
      toast.success(`${title.slice(0, -1)} created`)
      setNewName('')
      queryClient.invalidateQueries({ queryKey: [queryKey] })
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to create'),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, name }: { id: number; name: string }) => apiFns.update(id, name),
    onSuccess: () => {
      toast.success(`${title.slice(0, -1)} updated`)
      setEditingId(null)
      queryClient.invalidateQueries({ queryKey: [queryKey] })
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to update'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiFns.delete(id),
    onSuccess: () => {
      toast.success(`${title.slice(0, -1)} deleted`)
      setDeleteConfirmId(null)
      queryClient.invalidateQueries({ queryKey: [queryKey] })
      invalidateExtra?.forEach(k => queryClient.invalidateQueries({ queryKey: [k] }))
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to delete'),
  })

  const handleCreate = useCallback(() => {
    const name = newName.trim()
    if (!name) return
    createMutation.mutate(name)
  }, [newName, createMutation])

  const handleUpdate = useCallback(() => {
    if (editingId === null) return
    const name = editingName.trim()
    if (!name) return
    updateMutation.mutate({ id: editingId, name })
  }, [editingId, editingName, updateMutation])

  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
      <div className="p-4 sm:p-6 border-b border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-1">{title}</h3>
        <p className="text-sm text-gray-500">{description}</p>
      </div>

      {/* Add new */}
      <div className="p-4 sm:p-6 border-b border-gray-100 bg-gray-50">
        <div className="flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            placeholder={placeholder}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <button
            onClick={handleCreate}
            disabled={!newName.trim() || createMutation.isPending}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 text-sm font-medium flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </div>
      </div>

      {/* List */}
      <div className="divide-y divide-gray-100">
        {isLoading ? (
          <div className="p-6 text-center text-gray-500 text-sm">Loading...</div>
        ) : items.length === 0 ? (
          <div className="p-6 text-center text-gray-500 text-sm">No {title.toLowerCase()} yet</div>
        ) : (
          items.map((item: any) => (
            <div key={item.id} className="flex items-center gap-3 px-4 sm:px-6 py-3 hover:bg-gray-50">
              {editingId === item.id ? (
                <>
                  <input
                    type="text"
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleUpdate()
                      if (e.key === 'Escape') setEditingId(null)
                    }}
                    className="flex-1 px-3 py-1.5 border border-blue-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    autoFocus
                  />
                  <button onClick={handleUpdate} className="p-1.5 text-green-600 hover:bg-green-50 rounded">
                    <Check className="w-4 h-4" />
                  </button>
                  <button onClick={() => setEditingId(null)} className="p-1.5 text-gray-400 hover:bg-gray-100 rounded">
                    <X className="w-4 h-4" />
                  </button>
                </>
              ) : deleteConfirmId === item.id ? (
                <>
                  <span className="flex-1 text-sm text-red-700">Delete &quot;{item.name}&quot;?</span>
                  <button
                    onClick={() => deleteMutation.mutate(item.id)}
                    disabled={deleteMutation.isPending}
                    className="px-3 py-1 bg-red-600 text-white rounded text-xs font-medium hover:bg-red-700"
                  >
                    {deleteMutation.isPending ? '...' : 'Yes'}
                  </button>
                  <button
                    onClick={() => setDeleteConfirmId(null)}
                    className="px-3 py-1 border border-gray-300 text-gray-600 rounded text-xs font-medium hover:bg-gray-50"
                  >
                    No
                  </button>
                </>
              ) : (
                <>
                  <span className="flex-1 text-sm text-gray-900 font-medium">{item.name}</span>
                  <span className="text-xs text-gray-400">ID: {item.id}</span>
                  <button
                    onClick={() => { setEditingId(item.id); setEditingName(item.name) }}
                    className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setDeleteConfirmId(item.id)}
                    className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}

// ==================== SELLERS MANAGER ====================
function SellersManager() {
  return (
    <SimpleListManager
      title="Sellers"
      description="Manage seller accounts for classification"
      placeholder="New seller name..."
      queryKey="sellers"
      apiFns={sellersApi}
      invalidateExtra={['accounts']}
    />
  )
}

// ==================== CUSTOMERS MANAGER ====================
function CustomersManager() {
  return (
    <SimpleListManager
      title="Customers"
      description="Manage customer list for quick selection when selling"
      placeholder="New customer name..."
      queryKey="customers"
      apiFns={customersApi}
    />
  )
}

// ==================== COLOR PICKER ====================
function ColorPicker({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {PRESET_COLORS.map((color) => (
        <button
          key={color}
          type="button"
          onClick={() => onChange(color)}
          className={`w-6 h-6 rounded-full border-2 transition-all hover:scale-110 ${
            value === color ? 'border-gray-900 scale-110 ring-2 ring-offset-1 ring-gray-400' : 'border-transparent'
          }`}
          style={{ backgroundColor: color }}
          title={color}
        />
      ))}
    </div>
  )
}

// ==================== TYPES MANAGER ====================
function TypesManager() {
  const queryClient = useQueryClient()
  const [newName, setNewName] = useState('')
  const [newKeywords, setNewKeywords] = useState('')
  const [newColor, setNewColor] = useState('#6b7280')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editingName, setEditingName] = useState('')
  const [editingKeywords, setEditingKeywords] = useState('')
  const [editingColor, setEditingColor] = useState('#6b7280')
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null)

  const { data: types = [], isLoading } = useQuery({
    queryKey: ['icloudTypes'],
    queryFn: async () => { const res = await icloudTypesApi.getAll(); return res.data },
  })

  const createMutation = useMutation({
    mutationFn: ({ name, keywords, color }: { name: string; keywords: string[]; color: string }) =>
      icloudTypesApi.create(name, keywords, color),
    onSuccess: () => {
      toast.success('Type created')
      setNewName('')
      setNewKeywords('')
      setNewColor('#6b7280')
      queryClient.invalidateQueries({ queryKey: ['icloudTypes'] })
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to create'),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, name, keywords, color }: { id: number; name: string; keywords: string[]; color: string }) =>
      icloudTypesApi.update(id, name, keywords, color),
    onSuccess: () => {
      toast.success('Type updated')
      setEditingId(null)
      queryClient.invalidateQueries({ queryKey: ['icloudTypes'] })
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to update'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => icloudTypesApi.delete(id),
    onSuccess: () => {
      toast.success('Type deleted')
      setDeleteConfirmId(null)
      queryClient.invalidateQueries({ queryKey: ['icloudTypes'] })
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to delete'),
  })

  const parseKeywords = (str: string): string[] =>
    str.split(',').map(s => s.trim()).filter(Boolean)

  const handleCreate = useCallback(() => {
    const name = newName.trim()
    if (!name) return
    createMutation.mutate({ name, keywords: parseKeywords(newKeywords), color: newColor })
  }, [newName, newKeywords, newColor, createMutation])

  const handleUpdate = useCallback(() => {
    if (editingId === null) return
    const name = editingName.trim()
    if (!name) return
    updateMutation.mutate({ id: editingId, name, keywords: parseKeywords(editingKeywords), color: editingColor })
  }, [editingId, editingName, editingKeywords, editingColor, updateMutation])

  const formatKeywords = (kw: any): string => {
    if (Array.isArray(kw)) return kw.join(', ')
    try {
      const arr = JSON.parse(kw)
      return Array.isArray(arr) ? arr.join(', ') : ''
    } catch { return '' }
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
      <div className="p-4 sm:p-6 border-b border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-1">Email Types</h3>
        <p className="text-sm text-gray-500">Manage iCloud/email type classifications with colors</p>
      </div>

      {/* Add new */}
      <div className="p-4 sm:p-6 border-b border-gray-100 bg-gray-50 space-y-2.5">
        <div className="flex gap-2">
          <div className="w-8 h-8 rounded-lg border-2 border-gray-200 flex-shrink-0 self-center" style={{ backgroundColor: newColor }} />
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            placeholder="Type name (e.g. iCloud, Gmail)..."
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <button
            onClick={handleCreate}
            disabled={!newName.trim() || createMutation.isPending}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 text-sm font-medium flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </div>
        <input
          type="text"
          value={newKeywords}
          onChange={(e) => setNewKeywords(e.target.value)}
          placeholder="Keywords (comma separated, optional): icloud.com, me.com"
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
        />
        <ColorPicker value={newColor} onChange={setNewColor} />
      </div>

      {/* List */}
      <div className="divide-y divide-gray-100">
        {isLoading ? (
          <div className="p-6 text-center text-gray-500 text-sm">Loading...</div>
        ) : types.length === 0 ? (
          <div className="p-6 text-center text-gray-500 text-sm">No types yet</div>
        ) : (
          types.map((type: any) => (
            <div key={type.id} className="px-4 sm:px-6 py-3 hover:bg-gray-50">
              {editingId === type.id ? (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg border-2 border-gray-200 flex-shrink-0" style={{ backgroundColor: editingColor }} />
                    <input
                      type="text"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleUpdate()
                        if (e.key === 'Escape') setEditingId(null)
                      }}
                      className="flex-1 px-3 py-1.5 border border-blue-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      autoFocus
                    />
                    <button onClick={handleUpdate} className="p-1.5 text-green-600 hover:bg-green-50 rounded">
                      <Check className="w-4 h-4" />
                    </button>
                    <button onClick={() => setEditingId(null)} className="p-1.5 text-gray-400 hover:bg-gray-100 rounded">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={editingKeywords}
                    onChange={(e) => setEditingKeywords(e.target.value)}
                    placeholder="Keywords (comma separated)"
                    className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <ColorPicker value={editingColor} onChange={setEditingColor} />
                </div>
              ) : deleteConfirmId === type.id ? (
                <div className="flex items-center gap-3">
                  <span className="flex-1 text-sm text-red-700">Delete &quot;{type.name}&quot;?</span>
                  <button
                    onClick={() => deleteMutation.mutate(type.id)}
                    disabled={deleteMutation.isPending}
                    className="px-3 py-1 bg-red-600 text-white rounded text-xs font-medium hover:bg-red-700"
                  >
                    {deleteMutation.isPending ? '...' : 'Yes'}
                  </button>
                  <button
                    onClick={() => setDeleteConfirmId(null)}
                    className="px-3 py-1 border border-gray-300 text-gray-600 rounded text-xs font-medium hover:bg-gray-50"
                  >
                    No
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <div
                    className="w-4 h-4 rounded-full flex-shrink-0 ring-1 ring-black/10"
                    style={{ backgroundColor: type.color || '#6b7280' }}
                  />
                  <div className="flex-1">
                    <span className="text-sm font-medium" style={{ color: type.color || '#374151' }}>{type.name}</span>
                    {type.keywords && (Array.isArray(type.keywords) ? type.keywords.length > 0 : type.keywords !== '[]') && (
                      <p className="text-xs text-gray-400 mt-0.5">
                        Keywords: {formatKeywords(type.keywords)}
                      </p>
                    )}
                  </div>
                  <span className="text-xs text-gray-400">ID: {type.id}</span>
                  <button
                    onClick={() => {
                      setEditingId(type.id)
                      setEditingName(type.name)
                      setEditingKeywords(formatKeywords(type.keywords))
                      setEditingColor(type.color || '#6b7280')
                    }}
                    className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setDeleteConfirmId(type.id)}
                    className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
