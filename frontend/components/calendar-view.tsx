"use client"

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Reminder, ReminderStatus } from '@/lib/types'
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isToday, addDays, addWeeks, addMonths, addYears, isAfter, isBefore, isEqual, parseISO, startOfDay, endOfDay } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface CalendarViewProps {
  reminders: Reminder[]
}

export function CalendarView({ reminders }: CalendarViewProps) {
  const [currentDate, setCurrentDate] = useState(new Date())

  const monthStart = startOfMonth(currentDate)
  const monthEnd = endOfMonth(currentDate)
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd })

  // Expand recurring reminders into occurrences within the visible date range
  const expandRemindersForRange = (reminders: Reminder[], rangeStart: Date, rangeEnd: Date) => {
    const occurrences: Array<Reminder & { occurrence_at: string }> = []

    // Normalize range to day boundaries so timezone differences don't hide occurrences
    const startDay = startOfDay(rangeStart)
    const endDay = endOfDay(rangeEnd)

    reminders.forEach((reminder) => {
      const origDateRaw = parseISO(reminder.scheduled_at)
      const origDate = startOfDay(origDateRaw)

      // Helper to push an occurrence copy with occurrence_at
      const pushOccurrence = (date: Date) => {
        occurrences.push({ ...reminder, occurrence_at: startOfDay(date).toISOString() })
      }

      if (!reminder.recurrence_type || reminder.recurrence_type === 'none') {
        // Single occurrence
        if ((isEqual(origDate, startDay) || isAfter(origDate, startDay)) && (isEqual(origDate, endDay) || isBefore(origDate, endDay))) {
          pushOccurrence(origDate)
        }
        return
      }

      // Determine recurrence end bound (inclusive)
      let recurrenceEnd: Date | null = null
      if (reminder.recurrence_end_date) {
        recurrenceEnd = endOfDay(parseISO(reminder.recurrence_end_date))
      }

      // Start iterating from the original scheduled date
      let cursor = origDate

      // Fast-forward cursor to the first occurrence on/after startDay
      while (isBefore(cursor, startDay)) {
        switch (reminder.recurrence_type) {
          case 'daily':
            cursor = addDays(cursor, 1)
            break
          case 'weekly':
            cursor = addWeeks(cursor, 1)
            break
          case 'monthly':
            cursor = addMonths(cursor, 1)
            break
          case 'yearly':
            cursor = addYears(cursor, 1)
            break
          default:
            // Unknown recurrence type - bail out
            return
        }
        // safety bail to avoid infinite loops if recurrence_end_date prevents progression
        if (recurrenceEnd && isAfter(cursor, recurrenceEnd)) return
      }

      // Iterate and collect occurrences until endDay or recurrenceEnd
      while (!isAfter(cursor, endDay)) {
        if (!recurrenceEnd || !isAfter(cursor, recurrenceEnd)) {
          pushOccurrence(cursor)
        } else {
          break
        }

        switch (reminder.recurrence_type) {
          case 'daily':
            cursor = addDays(cursor, 1)
            break
          case 'weekly':
            cursor = addWeeks(cursor, 1)
            break
          case 'monthly':
            cursor = addMonths(cursor, 1)
            break
          case 'yearly':
            cursor = addYears(cursor, 1)
            break
          default:
            return
        }
        // safety bail
        if (recurrenceEnd && isAfter(cursor, recurrenceEnd)) break
      }
    })

    return occurrences
  }

  const occurrences = expandRemindersForRange(reminders, monthStart, monthEnd)

  const getRemindersForDay = (day: Date) => {
    return occurrences.filter((rem) => {
      const reminderDate = parseISO(rem.occurrence_at)
      return isSameDay(reminderDate, day)
    })
  }

  const getStatusColor = (status: ReminderStatus) => {
    switch (status) {
      case ReminderStatus.SCHEDULED:
        return 'bg-blue-500'
      case ReminderStatus.COMPLETED:
        return 'bg-green-500'
      case ReminderStatus.FAILED:
        return 'bg-red-500'
      case ReminderStatus.SNOOZED:
        return 'bg-yellow-500'
      default:
        return 'bg-gray-500'
    }
  }

  const previousMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1))
  }

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1))
  }

  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>{format(currentDate, 'MMMM yyyy')}</CardTitle>
            <CardDescription>View your reminders on a calendar</CardDescription>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="icon" onClick={previousMonth}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="icon" onClick={nextMonth}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-7 gap-2 mb-4">
          {weekDays.map((day) => (
            <div key={day} className="text-center text-sm font-medium text-muted-foreground">
              {day}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-2">
          {Array.from({ length: monthStart.getDay() }).map((_, i) => (
            <div key={`empty-${i}`} className="aspect-square" />
          ))}
          {days.map((day) => {
            const dayReminders = getRemindersForDay(day)
            return (
              <div
                key={day.toISOString()}
                className={`aspect-square border rounded-lg p-2 ${
                  isToday(day) ? 'bg-accent border-primary' : ''
                }`}
              >
                <div className="text-sm font-medium mb-1">{format(day, 'd')}</div>
                <div className="space-y-1">
                  {dayReminders.slice(0, 3).map((reminder) => (
                    <div
                      key={reminder.id}
                      className={`text-xs p-1 rounded ${getStatusColor(reminder.status)} text-white truncate`}
                      title={reminder.title}
                    >
                      {reminder.title}
                    </div>
                  ))}
                  {dayReminders.length > 3 && (
                    <div className="text-xs text-muted-foreground">
                      +{dayReminders.length - 3} more
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
        <div className="mt-4 flex gap-4 justify-center">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-blue-500"></div>
            <span className="text-sm">Scheduled</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-green-500"></div>
            <span className="text-sm">Completed</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-red-500"></div>
            <span className="text-sm">Failed</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-yellow-500"></div>
            <span className="text-sm">Snoozed</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

