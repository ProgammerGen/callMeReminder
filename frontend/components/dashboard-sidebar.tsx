"use client"

import { Button } from '@/components/ui/button'
import { ReminderStatus } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Bell, CheckCircle2, XCircle, Clock, List } from 'lucide-react'

interface DashboardSidebarProps {
  statusFilter: ReminderStatus | 'all'
  onStatusFilterChange: (status: ReminderStatus | 'all') => void
  statusCounts: {
    all: number
    scheduled: number
    completed: number
    failed: number
    snoozed: number
  }
}

export function DashboardSidebar({
  statusFilter,
  onStatusFilterChange,
  statusCounts,
}: DashboardSidebarProps) {
  const filterOptions = [
    {
      value: 'all' as const,
      label: 'All',
      icon: List,
      count: statusCounts.all,
    },
    {
      value: ReminderStatus.SCHEDULED,
      label: 'Scheduled',
      icon: Clock,
      count: statusCounts.scheduled,
    },
    {
      value: ReminderStatus.COMPLETED,
      label: 'Completed',
      icon: CheckCircle2,
      count: statusCounts.completed,
    },
    {
      value: ReminderStatus.FAILED,
      label: 'Failed',
      icon: XCircle,
      count: statusCounts.failed,
    },
    {
      value: ReminderStatus.SNOOZED,
      label: 'Snoozed',
      icon: Bell,
      count: statusCounts.snoozed,
    },
  ]

  return (
    <aside className="hidden md:block w-64 border-r bg-card/50 backdrop-blur supports-[backdrop-filter]:bg-card/50 h-screen sticky top-0 overflow-y-auto">
      <div className="p-6 space-y-2">
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="rounded-lg bg-primary/10 p-2">
              <Bell className="h-5 w-5 text-primary" />
            </div>
            <h2 className="text-lg font-semibold">Filters</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Filter reminders by status
          </p>
        </div>

        <nav className="space-y-1">
          {filterOptions.map((option) => {
            const Icon = option.icon
            const isActive = statusFilter === option.value

            return (
              <Button
                key={option.value}
                variant={isActive ? 'default' : 'ghost'}
                className={cn(
                  'w-full justify-start gap-3 h-auto py-3 px-4',
                  isActive && 'bg-primary text-primary-foreground shadow-sm'
                )}
                onClick={() => onStatusFilterChange(option.value)}
              >
                <Icon className={cn('h-4 w-4', isActive && 'text-primary-foreground')} />
                <span className="flex-1 text-left font-medium">{option.label}</span>
                <span
                  className={cn(
                    'text-xs px-2 py-0.5 rounded-full',
                    isActive
                      ? 'bg-primary-foreground/20 text-primary-foreground'
                      : 'bg-muted text-muted-foreground'
                  )}
                >
                  {option.count}
                </span>
              </Button>
            )
          })}
        </nav>
      </div>
    </aside>
  )
}

