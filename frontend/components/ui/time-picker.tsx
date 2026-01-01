"use client"

import { useState, useRef, useEffect } from 'react'
import { Clock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from './button'

interface TimePickerProps {
  value?: string
  onChange: (time: string) => void
  className?: string
  placeholder?: string
  selectedDate?: string // Date in YYYY-MM-DD format to determine min time
}

export function TimePicker({
  value,
  onChange,
  className,
  placeholder = "Select time",
  selectedDate
}: TimePickerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [selectedTime, setSelectedTime] = useState<{ hour: number; minute: number } | null>(
    value ? parseTime(value) : null
  )
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (value) {
      setSelectedTime(parseTime(value))
    }
  }, [value])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  function parseTime(timeString: string): { hour: number; minute: number } {
    const [hours, minutes] = timeString.split(':').map(Number)
    return { hour: hours || 0, minute: minutes || 0 }
  }

  function formatTime(hour: number, minute: number): string {
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
  }

  function formatDisplayTime(hour: number, minute: number): string {
    const period = hour >= 12 ? 'PM' : 'AM'
    const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour
    return `${displayHour}:${String(minute).padStart(2, '0')} ${period}`
  }

  const handleTimeSelect = (hour: number, minute: number) => {
    setSelectedTime({ hour, minute })
    onChange(formatTime(hour, minute))
    setIsOpen(false)
  }

  // Calculate minimum time if today is selected (current time + 1 minute)
  const getMinTime = () => {
    if (!selectedDate) return null
    
    const today = new Date()
    // Parse selectedDate (YYYY-MM-DD format) as local date
    const [year, month, day] = selectedDate.split('-').map(Number)
    const selectedDateObj = new Date(year, month - 1, day) // month is 0-indexed
    
    // Normalize both dates to start of day for comparison (ignore time)
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate())
    const selectedStart = new Date(selectedDateObj.getFullYear(), selectedDateObj.getMonth(), selectedDateObj.getDate())
    
    // Check if selected date is today
    const isToday = todayStart.getTime() === selectedStart.getTime()
    
    if (!isToday) return null
    
    // Return minimum time (current time + 1 minute)
    const minTime = new Date(today.getTime() + 1 * 60 * 1000)
    return {
      hour: minTime.getHours(),
      minute: minTime.getMinutes()
    }
  }

  const minTime = getMinTime()

  const isTimeDisabled = (hour: number, minute: number) => {
    if (!minTime) return false
    
    const timeMinutes = hour * 60 + minute
    const minTimeMinutes = minTime.hour * 60 + minTime.minute
    
    return timeMinutes < minTimeMinutes
  }

  // Check if an hour has any valid minutes available
  const isHourDisabled = (hour: number) => {
    if (!minTime) return false
    
    // If the hour is before the minimum hour, disable it
    if (hour < minTime.hour) return true
    
    // If the hour is after the minimum hour, enable it (has valid minutes)
    if (hour > minTime.hour) return false
    
    // If it's the same hour, check if there are any valid minutes
    // Check the last minute of the hour (59) - if that's valid, the hour has valid minutes
    return isTimeDisabled(hour, 59)
  }

  const hours = Array.from({ length: 24 }, (_, i) => i)
  const minutes = Array.from({ length: 60 }, (_, i) => i)

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <Button
        type="button"
        variant="outline"
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "w-full justify-start text-left font-normal",
          !selectedTime && "text-muted-foreground"
        )}
      >
        <Clock className="mr-2 h-4 w-4" />
        {selectedTime ? formatDisplayTime(selectedTime.hour, selectedTime.minute) : <span>{placeholder}</span>}
      </Button>

      {isOpen && (
        <div className="absolute z-50 mt-2 w-64 rounded-lg border bg-popover p-4 shadow-lg animate-scale-in">
          <div className="grid grid-cols-2 gap-4 max-h-64 overflow-y-auto">
            {/* Hours */}
            <div>
              <div className="text-xs font-semibold text-muted-foreground mb-2 px-2">Hour</div>
              <div className="space-y-1 max-h-48 overflow-y-auto">
                {hours.map(hour => {
                  const hourDisabled = isHourDisabled(hour)
                  
                  return (
                    <button
                      key={hour}
                      type="button"
                      onClick={() => {
                        if (!hourDisabled) {
                          // When selecting an hour, set to the minimum valid minute for that hour, or 0 if hour is in the future
                          let defaultMinute = 0
                          if (minTime && hour === minTime.hour) {
                            defaultMinute = minTime.minute
                          }
                          handleTimeSelect(hour, defaultMinute)
                        }
                      }}
                      disabled={hourDisabled}
                      className={cn(
                        "w-full px-3 py-2 rounded-md text-sm transition-colors text-left",
                        "hover:bg-accent hover:text-accent-foreground",
                        "focus:outline-none focus:ring-2 focus:ring-ring",
                        selectedTime?.hour === hour && "bg-primary text-primary-foreground font-semibold",
                        hourDisabled && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      {formatDisplayTime(hour, 0).split(':')[0]} {hour >= 12 ? 'PM' : 'AM'}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Minutes */}
            <div>
              <div className="text-xs font-semibold text-muted-foreground mb-2 px-2">Minute</div>
              <div className="space-y-1 max-h-48 overflow-y-auto">
                {minutes.map(minute => {
                  const hour = selectedTime?.hour ?? (minTime?.hour ?? 0)
                  const disabled = isTimeDisabled(hour, minute)
                  
                  return (
                    <button
                      key={minute}
                      type="button"
                      onClick={() => {
                        if (!disabled) {
                          handleTimeSelect(hour, minute)
                        }
                      }}
                      disabled={disabled}
                      className={cn(
                        "w-full px-3 py-2 rounded-md text-sm transition-colors text-left",
                        "hover:bg-accent hover:text-accent-foreground",
                        "focus:outline-none focus:ring-2 focus:ring-ring",
                        selectedTime?.minute === minute && "bg-primary text-primary-foreground font-semibold",
                        disabled && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      {String(minute).padStart(2, '0')}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

