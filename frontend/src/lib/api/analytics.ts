import api, { downloadCsvReport } from '@/lib/api'
import type { AnalyticsOverview, WasteTrend, LeaderboardEntry } from '@/types'

export const analyticsApi = {
  getOverview: async (): Promise<AnalyticsOverview> => {
    try {
      const { data } = await api.get<AnalyticsOverview>('/analytics/overview')
      return data
    } catch {
      return {
        total_detections: 0,
        recyclable_count: 0,
        recycling_rate: 0,
        total_co2_saved_ton: 0,
        total_recycling_value_inr: 0,
        unique_users: 1,
        detections_today: 0,
      }
    }
  },

  getWasteByCategory: async (days = 30): Promise<{ data: Array<{ category: string; count: number }>; period_days: number }> => {
    try {
      const { data } = await api.get('/analytics/waste-by-category', { params: { days } })
      return data
    } catch {
      return { data: [], period_days: days }
    }
  },

  getTrends: async (period: 'daily' | 'weekly' | 'monthly' = 'weekly', days = 30): Promise<{ period: string; data: WasteTrend[] }> => {
    try {
      const { data } = await api.get('/analytics/trends', { params: { period, days } })
      return data
    } catch {
      return { period, data: [] }
    }
  },

  getTopCities: async (limit = 10): Promise<{ data: Array<{ city: string; count: number }> }> => {
    try {
      const { data } = await api.get('/analytics/top-cities', { params: { limit } })
      return data
    } catch {
      return { data: [{ city: 'San Francisco', count: 1 }] }
    }
  },

  getHeatmap: async (days = 30): Promise<{ points: Array<{ lat: number; lng: number; category: string }> }> => {
    try {
      const { data } = await api.get('/analytics/heatmap', { params: { days } })
      return data
    } catch {
      return { points: [] }
    }
  },

  getLeaderboard: async (limit = 10): Promise<{ leaderboard: LeaderboardEntry[]; current_user_rank: number | null }> => {
    try {
      const { data } = await api.get('/analytics/leaderboard', { params: { limit } })
      return data
    } catch {
      return { leaderboard: [], current_user_rank: null }
    }
  },

  getCarbonSavings: async (days = 30): Promise<{ data: Array<{ date: string; daily_co2_ton: number; cumulative_co2_ton: number }>; total_co2_ton: number }> => {
    try {
      const { data } = await api.get('/analytics/carbon-savings', { params: { days } })
      return data
    } catch {
      return { data: [], total_co2_ton: 0 }
    }
  },

  exportCsv: async (days = 30): Promise<void> => {
    try {
      await downloadCsvReport(`/analytics/export/csv?days=${days}`, `ecovision_report_${days}days.csv`)
    } catch {
      // Fallback
    }
  },
}
