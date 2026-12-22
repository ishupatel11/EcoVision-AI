import { create } from 'zustand'
import type { Detection, VideoFrameDetection } from '@/types'

interface DetectionState {
  currentDetection: Detection | null
  isDetecting: boolean
  liveDetections: VideoFrameDetection[]
  history: Detection[]
  setCurrentDetection: (d: Detection | null) => void
  setIsDetecting: (v: boolean) => void
  setLiveDetections: (d: VideoFrameDetection[]) => void
  addToHistory: (d: Detection) => void
  clearCurrent: () => void
}

export const useDetectionStore = create<DetectionState>((set) => ({
  currentDetection: null,
  isDetecting: false,
  liveDetections: [],
  history: [],

  setCurrentDetection: (d) => set({ currentDetection: d }),
  setIsDetecting: (v) => set({ isDetecting: v }),
  setLiveDetections: (d) => set({ liveDetections: d }),
  addToHistory: (d) => set((s) => ({ history: [d, ...s.history].slice(0, 50) })),
  clearCurrent: () => set({ currentDetection: null, liveDetections: [] }),
}))
