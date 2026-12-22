'use client'
import { useRef, useEffect, useCallback, useState } from 'react'
import Webcam from 'react-webcam'
import { motion } from 'framer-motion'
import { Camera, CameraOff, Zap } from 'lucide-react'
import { detectionApi } from '@/lib/api/detection'
import { useDetectionStore } from '@/store/detectionStore'
import type { VideoFrameDetection } from '@/types'

const COLOR_MAP: Record<string, string> = {
  GREEN: '#22c55e',
  YELLOW: '#eab308',
  RED: '#ef4444',
  BLUE: '#3b82f6',
}

interface WasteCameraProps {
  onCapture: (blob: Blob) => void
}

export function WasteCamera({ onCapture }: WasteCameraProps) {
  const webcamRef = useRef<Webcam>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [isLive, setIsLive] = useState(false)
  const [fps, setFps] = useState(0)
  const intervalRef = useRef<NodeJS.Timeout>()
  const frameCountRef = useRef(0)
  const isDetectingRef = useRef(false)
  const pollDelayRef = useRef(600)
  const { setLiveDetections, liveDetections } = useDetectionStore()

  const detectFrame = useCallback(async () => {
    const webcam = webcamRef.current
    if (!webcam || !isLive || isDetectingRef.current) return

    const imgSrc = webcam.getScreenshot({ width: 640, height: 480 })
    if (!imgSrc) return

    isDetectingRef.current = true
    try {
      const res = await fetch(imgSrc)
      const blob = await res.blob()
      frameCountRef.current++
      const result = await detectionApi.detectFrame(blob, frameCountRef.current)
      if (result.model_info && !result.model_info.loaded) {
        pollDelayRef.current = 3500
      } else {
        pollDelayRef.current = 600
      }
      setLiveDetections(result.detections)
      drawBoxes(result.detections)
    } catch {
      // Silently ignore frame errors to maintain live detection
    } finally {
      isDetectingRef.current = false
    }
  }, [isLive, setLiveDetections])

  const drawBoxes = useCallback((detections: VideoFrameDetection[]) => {
    const canvas = canvasRef.current
    const webcam = webcamRef.current
    if (!canvas || !webcam?.video) return

    const video = webcam.video
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.clearRect(0, 0, canvas.width, canvas.height)

    detections.forEach((det) => {
      const x1 = det.x1_norm * canvas.width
      const y1 = det.y1_norm * canvas.height
      const x2 = det.x2_norm * canvas.width
      const y2 = det.y2_norm * canvas.height
      const w = x2 - x1
      const h = y2 - y1
      const color = COLOR_MAP[det.color_code] || '#ffffff'

      ctx.strokeStyle = color
      ctx.lineWidth = 2
      ctx.strokeRect(x1, y1, w, h)

      // Label background
      const label = `${det.display_name} ${Math.round(det.confidence * 100)}%`
      ctx.font = '13px Inter, sans-serif'
      const textW = ctx.measureText(label).width
      ctx.fillStyle = color + 'cc'
      ctx.fillRect(x1, y1 - 22, textW + 8, 22)

      ctx.fillStyle = '#fff'
      ctx.fillText(label, x1 + 4, y1 - 6)
    })
  }, [])

  useEffect(() => {
    if (isLive) {
      let active = true
      const scheduleNext = async () => {
        if (!active) return
        await detectFrame()
        if (active) {
          intervalRef.current = setTimeout(scheduleNext, pollDelayRef.current)
        }
      }
      scheduleNext()
      // FPS counter
      const fpsInterval = setInterval(() => {
        setFps(frameCountRef.current)
        frameCountRef.current = 0
      }, 1000)
      return () => {
        active = false
        clearTimeout(intervalRef.current)
        clearInterval(fpsInterval)
      }
    } else {
      clearTimeout(intervalRef.current)
      setLiveDetections([])
      const canvas = canvasRef.current
      if (canvas) canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height)
    }
  }, [isLive, detectFrame, setLiveDetections])

  const handleCapture = () => {
    const imgSrc = webcamRef.current?.getScreenshot()
    if (!imgSrc) return
    fetch(imgSrc).then((r) => r.blob()).then(onCapture)
  }

  return (
    <div className="space-y-4">
      <div className="relative rounded-xl overflow-hidden bg-black aspect-video">
        <Webcam
          ref={webcamRef}
          audio={false}
          screenshotFormat="image/jpeg"
          screenshotQuality={0.9}
          videoConstraints={{ width: 1280, height: 720, facingMode: 'environment' }}
          className="w-full h-full object-cover"
        />
        {/* Canvas overlay for bounding boxes */}
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
          style={{ mixBlendMode: 'normal' }}
        />

        {/* Scan line when live */}
        {isLive && (
          <motion.div
            className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-eco-green-400 to-transparent opacity-75"
            animate={{ top: ['0%', '100%', '0%'] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
          />
        )}

        {/* Status overlay */}
        <div className="absolute top-3 left-3 flex items-center gap-2">
          <div className={`w-2.5 h-2.5 rounded-full ${isLive ? 'bg-eco-green-400 animate-pulse' : 'bg-slate-500'}`} />
          <span className="text-xs text-white font-medium bg-black/50 rounded px-2 py-0.5">
            {isLive ? `LIVE • ${fps} fps` : 'PAUSED'}
          </span>
        </div>

        {/* Detection count */}
        {isLive && liveDetections.length > 0 && (
          <div className="absolute top-3 right-3 bg-eco-green-500/80 text-white text-xs font-bold rounded px-2 py-1">
            {liveDetections.length} detected
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex gap-3">
        <button
          onClick={() => setIsLive(!isLive)}
          className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg font-semibold transition-all duration-200 ${
            isLive
              ? 'bg-red-500/20 border border-red-500/30 text-red-400 hover:bg-red-500/30'
              : 'bg-eco-green-500/20 border border-eco-green-500/30 text-eco-green-400 hover:bg-eco-green-500/30'
          }`}
        >
          {isLive ? <CameraOff className="w-5 h-5" /> : <Camera className="w-5 h-5" />}
          {isLive ? 'Stop Detection' : 'Start Live Detection'}
        </button>

        <button
          onClick={handleCapture}
          className="flex items-center gap-2 px-6 py-3 rounded-lg bg-white/10 border border-white/20 text-white font-semibold hover:bg-white/20 transition-all"
        >
          <Zap className="w-5 h-5 text-yellow-400" />
          Capture & Analyze
        </button>
      </div>

      {/* Live Detections */}
      {isLive && liveDetections.length > 0 && (
        <div className="space-y-2">
          {liveDetections.map((det, i) => (
            <div key={i} className="glass-card px-3 py-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLOR_MAP[det.color_code] }} />
                <span className="text-sm text-white font-medium">{det.display_name}</span>
                <span className="text-xs text-slate-400">{det.is_recyclable ? '♻️ Recyclable' : '🚫'}</span>
              </div>
              <span className="text-sm font-semibold" style={{ color: COLOR_MAP[det.color_code] }}>
                {Math.round(det.confidence * 100)}%
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
