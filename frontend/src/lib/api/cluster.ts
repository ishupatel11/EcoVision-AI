import api from '@/lib/api'

export interface ClusterRequestItem {
  id: string
  user_id: string
  pickup_address: string
  waste_category: string
  weight_kg: number
  pickup_date: string
  status: string
  total_estimated_earnings: number
}

export interface PickupClusterItem {
  id: string
  locality_name: string
  waste_category: string
  company_name: string
  target_threshold_kg: number
  accumulated_weight_kg: number
  percentage_complete: number
  status: 'accumulating' | 'threshold_reached' | 'dispatched' | 'on_the_way' | 'collected' | 'completed' | 'cancelled'
  assigned_driver_name?: string
  assigned_driver_phone?: string
  request_count: number
  created_at: string
  threshold_reached_at?: string
  dispatched_at?: string
  completed_at?: string
  requests: ClusterRequestItem[]
}

export interface CitizenClusterProgress {
  has_cluster: boolean
  cluster_id?: string
  locality_name?: string
  waste_category?: string
  accumulated_weight_kg?: number
  target_threshold_kg?: number
  remaining_weight_kg?: number
  percentage_complete?: number
  status?: string
  assigned_driver_name?: string
  assigned_driver_phone?: string
  total_households_in_cluster?: number
  message?: string
}

export const clusterApi = {
  getClusters: async (statusFilter = 'all', locality?: string): Promise<{ clusters: PickupClusterItem[]; total: number }> => {
    const { data } = await api.get('/cluster/list', {
      params: { status_filter: statusFilter, locality }
    })
    return data
  },

  dispatchDriver: async (clusterId: string, payload: { driver_name: string; driver_phone: string; scheduled_date?: string }) => {
    try {
      const { data } = await api.post(`/cluster/${clusterId}/dispatch`, payload)
      return data
    } catch (err: any) {
      if (err?.response?.status === 404) {
        const { data } = await api.post(`/company/requests/${clusterId}/action`, {
          action: 'schedule',
          driver_name: payload.driver_name,
          driver_phone: payload.driver_phone
        })
        return data
      }
      throw err
    }
  },

  updateThreshold: async (payload: { locality_name?: string; target_threshold_kg: number }) => {
    const { data } = await api.post('/cluster/settings/threshold', payload)
    return data
  },

  getCitizenProgress: async (pickupId: string): Promise<CitizenClusterProgress> => {
    const { data } = await api.get(`/cluster/my-request/${pickupId}`)
    return data
  },

  executeClusterAction: async (clusterId: string, action: 'on_the_way' | 'collect' | 'complete' | 'cancel', notes?: string) => {
    try {
      const { data } = await api.post(`/cluster/${clusterId}/action`, { action, notes })
      return data
    } catch (err: any) {
      if (err?.response?.status === 404) {
        try {
          const { data } = await api.post(`/company/clusters/${clusterId}/action`, { action, notes })
          return data
        } catch {
          const { data } = await api.post(`/company/requests/${clusterId}/action`, { action, notes })
          return data
        }
      }
      throw err
    }
  }
}

