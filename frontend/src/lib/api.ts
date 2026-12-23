import axios from 'axios'
import toast from 'react-hot-toast'
import { useAuthStore } from '@/store/authStore'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api/v1'

export function getApiBaseUrl(): string {
  return API_URL
}

export function getWsBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_WS_URL) {
    return process.env.NEXT_PUBLIC_WS_URL
  }
  if (API_URL.startsWith('https://')) {
    return `${API_URL.replace(/^https:\/\//, 'wss://')}/ws`
  }
  if (API_URL.startsWith('http://')) {
    return `${API_URL.replace(/^http:\/\//, 'ws://')}/ws`
  }
  return 'ws://127.0.0.1:8000/api/v1/ws'
}

export const api = axios.create({
  baseURL: API_URL,
  timeout: 45000,
})

export async function downloadCsvReport(endpoint: string, filename: string = 'ecovision_report.csv'): Promise<void> {
  const res = await api.get(endpoint, { responseType: 'blob' })
  const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' })
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.URL.revokeObjectURL(url)
}

// Request: attach JWT token & handle FormData headers
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  if (config.data instanceof FormData) {
    delete config.headers['Content-Type']
  }
  return config
})

export function extractErrorMessage(error: any, fallbackMessage: string = 'An unexpected error occurred. Please try again.'): string {
  if (!error) return fallbackMessage

  const detail = error.response?.data?.detail
  if (detail) {
    if (typeof detail === 'string') {
      return detail
    }
    if (Array.isArray(detail)) {
      const messages = detail.map((d: any) => {
        if (typeof d === 'string') return d
        if (d.msg) {
          const locStr = Array.isArray(d.loc) ? d.loc.filter((l: any) => l !== 'body').join(' ') : ''
          return locStr ? `${locStr}: ${d.msg}` : d.msg
        }
        if (d.message) return d.message
        return JSON.stringify(d)
      })
      return messages.join(', ')
    }
    if (typeof detail === 'object') {
      return detail.msg || detail.message || JSON.stringify(detail)
    }
  }

  const resMsg = error.response?.data?.message
  if (resMsg && typeof resMsg === 'string') {
    return resMsg
  }

  if (error.message && typeof error.message === 'string') {
    if (error.message.includes('Network Error')) {
      return 'Unable to connect to EcoVision AI server. Please check your network connection.'
    }
    if (error.message.includes('timeout')) {
      return 'Server response timed out. Please try again.'
    }
    return error.message
  }

  return fallbackMessage
}

// Response: handle errors globally (with automatic wake-up retry on Render cold starts / 502-504)
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config || {}

    const isTransientGateway =
      !error.response ||
      [502, 503, 504].includes(error.response?.status)

    if (
      isTransientGateway &&
      Number(originalRequest._retryCount || 0) < 2 &&
      !originalRequest.url?.includes('/detect/video-frame')
    ) {
      const retryCount = Number(originalRequest._retryCount || 0)
      originalRequest._retryCount = retryCount + 1
      if (retryCount === 0) {
        toast.loading('Connecting to EcoVision AI server...', { id: 'server-wakeup', duration: 6000 })
      }
      await new Promise((r) => setTimeout(r, 3000))
      try {
        const res = await api(originalRequest)
        toast.dismiss('server-wakeup')
        return res
      } catch (retryErr) {
        if (retryCount + 1 >= 2) {
          toast.dismiss('server-wakeup')
        }
        return Promise.reject(retryErr)
      }
    }

    if (error.response?.status === 401 && !originalRequest._retry && !originalRequest.url?.includes('/auth/login')) {
      originalRequest._retry = true
      const refreshToken = useAuthStore.getState().refreshToken

      if (refreshToken) {
        try {
          const { data } = await axios.post(`${API_URL}/auth/refresh`, { refresh_token: refreshToken })
          useAuthStore.getState().updateToken(data.access_token)
          originalRequest.headers.Authorization = `Bearer ${data.access_token}`
          return api(originalRequest)
        } catch {
          useAuthStore.getState().logout()
          if (typeof window !== 'undefined') window.location.href = '/login'
        }
      } else {
        useAuthStore.getState().logout()
        if (typeof window !== 'undefined') window.location.href = '/login'
      }
    }

    const message = extractErrorMessage(error)
    if (!(originalRequest as any)?.skipErrorToast) {
      toast.error(message)
      ;(error as any)._toastShown = true
    }

    return Promise.reject(error)
  }
)

export const aiApi = {
  getStatus: async () => {
    const response = await api.get('/ai/status')
    return response.data as {
      openrouter_configured: boolean
      active_engine: string
      model: string
      badge: string
      yolo_loaded: boolean
      clip_loaded: boolean
      vision_ready: boolean
    }
  },
  chat: async (
    message: string,
    chatHistory?: Array<{ sender: string; text: string }>,
    imageB64?: string,
    location?: { latitude?: number; longitude?: number; city?: string }
  ) => {
    const response = await api.post('/ai/chat', {
      message,
      chat_history: chatHistory,
      image_b64: imageB64,
      latitude: location?.latitude,
      longitude: location?.longitude,
      city: location?.city,
    })
    return response.data as {
      success: boolean
      response: string
      model_used?: string
      badge?: string
    }
  },
  analyzeImage: async (formData: FormData) => {
    const response = await api.post('/ai/analyze-image', formData)
    return response.data
  },
}

export default api
