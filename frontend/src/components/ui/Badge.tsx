import { clsx } from 'clsx'
import type { ColorCode } from '@/types'

interface BadgeProps {
  colorCode: ColorCode
  label?: string
  children?: React.ReactNode
  className?: string
  size?: 'sm' | 'md'
}

const COLOR_CONFIG: Record<ColorCode, { bg: string; text: string; border: string; label: string }> = {
  GREEN: {
    bg: 'bg-emerald-500/20',
    text: 'text-emerald-400',
    border: 'border-emerald-500/30',
    label: 'Recyclable ♻️',
  },
  YELLOW: {
    bg: 'bg-yellow-500/20',
    text: 'text-yellow-400',
    border: 'border-yellow-500/30',
    label: 'Reusable 🔄',
  },
  RED: {
    bg: 'bg-red-500/20',
    text: 'text-red-400',
    border: 'border-red-500/30',
    label: 'Hazardous ⚠️',
  },
  BLUE: {
    bg: 'bg-blue-500/20',
    text: 'text-blue-400',
    border: 'border-blue-500/30',
    label: 'Organic 🌱',
  },
}

export function ColorBadge({ colorCode, label, children, className, size = 'md' }: BadgeProps) {
  const config = COLOR_CONFIG[colorCode]
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-full border font-semibold',
        config.bg, config.text, config.border,
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm',
        className
      )}
    >
      {children ?? label ?? config.label}
    </span>
  )
}

export function RecyclableBadge({ isRecyclable }: { isRecyclable: boolean }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold',
        isRecyclable
          ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
          : 'bg-red-500/20 text-red-400 border-red-500/30'
      )}
    >
      {isRecyclable ? '♻️ Recyclable' : '🚫 Non-Recyclable'}
    </span>
  )
}
