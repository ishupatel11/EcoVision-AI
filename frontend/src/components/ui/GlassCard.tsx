'use client'
import { motion } from 'framer-motion'
import { clsx } from 'clsx'

interface GlassCardProps {
  children: React.ReactNode
  className?: string
  hover?: boolean
  animate?: boolean
  delay?: number
  onClick?: () => void
}

export function GlassCard({
  children,
  className,
  hover = false,
  animate = true,
  delay = 0,
  onClick,
}: GlassCardProps) {
  const base = (
    <div
      className={clsx(
        'glass-card',
        hover && 'cursor-pointer transition-all duration-300 hover:bg-white/8 hover:border-white/20 hover:-translate-y-0.5',
        className
      )}
      onClick={onClick}
    >
      {children}
    </div>
  )

  if (!animate) return base

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay, ease: 'easeOut' }}
      className={clsx(
        'glass-card',
        hover && 'cursor-pointer transition-all duration-300 hover:bg-white/8 hover:border-white/20 hover:-translate-y-0.5',
        className
      )}
      onClick={onClick}
    >
      {children}
    </motion.div>
  )
}
