import api from '@/lib/api'
import type { Detection, DetectionList, CircularEconomyInfo, RecyclingCenter, VideoFrameDetection, ModelInfo } from '@/types'

export const detectionApi = {
  getModelInfo: async (): Promise<ModelInfo> => {
    const { data } = await api.get<ModelInfo>('/detect/model-info', { timeout: 10000 })
    return data
  },

  detectImage: async (
    file: File,
    lat?: number,
    lng?: number,
    deviceType?: string
  ): Promise<Detection> => {
    const formData = new FormData()
    formData.append('file', file)
    if (lat !== undefined) formData.append('latitude', String(lat))
    if (lng !== undefined) formData.append('longitude', String(lng))
    if (deviceType) formData.append('device_type', deviceType)

    const { data } = await api.post<Detection>('/detect/image', formData, {
      timeout: 60000,
      skipErrorToast: true,
    } as any)
    return data
  },

  detectFrame: async (frameBlob: Blob, frameId: number = 0): Promise<{
    detections: VideoFrameDetection[]
    frame_id: number
    processing_time_ms: number
    raw_candidates_count?: number
    ignored_objects?: Array<{ raw_class_name: string; confidence: number }>
    no_detection_reason?: string | null
    no_detection_message?: string | null
    model_info?: ModelInfo | null
  }> => {
    const formData = new FormData()
    formData.append('file', frameBlob, 'frame.jpg')
    formData.append('frame_id', String(frameId))
    const { data } = await api.post('/detect/video-frame', formData, {
      timeout: 15000,
      skipErrorToast: true,
    } as any)
    return data
  },

  getHistory: async (
    page = 1,
    perPage = 20,
    filters: { category?: string; recyclable?: boolean } = {}
  ): Promise<DetectionList> => {
    const params: Record<string, unknown> = { page, per_page: perPage }
    if (filters.category) params.category = filters.category
    if (filters.recyclable !== undefined) params.recyclable = filters.recyclable
    const { data } = await api.get<DetectionList>('/detect/history', { params })
    return data
  },

  getDetection: async (id: string): Promise<Detection> => {
    const { data } = await api.get<Detection>(`/detect/${id}`)
    return data
  },

  deleteDetection: async (id: string): Promise<void> => {
    await api.delete(`/detect/${id}`)
  },

  submitFeedback: async (
    id: string,
    feedback: { is_correct: boolean; correct_category?: string; rating?: number; comment?: string }
  ): Promise<void> => {
    await api.post(`/detect/${id}/feedback`, feedback)
  },

  getNearbycenters: async (id: string, radiusKm = 10): Promise<{ centers: RecyclingCenter[]; total: number }> => {
    const { data } = await api.get(`/detect/${id}/recycling-centers`, { params: { radius_km: radiusKm } })
    return data
  },

  getCircularEconomy: async (id: string): Promise<CircularEconomyInfo> => {
    const { data } = await api.get<CircularEconomyInfo>(`/detect/${id}/circular-economy`)
    return data
  },
}
