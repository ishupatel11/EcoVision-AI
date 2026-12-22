import api from '@/lib/api'
import type { Token, User, UserRole } from '@/types'

export interface RegisterData {
  email: string
  username: string
  full_name: string
  password: string
  city?: string
  state?: string
  country?: string
}

export const authApi = {
  login: async (email: string, password: string): Promise<Token> => {
    const { data } = await api.post<Token>('/auth/login', { email, password })
    return data
  },

  register: async (userData: RegisterData): Promise<Token> => {
    const { data } = await api.post<Token>('/auth/register', userData)
    return data
  },

  socialLogin: async (provider: string, email: string, full_name?: string, role: string = 'user', avatar_url?: string): Promise<Token> => {
    const { data } = await api.post<Token>('/auth/social', { provider, email, full_name, role, avatar_url })
    return data
  },

  refreshToken: async (refreshToken: string): Promise<{ access_token: string }> => {
    const { data } = await api.post('/auth/refresh', { refresh_token: refreshToken })
    return data
  },

  getMe: async (): Promise<User> => {
    const { data } = await api.get<User>('/auth/me')
    return data
  },

  updateMe: async (updateData: Partial<User>): Promise<User> => {
    const { data } = await api.put<User>('/auth/me', updateData)
    return data
  },

  forgotPassword: async (email: string): Promise<void> => {
    await api.post('/auth/forgot-password', { email })
  },

  resetPassword: async (token: string, newPassword: string): Promise<void> => {
    await api.post('/auth/reset-password', { token, new_password: newPassword })
  },

  updateCompanyDocs: async (docsData: {
    company_name?: string
    gst_number?: string
    business_type?: string
    business_license_url?: string
    pollution_certificate_url?: string
  }): Promise<{ message: string; verification_status: string; user: User }> => {
    const { data } = await api.post('/user/company-verification-docs', docsData)
    return data
  },
}
