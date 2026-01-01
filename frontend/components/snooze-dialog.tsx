"use client"

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import api from '@/lib/api'
import { Reminder } from '@/lib/types'

const snoozeSchema = z.object({
  minutes: z.number().min(1).max(1440), // 1 minute to 24 hours
})

type SnoozeForm = z.infer<typeof snoozeSchema>

interface SnoozeDialogProps {
  reminder: Reminder
  children: React.ReactNode
}

export function SnoozeDialog({ reminder, children }: SnoozeDialogProps) {
  const [open, setOpen] = useState(false)
  const queryClient = useQueryClient()
  const { toast } = useToast()

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<SnoozeForm>({
    resolver: zodResolver(snoozeSchema),
    defaultValues: {
      minutes: 15,
    },
  })

  const snoozeMutation = useMutation({
    mutationFn: async (minutes: number) => {
      const response = await api.post(`/reminders/${reminder.id}/snooze`, { minutes })
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reminders'] })
      toast({
        title: 'Reminder snoozed',
        description: 'Your reminder has been snoozed successfully.',
      })
      setOpen(false)
      reset()
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.response?.data?.detail || 'Failed to snooze reminder',
        variant: 'destructive',
      })
    },
  })

  const onSubmit = (data: SnoozeForm) => {
    snoozeMutation.mutate(data.minutes)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Snooze Reminder</DialogTitle>
          <DialogDescription>
            How many minutes would you like to snooze this reminder?
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="minutes">Minutes (1-1440)</Label>
            <Input
              id="minutes"
              type="number"
              min={1}
              max={1440}
              {...register('minutes', { valueAsNumber: true })}
              className={errors.minutes ? 'border-destructive' : ''}
            />
            {errors.minutes && (
              <p className="text-sm text-destructive">{errors.minutes.message}</p>
            )}
            <p className="text-xs text-muted-foreground">
              Quick options: 5, 15, 30, 60 minutes
            </p>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={snoozeMutation.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={snoozeMutation.isPending}>
              {snoozeMutation.isPending ? 'Snoozing...' : 'Snooze'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

