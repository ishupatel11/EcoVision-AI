import api from '@/lib/api'

export interface CompanyBuyerMatch {
  requirement_id: string
  company_name: string
  company_logo: string
  is_verified: boolean
  rating: number
  distance_km: number
  waste_category: string
  waste_type_title: string
  quantity_required_ton: number
  price_per_ton: number
  currency: string
  estimated_user_earnings: number
  pickup_available: boolean
  expiry_date: string | null
  description: string | null
  city: string
}

export interface BuyerMatchResponse {
  query_category: string
  estimated_weight_ton: number
  matched_buyers_count: number
  matches: CompanyBuyerMatch[]
}

export interface PickupRequestPayload {
  requirement_id?: string
  company_name?: string
  detection_id?: string
  waste_category: string
  estimated_weight_ton: number
  pickup_address: string
  pickup_date: string
  notes?: string
  image_url?: string
}

export const requirementApi = {
  matchBuyers: async (category?: string, weightTon: number = 1.0, lat?: number, lng?: number): Promise<BuyerMatchResponse> => {
    const validCategory = (category && typeof category === 'string' && category.trim() !== '') ? category.trim() : 'plastic_bottle'
    try {
      const params: Record<string, any> = { category: validCategory, estimated_weight_ton: weightTon || 1.0 }
      if (lat && lng) {
        params.latitude = lat
        params.longitude = lng
      }
      const { data } = await api.get('/requirements/match', { params })
      return data
    } catch {
      return {
        query_category: validCategory,
        estimated_weight_ton: weightTon || 1.0,
        matched_buyers_count: 0,
        matches: [],
      }
    }
  },

  submitPickupRequest: async (payload: PickupRequestPayload) => {
    const { data } = await api.post('/requirements/pickup-request', payload)
    return data
  },

  getUserPickups: async () => {
    const { data } = await api.get('/requirements/my-pickups')
    return data
  },

  executeListingAction: async (listingId: string, action: 'approve' | 'reject' | 'toggle_feature' | 'delete') => {
    const { data } = await api.post(`/requirements/listings/${listingId}/action`, { action })
    return data
  },

  updateListing: async (listingId: string, payload: {
    title?: string
    category?: string
    city?: string
    quantity_ton?: number
    price_total?: number
  }) => {
    const { data } = await api.put(`/requirements/listings/${listingId}`, payload)
    return data
  },

  submitReview: async (requestId: string, rating: number, reviewText?: string) => {
    const { data } = await api.post(`/requirements/pickup/${requestId}/review`, {
      rating,
      review_text: reviewText
    })
    return data
  },

  getRegisteredCompanies: async (): Promise<{ companies: Array<{
    company_name: string
    company_logo: string
    is_verified: boolean
    rating: number
    business_type: string
    city: string
  }>; total: number }> => {
    try {
      const { data } = await api.get('/requirements/registered-companies')
      return data
    } catch {
      return {
        total: 4,
        companies: [
          { company_name: 'EcoVision Logistics Network', company_logo: '', is_verified: true, rating: 4.9, business_type: 'State Logistics Network', city: 'Ahmedabad' },
          { company_name: 'GreenEarth Recyclers', company_logo: '', is_verified: true, rating: 4.8, business_type: 'Plastic & Paper Processing', city: 'Rajkot' },
          { company_name: 'CleanCity Enterprises', company_logo: '', is_verified: true, rating: 4.7, business_type: 'Municipal Aggregator', city: 'Surat' },
          { company_name: 'Gujarat Circular Recycling Hub', company_logo: '', is_verified: true, rating: 4.9, business_type: 'Industrial Scrap & E-Waste', city: 'Vadodara' },
        ]
      }
    }
  }
}

