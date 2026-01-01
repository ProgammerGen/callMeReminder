"use client"

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ReminderCard } from '@/components/reminder-card'
import { CreateReminderDialog } from '@/components/create-reminder-dialog'
import { ActivityLog } from '@/components/activity-log'
import { CalendarView } from '@/components/calendar-view'
import DashboardHeader from '@/components/dashboard-header'
import { DashboardSidebar } from '@/components/dashboard-sidebar'
import DashboardStats from '@/components/dashboard-stats'
import { EmptyState } from '@/components/ui/empty-state'
import { useAuthStore } from '@/store/useAuthStore'
import { getAuthToken } from '@/lib/auth'
import api from '@/lib/api'
import { Reminder, ReminderStatus } from '@/lib/types'
import { Plus, Search, LogOut, Calendar, List, Activity, Bell, Loader2, ArrowUp, ArrowDown } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { connectWebSocket, disconnectWebSocket } from '@/lib/websocket'
import { cn } from '@/lib/utils'

export default function DashboardPage() {
  const router = useRouter()
  const { logout } = useAuthStore()
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const [searchQuery, setSearchQuery] = useState('')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc')
  const [statusFilter, setStatusFilter] = useState<ReminderStatus | 'all'>('all')
  const [activeTab, setActiveTab] = useState('list')
  const [isCheckingAuth, setIsCheckingAuth] = useState(true)

  // Authentication check effect
  useEffect(() => {
    const checkAuth = () => {
      const token = getAuthToken()
      if (!token) {
        router.replace('/login')
        return
      }
      setIsCheckingAuth(false)
    }
    
    checkAuth()
  }, [router])

  // Fetch all reminders for status counts (always fetch all, no filters)
  // Disable query if not authenticated to prevent unnecessary API calls
  const { data: allRemindersData } = useQuery({
    queryKey: ['reminders', 'all'],
    queryFn: async () => {
      const response = await api.get('/reminders')
      return response.data
    },
    enabled: !isCheckingAuth,
  })

  // Fetch filtered reminders for display
  const { data: remindersData, isLoading } = useQuery({
    queryKey: ['reminders', statusFilter, searchQuery, sortOrder],
    queryFn: async () => {
      const params: any = {}
      if (statusFilter !== 'all') {
        params.status = statusFilter
      }
      if (searchQuery) {
        params.search = searchQuery
      }
      if (sortOrder) {
        params.sort_by = sortOrder
      }
      const response = await api.get('/reminders', { params })
      return response.data
    },
    enabled: !isCheckingAuth,
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/reminders/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reminders'] })
      toast({
        title: 'Reminder deleted',
        description: 'The reminder has been removed.',
      })
    },
  })

  // WebSocket connection effect - only connect if authenticated
  useEffect(() => {
    if (isCheckingAuth) return

    // Connect WebSocket for real-time updates (if enabled)
    const socket = connectWebSocket()
    
    if (socket) {
      socket.on('reminder_updated', () => {
        queryClient.invalidateQueries({ queryKey: ['reminders'] })
      })

      socket.on('reminder_created', () => {
        queryClient.invalidateQueries({ queryKey: ['reminders'] })
        toast({
          title: 'Reminder created',
          description: 'Your reminder has been scheduled successfully.',
        })
      })
    }

    return () => {
      if (socket) {
        disconnectWebSocket()
      }
    }
  }, [isCheckingAuth, queryClient, toast])

  // Show loading state while checking authentication
  if (isCheckingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-muted/20">
        <div className="flex flex-col items-center gap-4">
          <div className="rounded-lg bg-primary/10 p-4">
            <Loader2 className="h-8 w-8 text-primary animate-spin" />
          </div>
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  const handleLogout = () => {
    logout()
    router.push('/login')
  }

  // Use all reminders for counts (always accurate regardless of filter)
  const allReminders = allRemindersData?.reminders || []
  
  // Use filtered reminders for display
  const reminders = remindersData?.reminders || []
  const filteredReminders = reminders.filter((r: Reminder) => {
    // Additional client-side filtering if needed (though API already filters by status)
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      return (
        r.title.toLowerCase().includes(query) ||
        r.message.toLowerCase().includes(query)
      )
    }
    return true
  })

  // Calculate counts from ALL reminders (not filtered ones)
  const statusCounts = {
    all: allReminders.length,
    scheduled: allReminders.filter((r: Reminder) => r.status === ReminderStatus.SCHEDULED).length,
    completed: allReminders.filter((r: Reminder) => r.status === ReminderStatus.COMPLETED).length,
    failed: allReminders.filter((r: Reminder) => r.status === ReminderStatus.FAILED).length,
    snoozed: allReminders.filter((r: Reminder) => r.status === ReminderStatus.SNOOZED).length,
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20 flex">
      <DashboardSidebar
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        statusCounts={statusCounts}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <DashboardHeader />

        <main className="flex-1 px-6 py-8 space-y-8 overflow-y-auto">
        {/* Stats Cards */}
        <DashboardStats statusFilter={statusFilter} setStatusFilter={setStatusFilter} statusCounts={statusCounts} />

        {/* Search and Create */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="flex-1 max-w-md">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search reminders..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-12 h-11"
              />

              <button
                aria-label="Toggle sort order"
                title={`Sort by scheduled date (${sortOrder === 'asc' ? 'ascending' : 'descending'})`}
                onClick={() => setSortOrder((s) => (s === 'asc' ? 'desc' : 'asc'))}
                className="absolute right-2 top-1/2 transform -translate-y-1/2 flex items-center justify-center w-8 h-8 rounded-md hover:bg-muted/10"
              >
                {sortOrder === 'asc' ? (
                  <ArrowUp className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ArrowDown className="h-4 w-4 text-muted-foreground" />
                )}
              </button>
            </div>
          </div>
          <CreateReminderDialog>
            <Button className="gap-2 h-11 animate-scale-in">
              <Plus className="h-4 w-4" />
              Create Reminder
            </Button>
          </CreateReminderDialog>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-3 lg:w-auto">
            <TabsTrigger value="list" className="gap-2">
              <List className="h-4 w-4" />
              List View
            </TabsTrigger>
            <TabsTrigger value="calendar" className="gap-2">
              <Calendar className="h-4 w-4" />
              Calendar
            </TabsTrigger>
            <TabsTrigger value="activity" className="gap-2">
              <Activity className="h-4 w-4" />
              Activity
            </TabsTrigger>
          </TabsList>

          <TabsContent value="list" className="space-y-6">
            {/* Reminders Grid */}
            {isLoading ? (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <Card key={i} className="animate-pulse">
                    <div className="p-6 space-y-4">
                      <div className="h-4 bg-muted rounded w-3/4"></div>
                      <div className="h-3 bg-muted rounded w-1/2"></div>
                      <div className="h-20 bg-muted rounded"></div>
                    </div>
                  </Card>
                ))}
              </div>
            ) : filteredReminders.length === 0 ? (
              <Card className="animate-fade-in">
                <EmptyState
                  icon={<Bell className="h-8 w-8 text-muted-foreground" />}
                  title={searchQuery || statusFilter !== 'all' ? 'No reminders found' : 'No reminders yet'}
                  description={
                    searchQuery || statusFilter !== 'all'
                      ? 'Try adjusting your search or filters'
                      : 'Create your first reminder to get started with automated call reminders'
                  }
                  action={
                    !searchQuery && statusFilter === 'all' ? (
                      <CreateReminderDialog>
                        <Button className="gap-2">
                          <Plus className="h-4 w-4" />
                          Create Your First Reminder
                        </Button>
                      </CreateReminderDialog>
                    ) : null
                  }
                />
              </Card>
            ) : (
              <div className="space-y-4">
                {filteredReminders.map((reminder: Reminder, index: number) => (
                  <div
                    key={reminder.id}
                    className="animate-slide-up"
                    style={{ animationDelay: `${index * 0.05}s` }}
                  >
                    <ReminderCard
                      reminder={reminder}
                      onDelete={() => deleteMutation.mutate(reminder.id)}
                    />
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="calendar" className="animate-fade-in">
            <CalendarView reminders={reminders} />
          </TabsContent>

          <TabsContent value="activity" className="animate-fade-in">
            <ActivityLog />
          </TabsContent>
        </Tabs>
        </main>
      </div>
    </div>
  )
}
