import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { detectionApi } from '@/lib/api/detection'
import { useDetectionStore } from '@/store/detectionStore'
import { useGeolocation } from './useGeolocation'
import { extractErrorMessage } from '@/lib/api'
import toast from 'react-hot-toast'

export function useDetectImage() {
  const { setCurrentDetection, addToHistory, setIsDetecting } = useDetectionStore()
  const { latitude, longitude } = useGeolocation()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (file: File) =>
      detectionApi.detectImage(
        file,
        latitude ?? undefined,
        longitude ?? undefined,
        typeof window !== 'undefined' ? window.navigator.userAgent.includes('Mobile') ? 'mobile' : 'desktop' : undefined
      ),
    onMutate: () => setIsDetecting(true),
    onSuccess: (data) => {
      setCurrentDetection(data)
      addToHistory(data)
      queryClient.invalidateQueries({ queryKey: ['detection-history'] })
      toast.success(`Detected: ${data.object_name} (${Math.round(data.confidence_score * 100)}% confidence)`)
    },
    onError: (err: any) => {
      if (!err?._toastShown) {
        toast.error(extractErrorMessage(err, 'Detection failed. Please try again.'))
      }
    },
    onSettled: () => setIsDetecting(false),
  })
}

export function useDetectionHistory(page = 1, filters: { category?: string; recyclable?: boolean } = {}) {
  return useQuery({
    queryKey: ['detection-history', page, filters],
    queryFn: () => detectionApi.getHistory(page, 20, filters),
    staleTime: 30000,
  })
}

export function useDetection(id: string | null) {
  return useQuery({
    queryKey: ['detection', id],
    queryFn: () => detectionApi.getDetection(id!),
    enabled: !!id,
    staleTime: 60000,
  })
}

export function useSubmitFeedback() {
  return useMutation({
    mutationFn: ({ id, feedback }: {
      id: string
      feedback: { is_correct: boolean; correct_category?: string; rating?: number; comment?: string }
    }) => detectionApi.submitFeedback(id, feedback),
    onSuccess: () => toast.success('Feedback submitted! Thank you.'),
  })
}
