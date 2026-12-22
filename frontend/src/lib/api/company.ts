import api from '@/lib/api'

export interface CompanyStats {
  active_requirements: number
  pending_requests: number
  completed_collections: number
  total_revenue_inr: number
}

export interface CompanyRequirementItem {
  id: string
  company_name: string
  company_logo?: string
  is_verified: boolean
  rating: number
  waste_category: string
  waste_type_title: string
  quantity_required_ton: number
  quantity_fulfilled_ton: number
  price_per_ton: number
  currency: string
  pickup_available: boolean
  description?: string
  status: string
  created_at: string
}

export interface PickupRequestItem {
  id: string
  user_id: string
  user_name: string
  user_email: string
  user_phone: string
  company_name: string
  waste_category: string
  estimated_weight_ton: number
  price_per_ton: number
  total_estimated_earnings: number
  image_url?: string
  pickup_address: string
  pickup_date: string
  notes?: string
  counter_price_per_ton?: number
  counter_weight_ton?: number
  scheduled_pickup_date?: string
  assigned_driver_name?: string
  assigned_driver_phone?: string
  rejection_reason?: string
  status: string
  created_at: string
  accepted_at?: string
  scheduled_at?: string
  on_the_way_at?: string
  collected_at?: string
  completed_at?: string
  rating?: number
  review_text?: string
  reviewed_at?: string
}

export interface ChatMessageItem {
  id: string
  request_id: string
  sender_id: string
  sender_name: string
  sender_role: string
  message_type: 'text' | 'image' | 'location'
  text_content?: string
  image_url?: string
  location_data?: { lat: number; lng: number; address?: string }
  is_read: boolean
  created_at: string
}

export const companyApi = {
  getStats: async (): Promise<CompanyStats> => {
    try {
      const { data } = await api.get('/company/stats')
      return data
    } catch {
      return { active_requirements: 0, pending_requests: 0, completed_collections: 0, total_revenue_inr: 0 }
    }
  },

  getRequirements: async (): Promise<{ requirements: CompanyRequirementItem[] }> => {
    const { data } = await api.get('/company/requirements')
    return data
  },

  createRequirement: async (payload: any) => {
    const { data } = await api.post('/requirements/create', payload)
    return data
  },

  updateRequirement: async (id: string, payload: any) => {
    const { data } = await api.put(`/company/requirements/${id}`, payload)
    return data
  },

  deleteRequirement: async (id: string) => {
    const { data } = await api.delete(`/company/requirements/${id}`)
    return data
  },

  getRequests: async (statusFilter = 'all'): Promise<{ requests: PickupRequestItem[] }> => {
    const { data } = await api.get('/company/requests', { params: { status_filter: statusFilter } })
    return data
  },

  processAction: async (requestId: string, payload: {
    action: string
    scheduled_date?: string
    driver_name?: string
    driver_phone?: string
    counter_price_per_ton?: number
    counter_weight_ton?: number
    rejection_reason?: string
  }) => {
    const { data } = await api.post(`/company/requests/${requestId}/action`, payload)
    return data
  },

  getChatMessages: async (requestId: string): Promise<{ messages: ChatMessageItem[] }> => {
    const { data } = await api.get(`/company/chat/messages/${requestId}`)
    return data
  },

  sendChatMessage: async (requestId: string, payload: {
    message_type?: string
    text_content?: string
    image_url?: string
    location_data?: any
  }): Promise<{ chat: ChatMessageItem }> => {
    const { data } = await api.post(`/company/chat/messages/${requestId}`, payload)
    return data
  }
}
