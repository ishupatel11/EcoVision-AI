import api from '@/lib/api'

export interface AdminVerificationStats {
  total_companies: number
  pending_verification: number
  approved_companies: number
  rejected_companies: number
  suspended_companies: number
  documents_requested: number
}

export interface CompanyVerificationProfile {
  id: string
  company_name: string
  owner_name: string
  email: string
  phone: string
  business_type: string
  gst_number: string
  registration_number: string
  business_license_url: string
  pollution_certificate_url: string
  city: string
  state: string
  country: string
  address: string
  avatar_url?: string
  verification_status: 'pending_verification' | 'approved' | 'rejected' | 'suspended' | 'documents_requested'
  verification_notes?: string
  verified_by?: string
  verified_at?: string
  rejection_reason?: string
  suspension_reason?: string
  documents_verified: boolean
  created_at: string
}

export const adminVerificationApi = {
  getStats: async (): Promise<AdminVerificationStats> => {
    try {
      const { data } = await api.get('/admin/verification/stats')
      return data
    } catch {
      return {
        total_companies: 0,
        pending_verification: 0,
        approved_companies: 0,
        rejected_companies: 0,
        suspended_companies: 0,
        documents_requested: 0,
      }
    }
  },

  getCompanies: async (params: {
    search?: string
    status_filter?: string
    sort?: string
    page?: number
  }): Promise<{ companies: CompanyVerificationProfile[] }> => {
    const { data } = await api.get('/admin/verification/companies', { params })
    return data
  },

  executeAction: async (companyId: string, payload: {
    action: 'approve' | 'reject' | 'suspend' | 'reactivate' | 'request_documents'
    verification_notes?: string
    rejection_reason?: string
    suspension_reason?: string
  }) => {
    const { data } = await api.post(`/admin/verification/companies/${companyId}/action`, payload)
    return data
  }
}
