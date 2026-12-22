'use client'

import React, { useEffect, useState, memo } from 'react'

interface AnimatedCounterProps {
  value: number
  prefix?: string
  suffix?: string
  decimals?: number
  durationMs?: number
  className?: string
}

function AnimatedCounterComponent({
  value,
  prefix = '',
  suffix = '',
  decimals = 0,
  durationMs = 1200,
  className = '',
}: AnimatedCounterProps) {
  const [displayValue, setDisplayValue] = useState(0)

  useEffect(() => {
    let startTimestamp: number | null = null
    const startValue = 0

    const step = (timestamp: number) => {
      if (!startTimestamp) startTimestamp = timestamp
      const progress = Math.min((timestamp - startTimestamp) / durationMs, 1)

      // Ease Out Cubic timing curve
      const easeProgress = 1 - Math.pow(1 - progress, 3)
      const current = startValue + easeProgress * (value - startValue)

      setDisplayValue(current)

      if (progress < 1) {
        window.requestAnimationFrame(step)
      } else {
        setDisplayValue(value)
      }
    }

    const animFrame = window.requestAnimationFrame(step)
    return () => window.cancelAnimationFrame(animFrame)
  }, [value, durationMs])

  return (
    <span className={className}>
      {prefix}
      {displayValue.toLocaleString('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
      {suffix}
    </span>
  )
}

const AnimatedCounter = memo(AnimatedCounterComponent)
export default AnimatedCounter
