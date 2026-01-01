"use client"

import { useQuery } from '@tanstack/react-query'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ActivityLog as ActivityLogType } from '@/lib/types'
import api from '@/lib/api'
import { format } from 'date-fns'
import { Activity, CheckCircle, XCircle, Clock } from 'lucide-react'

export function ActivityLog() {
  const { data, isLoading } = useQuery({
    queryKey: ['activity'],
    queryFn: async () => {
      const response = await api.get('/activity', {
        params: { page_size: 50 },
      })
      return response.data
    },
  })

  const logs = data?.logs || []

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="h-4 w-4 text-green-500" />
      case 'failed':
        return <XCircle className="h-4 w-4 text-red-500" />
      default:
        return <Clock className="h-4 w-4 text-yellow-500" />
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'success':
        return <Badge variant="success">Success</Badge>
      case 'failed':
        return <Badge variant="destructive">Failed</Badge>
      default:
        return <Badge variant="secondary">{status}</Badge>
    }
  }

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Activity Log</CardTitle>
          <CardDescription>Recent activity and call attempts</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-4 animate-pulse">
                <div className="h-4 w-4 bg-muted rounded"></div>
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-muted rounded w-3/4"></div>
                  <div className="h-3 bg-muted rounded w-1/2"></div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  if (logs.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Activity Log</CardTitle>
          <CardDescription>Recent activity and call attempts</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <div className="rounded-full bg-muted p-4 mb-4">
            <Activity className="h-8 w-8 text-muted-foreground" />
          </div>
          <CardTitle className="mb-2">No activity yet</CardTitle>
          <CardDescription>
            Activity logs will appear here when reminders are created or calls are made
          </CardDescription>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Activity Log</CardTitle>
        <CardDescription>Recent activity and call attempts</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {logs.map((log: ActivityLogType) => (
            <div
              key={log.id}
              className="flex items-start gap-4 p-4 rounded-lg border bg-card"
            >
              <div className="mt-1">{getStatusIcon(log.status)}</div>
              <div className="flex-1 space-y-1">
                <div className="flex items-center justify-between">
                  <div className="font-medium">{log.action.replace(/_/g, ' ')}</div>
                  {getStatusBadge(log.status)}
                </div>
                {log.message && (
                  <p className="text-sm text-muted-foreground">{log.message}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  {format(new Date(log.created_at), 'MMM d, yyyy h:mm a')}
                </p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

