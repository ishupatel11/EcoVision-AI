'use client'
import { motion } from 'framer-motion'

interface ConfidenceRingProps {
  confidence: number  // 0-1
  size?: number
  strokeWidth?: number
}

export function ConfidenceRing({ confidence, size = 120, strokeWidth = 10 }: ConfidenceRingProps) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const percentage = Math.round(confidence * 100)
  const offset = circumference - (percentage / 100) * circumference

  const color =
    percentage >= 80 ? '#22c55e' :
    percentage >= 60 ? '#eab308' :
    '#ef4444'

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none" stroke={color} strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.2, ease: 'easeOut', delay: 0.3 }}
          style={{ filter: `drop-shadow(0 0 6px ${color})` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <motion.span
          className="text-2xl font-bold text-white"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
        >
          {percentage}%
        </motion.span>
        <span className="text-xs text-slate-400">confidence</span>
      </div>
    </div>
  )
}
