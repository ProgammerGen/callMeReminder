"use client"

import { useState, useRef, useEffect } from 'react'
import { Calendar } from 'lucide-react'
import { format } from 'date-fns'
import { cn } from '@/lib/utils'
import { Button } from './button'

interface DatePickerProps {
  value?: string
  onChange: (date: string) => void
  minDate?: Date
  className?: string
  placeholder?: string
}

export function DatePicker({
  value,
  onChange,
  minDate,
  className,
  placeholder = "Select date"
}: DatePickerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [selectedDate, setSelectedDate] = useState<Date | null>(
    value ? new Date(value) : null
  )
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (value) {
      setSelectedDate(new Date(value))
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

  const today = new Date()
  today.setHours(0, 0, 0, 0) // Set to start of day for comparison
  const min = minDate ? (() => {
    const min = new Date(minDate)
    min.setHours(0, 0, 0, 0)
    return min
  })() : today
  const currentMonth = selectedDate || today
  const [displayMonth, setDisplayMonth] = useState(currentMonth)

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear()
    const month = date.getMonth()
    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)
    const daysInMonth = lastDay.getDate()
    const startingDayOfWeek = firstDay.getDay()

    const days: (number | null)[] = []
    
    // Add empty cells for days before the first day of the month
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null)
    }
    
    // Add days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      days.push(day)
    }
    
    return days
  }

  const handleDateSelect = (day: number) => {
    const newDate = new Date(displayMonth.getFullYear(), displayMonth.getMonth(), day)
    setSelectedDate(newDate)
    onChange(format(newDate, 'yyyy-MM-dd'))
    setIsOpen(false)
  }

  const isDateDisabled = (day: number) => {
    const date = new Date(displayMonth.getFullYear(), displayMonth.getMonth(), day)
    date.setHours(0, 0, 0, 0)
    // Allow today and future dates, disable only past dates
    return date < min
  }

  const isDateSelected = (day: number) => {
    if (!selectedDate) return false
    return (
      day === selectedDate.getDate() &&
      displayMonth.getMonth() === selectedDate.getMonth() &&
      displayMonth.getFullYear() === selectedDate.getFullYear()
    )
  }

  const navigateMonth = (direction: 'prev' | 'next') => {
    setDisplayMonth(prev => {
      const newDate = new Date(prev)
      if (direction === 'prev') {
        newDate.setMonth(prev.getMonth() - 1)
      } else {
        newDate.setMonth(prev.getMonth() + 1)
      }
      return newDate
    })
  }

  const days = getDaysInMonth(displayMonth)
  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ]

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <Button
        type="button"
        variant="outline"
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "w-full justify-start text-left font-normal",
          !selectedDate && "text-muted-foreground"
        )}
      >
        <Calendar className="mr-2 h-4 w-4" />
        {selectedDate ? format(selectedDate, 'PPP') : <span>{placeholder}</span>}
      </Button>

      {isOpen && (
        <div className="absolute z-50 mt-2 w-auto rounded-lg border bg-popover p-4 shadow-lg animate-scale-in">
          <div className="flex items-center justify-between mb-4">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => navigateMonth('prev')}
              className="h-8 w-8"
            >
              ←
            </Button>
            <div className="font-semibold">
              {months[displayMonth.getMonth()]} {displayMonth.getFullYear()}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => navigateMonth('next')}
              className="h-8 w-8"
            >
              →
            </Button>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-2">
            {weekDays.map(day => (
              <div key={day} className="text-center text-xs font-medium text-muted-foreground p-2">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {days.map((day, index) => {
              if (day === null) {
                return <div key={`empty-${index}`} className="p-2" />
              }

              const disabled = isDateDisabled(day)
              const selected = isDateSelected(day)

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => !disabled && handleDateSelect(day)}
                  disabled={disabled}
                  className={cn(
                    "h-9 w-9 rounded-md text-sm transition-colors",
                    "hover:bg-accent hover:text-accent-foreground",
                    "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
                    disabled && "opacity-50 cursor-not-allowed",
                    selected && "bg-primary text-primary-foreground font-semibold",
                    !selected && !disabled && "hover:bg-accent"
                  )}
                >
                  {day}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

