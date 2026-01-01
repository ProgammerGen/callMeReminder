"use client"

import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { ReminderStatus } from '@/lib/types'
import React from 'react'

type Props = {
  statusFilter: ReminderStatus | 'all'
  setStatusFilter: (v: ReminderStatus | 'all') => void
  statusCounts: {
    all: number
    scheduled: number
    completed: number
    failed: number
    snoozed: number
  }
}

export default function DashboardStats({ statusFilter, setStatusFilter, statusCounts }: Props) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
      <Card
        className={cn(
          "p-4 border-2 transition-all cursor-pointer animate-fade-in",
          statusFilter === 'all'
            ? "border-primary bg-primary/5 shadow-md"
            : "hover:border-primary/50 hover:shadow-sm"
        )}
        onClick={() => setStatusFilter('all')}
      >
        <div className={cn("text-2xl font-bold", statusFilter === 'all' ? "text-primary" : "text-primary")}>{statusCounts.all}</div>
        <div className="text-sm text-muted-foreground">Total Reminders</div>
      </Card>

      <Card
        className={cn(
          "p-4 border-2 transition-all cursor-pointer animate-fade-in",
          statusFilter === ReminderStatus.SCHEDULED
            ? "border-primary bg-primary/5 shadow-md"
            : "hover:border-primary/50 hover:shadow-sm"
        )}
        onClick={() => setStatusFilter(ReminderStatus.SCHEDULED)}
        style={{ animationDelay: '0.1s' }}
      >
        <div className={cn("text-2xl font-bold", statusFilter === ReminderStatus.SCHEDULED ? "text-primary" : "text-primary")}>{statusCounts.scheduled}</div>
        <div className="text-sm text-muted-foreground">Scheduled</div>
      </Card>

      <Card
        className={cn(
          "p-4 border-2 transition-all cursor-pointer animate-fade-in",
          statusFilter === ReminderStatus.COMPLETED
            ? "border-green-500 bg-green-500/5 shadow-md"
            : "hover:border-green-500/50 hover:shadow-sm"
        )}
        onClick={() => setStatusFilter(ReminderStatus.COMPLETED)}
        style={{ animationDelay: '0.2s' }}
      >
        <div className={cn("text-2xl font-bold", statusFilter === ReminderStatus.COMPLETED ? "text-green-600 dark:text-green-400" : "text-green-600 dark:text-green-400")}>{statusCounts.completed}</div>
        <div className="text-sm text-muted-foreground">Completed</div>
      </Card>

      <Card
        className={cn(
          "p-4 border-2 transition-all cursor-pointer animate-fade-in",
          statusFilter === ReminderStatus.FAILED
            ? "border-destructive bg-destructive/5 shadow-md"
            : "hover:border-destructive/50 hover:shadow-sm"
        )}
        onClick={() => setStatusFilter(ReminderStatus.FAILED)}
        style={{ animationDelay: '0.3s' }}
      >
        <div className={cn("text-2xl font-bold", statusFilter === ReminderStatus.FAILED ? "text-destructive" : "text-destructive")}>{statusCounts.failed}</div>
        <div className="text-sm text-muted-foreground">Failed</div>
      </Card>

      <Card
        className={cn(
          "p-4 border-2 transition-all cursor-pointer animate-fade-in",
          statusFilter === ReminderStatus.SNOOZED
            ? "border-green-400 dark:border-green-500 bg-green-400/5 dark:bg-green-500/5 shadow-md"
            : "hover:border-green-400/50 dark:hover:border-green-500/50 hover:shadow-sm"
        )}
        onClick={() => setStatusFilter(ReminderStatus.SNOOZED)}
        style={{ animationDelay: '0.4s' }}
      >
        <div className={cn("text-2xl font-bold", statusFilter === ReminderStatus.SNOOZED ? "text-green-400 dark:text-green-500" : "text-green-400 dark:text-green-500")}>{statusCounts.snoozed}</div>
        <div className="text-sm text-muted-foreground">Snoozed</div>
      </Card>
    </div>
  )
}
