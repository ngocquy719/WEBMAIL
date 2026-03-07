import axios from 'axios'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3002'

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Types
export type CheckLive = 'LIVE' | 'DIE' | 'UNLOCK'
export type SoldStatus = 'AVAILABLE' | 'SOLD' | 'REMOVE' | 'CHECK'

export interface Account {
  id: number
  dateBuy?: string
  icloudType?: { id: number; name: string; color?: string }
  seller?: { id: number; name: string }
  warrantyDate?: string
  checkLive: CheckLive
  soldStatus: SoldStatus
  dateSell?: string
  customer?: string
  icloud: string
  password: string
  q1: string
  q2: string
  q3: string
  dob?: string
  country?: string
  created?: string
  info1?: string
  info2?: string
  info3?: string
  afterCheck?: string
}

export interface FilterParams {
  search?: string
  icloudType?: string
  seller?: string
  checkLive?: CheckLive
  soldStatus?: SoldStatus
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
  page?: number
  limit?: number
}

export interface ExportParams {
  idFrom?: number
  idTo?: number
  limit?: number
  icloudType?: string
  seller?: string
  checkLive?: CheckLive
  soldStatus?: SoldStatus
  postAction: 'none' | 'mark_sold' | 'mark_check' | 'mark_remove'
  customer?: string
  dateSell?: string
  format: 'csv' | 'txt' | 'json'
  template?: string
  fields?: string[]
}

export interface BatchUpdateParams {
  mode: 'live_die' | 'full_data' | 'custom' | 'email_list'
  liveDieUpdates?: Array<{ email: string; password?: string; status: CheckLive }>
  fullDataUpdates?: Array<any>
  customUpdate?: {
    ids: number[]
    seller?: string
    icloudType?: string
    warrantyDate?: string
    checkLive?: CheckLive
    soldStatus?: SoldStatus
  }
  emailListUpdate?: {
    emails: string[]
    password?: string
    q1?: string
    q2?: string
    q3?: string
    dob?: string
    country?: string
    seller?: string
    icloudType?: string
    warrantyDate?: string
    checkLive?: CheckLive
    soldStatus?: SoldStatus
    customer?: string
    dateBuy?: string
    dateSell?: string
    info1?: string
    info2?: string
    info3?: string
  }
}

// API Functions
export const accountsApi = {
  getAll: (params: FilterParams) => api.get('/accounts', { params }),
  getOne: (id: number) => api.get(`/accounts/${id}`),
  create: (data: any) => api.post('/accounts', data),
  update: (id: number, data: any) => api.put(`/accounts/${id}`, data),
  delete: (id: number) => api.delete(`/accounts/${id}`),
  bulkCreate: (accounts: any[]) => api.post('/accounts/bulk-create', { accounts }),
  bulkDelete: (ids: number[]) => api.post('/accounts/bulk-delete', { ids }),
  export: (data: ExportParams) => api.post('/accounts/export', data),
  batchUpdate: (data: BatchUpdateParams) => api.post('/accounts/batch-update', data),
}

export const sellersApi = {
  getAll: () => api.get('/sellers'),
  create: (name: string) => api.post('/sellers', { name }),
  update: (id: number, name: string) => api.put(`/sellers/${id}`, { name }),
  delete: (id: number) => api.delete(`/sellers/${id}`),
}

export const icloudTypesApi = {
  getAll: () => api.get('/icloud-types'),
  search: (keyword: string) => api.get(`/icloud-types/search?keyword=${keyword}`),
  create: (name: string, keywords: string[], color?: string) =>
    api.post('/icloud-types', { name, keywords, color }),
  update: (id: number, name: string, keywords: string[], color?: string) =>
    api.put(`/icloud-types/${id}`, { name, keywords, color }),
  delete: (id: number) => api.delete(`/icloud-types/${id}`),
}

export const customersApi = {
  getAll: () => api.get('/customers'),
  create: (name: string) => api.post('/customers', { name }),
  update: (id: number, name: string) => api.put(`/customers/${id}`, { name }),
  delete: (id: number) => api.delete(`/customers/${id}`),
}

export const statsApi = {
  getDashboard: () => api.get('/stats/dashboard'),
}
