'use client'

import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import { statsApi } from '@/lib/api'

// Skeleton Component
function StatCardSkeleton() {
  return (
    <div className="bg-white rounded-lg shadow p-6 animate-pulse">
      <div className="h-4 bg-gray-200 rounded w-3/4 mb-4"></div>
      <div className="h-8 bg-gray-200 rounded w-1/2"></div>
    </div>
  )
}

function ChartSkeleton() {
  return (
    <div className="bg-white rounded-lg shadow p-6 animate-pulse">
      <div className="h-4 bg-gray-200 rounded w-1/3 mb-6"></div>
      <div className="h-64 bg-gray-100 rounded"></div>
    </div>
  )
}

// Type Definitions
interface DashboardStats {
  totalAccounts: number
  checkLiveStats: {
    LIVE: number
    DIE: number
    UNLOCK: number
  }
  soldStatusStats: {
    AVAILABLE: number
    SOLD: number
    CHECK: number
    REMOVE: number
  }
  sellerDistribution: Array<{
    name: string
    count: number
  }>
  typeDistribution: Array<{
    name: string
    count: number
  }>
}

// Stat Card Component
interface StatCardProps {
  title: string
  value: number
  bgColor: string
  textColor: string
  icon?: React.ReactNode
}

function StatCard({ title, value, bgColor, textColor, icon }: StatCardProps) {
  return (
    <div className={`${bgColor} rounded-lg shadow p-4 sm:p-6 border-l-4 ${textColor}`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs sm:text-sm font-medium text-gray-600">{title}</p>
          <p className={`text-2xl sm:text-3xl font-bold mt-1 sm:mt-2 ${textColor}`}>{value.toLocaleString()}</p>
        </div>
        {icon && <div className="text-3xl sm:text-4xl opacity-20">{icon}</div>}
      </div>
    </div>
  )
}

// Color Mappings
const checkLiveColors: Record<string, { bg: string; text: string; border: string }> = {
  LIVE: {
    bg: 'bg-green-50',
    text: 'text-green-700',
    border: 'border-green-400',
  },
  DIE: {
    bg: 'bg-red-50',
    text: 'text-red-700',
    border: 'border-red-400',
  },
  UNLOCK: {
    bg: 'bg-yellow-50',
    text: 'text-yellow-700',
    border: 'border-yellow-400',
  },
}

const soldStatusColors: Record<string, { bg: string; text: string; border: string }> = {
  AVAILABLE: {
    bg: 'bg-blue-50',
    text: 'text-blue-700',
    border: 'border-blue-400',
  },
  SOLD: {
    bg: 'bg-purple-50',
    text: 'text-purple-700',
    border: 'border-purple-400',
  },
  CHECK: {
    bg: 'bg-orange-50',
    text: 'text-orange-700',
    border: 'border-orange-400',
  },
  REMOVE: {
    bg: 'bg-gray-50',
    text: 'text-gray-700',
    border: 'border-gray-400',
  },
}

// Chart Colors
const CHART_COLORS = ['#10b981', '#f59e0b', '#ef4444', '#3b82f6', '#8b5cf6', '#ec4899']

// Main Dashboard Component
export function Dashboard() {
  const { data, isLoading, error } = useQuery<DashboardStats>({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      const response = await statsApi.getDashboard()
      return response.data
    },
    refetchInterval: 30000, // Refetch every 30 seconds
  })

  // Prepare chart data
  const sellerChartData = useMemo(() => {
    if (!data?.sellerDistribution) return []
    return data.sellerDistribution.map((item) => ({
      name: item.name || 'Unknown',
      count: item.count,
    }))
  }, [data?.sellerDistribution])

  const typeChartData = useMemo(() => {
    if (!data?.typeDistribution) return []
    return data.typeDistribution.map((item) => ({
      name: item.name || 'Unknown',
      count: item.count,
    }))
  }, [data?.typeDistribution])

  if (error) {
    return (
      <div className="p-8">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
          <h2 className="text-lg font-semibold text-red-800 mb-2">Error Loading Dashboard</h2>
          <p className="text-red-600">
            {error instanceof Error ? error.message : 'Failed to load dashboard data'}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="mb-6 sm:mb-8 pl-10 md:pl-0">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-600 mt-1 text-sm sm:text-base">Account statistics and insights</p>
      </div>

      {/* Total Accounts Card */}
      <div className="mb-6 sm:mb-8">
        {isLoading ? (
          <StatCardSkeleton />
        ) : (
          <div className="bg-gradient-to-br from-primary-500 to-primary-600 rounded-lg shadow-lg p-5 sm:p-8 text-white">
            <p className="text-base sm:text-lg font-medium opacity-90">Total Accounts</p>
            <p className="text-3xl sm:text-5xl font-bold mt-2 sm:mt-3">{(data?.totalAccounts ?? 0).toLocaleString()}</p>
            <p className="text-xs sm:text-sm mt-3 sm:mt-4 opacity-75">Across all sellers and types</p>
          </div>
        )}
      </div>

      {/* Check Live Stats Grid */}
      <div className="mb-6 sm:mb-8">
        <h2 className="text-lg sm:text-xl font-semibold text-gray-900 mb-3 sm:mb-4">Check Live Status</h2>
        {isLoading ? (
          <div className="grid grid-cols-3 gap-3 sm:gap-6">
            {[1, 2, 3].map((i) => (
              <StatCardSkeleton key={i} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-3 sm:gap-6">
            {Object.entries(data?.checkLiveStats || {}).map(([status, count]) => (
              <StatCard
                key={status}
                title={status}
                value={count}
                bgColor={checkLiveColors[status]?.bg || 'bg-gray-50'}
                textColor={checkLiveColors[status]?.text || 'text-gray-700'}
              />
            ))}
          </div>
        )}
      </div>

      {/* Sold Status Stats Grid */}
      <div className="mb-6 sm:mb-8">
        <h2 className="text-lg sm:text-xl font-semibold text-gray-900 mb-3 sm:mb-4">Sold Status</h2>
        {isLoading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
            {[1, 2, 3, 4].map((i) => (
              <StatCardSkeleton key={i} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
            {Object.entries(data?.soldStatusStats || {}).map(([status, count]) => (
              <StatCard
                key={status}
                title={status}
                value={count}
                bgColor={soldStatusColors[status]?.bg || 'bg-gray-50'}
                textColor={soldStatusColors[status]?.text || 'text-gray-700'}
              />
            ))}
          </div>
        )}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-8">
        {/* Seller Distribution Chart */}
        <div className="bg-white rounded-lg shadow p-4 sm:p-6">
          <h2 className="text-base sm:text-lg font-semibold text-gray-900 mb-4 sm:mb-6">Distribution by Seller</h2>
          {isLoading ? (
            <ChartSkeleton />
          ) : sellerChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={sellerChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12 }}
                  angle={-45}
                  textAnchor="end"
                  height={100}
                />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#fff',
                    border: '1px solid #e5e7eb',
                    borderRadius: '8px',
                  }}
                />
                <Legend />
                <Bar dataKey="count" fill="#3b82f6" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-64 flex items-center justify-center text-gray-500">
              No seller data available
            </div>
          )}
        </div>

        {/* Type Distribution Chart */}
        <div className="bg-white rounded-lg shadow p-4 sm:p-6">
          <h2 className="text-base sm:text-lg font-semibold text-gray-900 mb-4 sm:mb-6">Distribution by Type</h2>
          {isLoading ? (
            <ChartSkeleton />
          ) : typeChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={typeChartData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, count }) => `${name}: ${count}`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="count"
                >
                  {typeChartData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => value.toLocaleString()} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-64 flex items-center justify-center text-gray-500">
              No type data available
            </div>
          )}
        </div>
      </div>

      {/* Footer Info */}
      <div className="mt-6 sm:mt-8 bg-white rounded-lg shadow p-4 sm:p-6">
        <p className="text-xs sm:text-sm text-gray-600">
          Dashboard data is automatically refreshed every 30 seconds
        </p>
      </div>
    </div>
  )
}
