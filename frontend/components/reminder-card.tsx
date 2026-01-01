"use client"

import { useState } from 'react'
import { Card, CardContent, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Reminder, ReminderStatus } from '@/lib/types'
import { formatPhoneNumber } from '@/lib/utils'
import { formatInTimeZone, zonedTimeToUtc } from 'date-fns-tz'
import { EditReminderDialog } from './edit-reminder-dialog'
import { SnoozeDialog } from './snooze-dialog'
import { CountdownTimer } from '@/components/ui/countdown-timer'
import { Trash2, Edit, Clock, Phone, MessageSquare, MoreVertical, ChevronDown, ChevronUp } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'

interface ReminderCardProps {
  reminder: Reminder
  onDelete: () => void
}

export function ReminderCard({ reminder, onDelete }: ReminderCardProps) {
  const [showDetails, setShowDetails] = useState(false)
  
  const targetTimezone = reminder.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone
  
  // For snoozed reminders, use snoozed_until if available, otherwise use scheduled_at
  // For other reminders, use scheduled_at
  const dateStr = reminder.status === ReminderStatus.SNOOZED && reminder.snoozed_until
    ? reminder.snoozed_until
    : reminder.scheduled_at
  
  // Parse the naive datetime string and interpret it in the user's timezone
  // Extract date components: "2025-12-31T12:55:00" -> year, month, day, hour, minute, second
  const dateMatch = dateStr.match(/(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/)
  
  let targetDate: Date
  if (dateMatch) {
    const [_, year, month, day, hour, minute, second] = dateMatch
    // Create a date string that represents this time in the user's timezone
    // We'll create a local date and then use zonedTimeToUtc to properly convert it
    const localDateStr = `${year}-${month}-${day} ${hour}:${minute}:${second}`
    const localDate = new Date(localDateStr)
    // Convert from user's timezone to UTC (this creates the correct Date object)
    targetDate = zonedTimeToUtc(localDate, targetTimezone)
  } else {
    // Fallback: parse as-is
    targetDate = new Date(dateStr)
  }
  
  // Also parse scheduled_at for display purposes
  const scheduledDateStr = reminder.scheduled_at
  const scheduledDateMatch = scheduledDateStr.match(/(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/)
  
  let scheduledDate: Date
  if (scheduledDateMatch) {
    const [_, year, month, day, hour, minute, second] = scheduledDateMatch
    const localDateStr = `${year}-${month}-${day} ${hour}:${minute}:${second}`
    const localDate = new Date(localDateStr)
    scheduledDate = zonedTimeToUtc(localDate, targetTimezone)
  } else {
    scheduledDate = new Date(scheduledDateStr)
  }
  
  // Format in the reminder's timezone for display
  // formatInTimeZone converts from the Date's internal UTC to the target timezone
  const formattedDate = formatInTimeZone(
    scheduledDate,
    targetTimezone,
    'MMM d, yyyy h:mm a'
  )

  // Get border color based on status
  const getBorderColor = () => {
    switch (reminder.status) {
      case ReminderStatus.SCHEDULED:
        return 'border-l-blue-500'
      case ReminderStatus.COMPLETED:
        return 'border-l-green-700 dark:border-l-green-600'
      case ReminderStatus.FAILED:
        return 'border-l-red-500'
      case ReminderStatus.SNOOZED:
        return 'border-l-green-400 dark:border-l-green-500'
      default:
        return 'border-l-border'
    }
  }

  const getStatusBadge = () => {
    const baseClasses = "font-semibold"
    switch (reminder.status) {
      case ReminderStatus.SCHEDULED:
        return <Badge className={cn("bg-primary/10 text-primary border-primary/20", baseClasses)}>Scheduled</Badge>
      case ReminderStatus.COMPLETED:
        return <Badge className={cn("bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20", baseClasses)}>Completed</Badge>
      case ReminderStatus.FAILED:
        return <Badge className={cn("bg-destructive/10 text-destructive border-destructive/20", baseClasses)}>Failed</Badge>
      case ReminderStatus.SNOOZED:
        return <Badge className={cn("bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 border-yellow-500/20", baseClasses)}>Snoozed</Badge>
      default:
        return <Badge>{reminder.status}</Badge>
    }
  }

  return (
    <Card className={cn(
      "group hover:shadow-lg transition-all duration-300 border-2 border-l-4",
      getBorderColor(),
      "animate-slide-up"
    )}>
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-4">
          {/* Left side - Main content */}
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex items-center gap-3 flex-wrap">
              <CardTitle className="text-base font-semibold line-clamp-1 group-hover:text-primary transition-colors">
                {reminder.title}
              </CardTitle>
              {getStatusBadge()}
              {reminder.recurrence_type !== 'none' && (
                <Badge variant="secondary" className="text-xs">
                  🔁 {reminder.recurrence_type}
                </Badge>
              )}
            </div>
            
            <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
              <div className="flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5" />
                <span>{formatPhoneNumber(reminder.phone_number)}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                <span>{formattedDate}</span>
              </div>
              {(reminder.status === ReminderStatus.SCHEDULED || reminder.status === ReminderStatus.SNOOZED) && (
                <div className="flex items-center gap-1.5">
                  <CountdownTimer 
                    targetDate={targetDate} 
                    variant="compact"
                    className="justify-start"
                  />
                </div>
              )}
              {reminder.snooze_count > 0 && (
                <div className="flex items-center gap-1.5 text-xs">
                  <Clock className="h-3 w-3" />
                  <span>Snoozed {reminder.snooze_count} time{reminder.snooze_count > 1 ? 's' : ''}</span>
                </div>
              )}
            </div>
          </div>

          {/* Right side - Actions */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowDetails(!showDetails)}
              className="h-8 px-3 text-xs"
            >
              {showDetails ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5 mr-1.5" />
                  Hide details
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5 mr-1.5" />
                  Show details
                </>
              )}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-8 w-8"
                >
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="animate-scale-in">
                {reminder.status === ReminderStatus.SCHEDULED && (
                  <>
                    <EditReminderDialog reminder={reminder}>
                      <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                        <Edit className="h-4 w-4 mr-2" />
                        Edit
                      </DropdownMenuItem>
                    </EditReminderDialog>
                    <SnoozeDialog reminder={reminder}>
                      <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                        <Clock className="h-4 w-4 mr-2" />
                        Snooze
                      </DropdownMenuItem>
                    </SnoozeDialog>
                  </>
                )}
                <DropdownMenuItem
                  onClick={onDelete}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Expandable description */}
        {showDetails && (
          <div className="mt-4 pt-4 border-t animate-fade-in">
            <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
              <MessageSquare className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm text-foreground leading-relaxed break-words whitespace-pre-wrap min-w-0 flex-1">
                {reminder.message}
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
