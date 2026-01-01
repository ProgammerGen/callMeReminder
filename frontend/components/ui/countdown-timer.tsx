"use client"

import { useEffect, useState } from 'react'
import { Clock } from 'lucide-react'
import { cn } from '@/lib/utils'

interface CountdownTimerProps {
  targetDate: string | Date
  className?: string
  showIcon?: boolean
  variant?: 'default' | 'compact' | 'minimal'
}

export function CountdownTimer({ 
  targetDate, 
  className,
  showIcon = true,
  variant = 'default'
}: CountdownTimerProps) {
  const [timeRemaining, setTimeRemaining] = useState<{
    days: number
    hours: number
    minutes: number
    seconds: number
    total: number
  } | null>(null)

  useEffect(() => {
    const calculateTimeRemaining = () => {
      // Use current time in UTC for accurate comparison
      // targetDate should be a Date object or ISO string from the backend (UTC)
      const now = Date.now() // Current time in milliseconds (UTC-based)
      const target = typeof targetDate === 'string' 
        ? new Date(targetDate).getTime() // Parse ISO string (handles UTC correctly)
        : targetDate.getTime() // Already a Date object
      const difference = target - now

      if (difference <= 0) {
        setTimeRemaining({
          days: 0,
          hours: 0,
          minutes: 0,
          seconds: 0,
          total: 0,
        })
        return
      }

      const days = Math.floor(difference / (1000 * 60 * 60 * 24))
      const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
      const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60))
      const seconds = Math.floor((difference % (1000 * 60)) / 1000)

      setTimeRemaining({
        days,
        hours,
        minutes,
        seconds,
        total: difference,
      })
    }

    calculateTimeRemaining()
    const interval = setInterval(calculateTimeRemaining, 1000)

    return () => clearInterval(interval)
  }, [targetDate])

  if (!timeRemaining) {
    return (
      <div className={cn("flex items-center gap-2 text-sm text-muted-foreground", className)}>
        <div className="h-4 w-20 bg-muted animate-pulse rounded" />
      </div>
    )
  }

  if (timeRemaining.total <= 0) {
    return (
      <div className={cn("flex items-center gap-2 text-sm font-medium text-destructive", className)}>
        {showIcon && <Clock className="h-4 w-4" />}
        <span>Time's up!</span>
      </div>
    )
  }

  if (variant === 'minimal') {
    return (
      <div className={cn("flex items-center gap-1.5 text-xs font-medium", className)}>
        {showIcon && <Clock className="h-3 w-3" />}
        <span>
          {timeRemaining.days > 0 && `${timeRemaining.days}d `}
          {timeRemaining.hours}h {timeRemaining.minutes}m
        </span>
      </div>
    )
  }

  if (variant === 'compact') {
    return (
      <div className={cn("flex items-center gap-2 text-sm", className)}>
        {showIcon && <Clock className="h-4 w-4 text-primary" />}
        <div className="flex items-center gap-1.5">
          {timeRemaining.days > 0 && (
            <span className="font-semibold text-primary">{timeRemaining.days}d</span>
          )}
          <span className="font-semibold text-primary">{timeRemaining.hours}h</span>
          <span className="font-semibold text-primary">{timeRemaining.minutes}m</span>
          <span className="text-muted-foreground">{timeRemaining.seconds}s</span>
        </div>
      </div>
    )
  }

  return (
    <div className={cn("flex items-center gap-3", className)}>
      {showIcon && <Clock className="h-5 w-5 text-primary animate-pulse-slow" />}
      <div className="flex items-center gap-4">
        {timeRemaining.days > 0 && (
          <div className="flex flex-col items-center">
            <span className="text-2xl font-bold text-primary">{timeRemaining.days}</span>
            <span className="text-xs text-muted-foreground uppercase tracking-wide">Days</span>
          </div>
        )}
        <div className="flex flex-col items-center">
          <span className="text-2xl font-bold text-primary">{String(timeRemaining.hours).padStart(2, '0')}</span>
          <span className="text-xs text-muted-foreground uppercase tracking-wide">Hours</span>
        </div>
        <div className="flex flex-col items-center">
          <span className="text-2xl font-bold text-primary">{String(timeRemaining.minutes).padStart(2, '0')}</span>
          <span className="text-xs text-muted-foreground uppercase tracking-wide">Minutes</span>
        </div>
        <div className="flex flex-col items-center">
          <span className="text-2xl font-bold text-accent">{String(timeRemaining.seconds).padStart(2, '0')}</span>
          <span className="text-xs text-muted-foreground uppercase tracking-wide">Seconds</span>
        </div>
      </div>
    </div>
  )
}

