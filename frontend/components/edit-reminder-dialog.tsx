"use client"

import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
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
import { Textarea } from '@/components/ui/textarea'
import { FormField } from '@/components/ui/form-field'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { DatePicker } from '@/components/ui/date-picker'
import { TimePicker } from '@/components/ui/time-picker'
import PhoneInput from 'react-phone-number-input'
import 'react-phone-number-input/style.css'
import { formatInTimeZone, zonedTimeToUtc } from 'date-fns-tz'
import { useToast } from '@/hooks/use-toast'
import api from '@/lib/api'
import { Reminder, ReminderUpdate, RecurrenceType } from '@/lib/types'
import { updateReminderSchema, type UpdateReminderFormData } from '@/lib/validations'
import { ErrorHandler } from '@/lib/error-handler'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface EditReminderDialogProps {
  reminder: Reminder
  children: React.ReactNode
}

export function EditReminderDialog({ reminder, children }: EditReminderDialogProps) {
  const [open, setOpen] = useState(false)
  const queryClient = useQueryClient()
  const { toast } = useToast()
  
  // Parse naive datetime in user's timezone
  const parseScheduledDate = () => {
    const scheduledDateStr = reminder.scheduled_at
    const dateMatch = scheduledDateStr.match(/(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/)
    if (dateMatch) {
      const [_, year, month, day, hour, minute] = dateMatch
      const localDateStr = `${year}-${month}-${day} ${hour}:${minute}:00`
      const localDate = new Date(localDateStr)
      return zonedTimeToUtc(localDate, reminder.timezone)
    }
    return new Date(reminder.scheduled_at)
  }

  const scheduledDate = parseScheduledDate()
  
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    watch,
    setValue,
    reset,
    trigger,
  } = useForm<UpdateReminderFormData>({
    resolver: zodResolver(updateReminderSchema),
    defaultValues: {
      title: reminder.title,
      message: reminder.message,
      phone_number: reminder.phone_number,
      date: formatInTimeZone(scheduledDate, reminder.timezone, 'yyyy-MM-dd'),
      time: formatInTimeZone(scheduledDate, reminder.timezone, 'HH:mm'),
      timezone: reminder.timezone,
      recurrence_type: reminder.recurrence_type,
      recurrence_end_date: reminder.recurrence_end_date 
        ? formatInTimeZone(new Date(reminder.recurrence_end_date), reminder.timezone, 'yyyy-MM-dd')
        : '',
    },
    mode: 'onChange',
  })

  const watchedDate = watch('date')
  const watchedTime = watch('time')
  const watchedRecurrence = watch('recurrence_type')

  useEffect(() => {
    if (open) {
      const scheduledDate = parseScheduledDate()
      reset({
        title: reminder.title,
        message: reminder.message,
        phone_number: reminder.phone_number,
        date: formatInTimeZone(scheduledDate, reminder.timezone, 'yyyy-MM-dd'),
        time: formatInTimeZone(scheduledDate, reminder.timezone, 'HH:mm'),
        timezone: reminder.timezone,
        recurrence_type: reminder.recurrence_type,
        recurrence_end_date: reminder.recurrence_end_date 
          ? formatInTimeZone(new Date(reminder.recurrence_end_date), reminder.timezone, 'yyyy-MM-dd')
          : '',
      })
    }
  }, [open, reminder])

  const handleDateChange = (date: string) => {
    setValue('date', date, { shouldValidate: true })
    if (watchedTime) {
      trigger('time')
    }
  }

  const handleTimeChange = (time: string) => {
    setValue('time', time, { shouldValidate: true })
    if (watchedDate) {
      trigger('date')
    }
  }

  const updateMutation = useMutation({
    mutationFn: async (data: UpdateReminderFormData) => {
      const updateData: ReminderUpdate = {}
      
      if (data.title !== undefined) updateData.title = data.title
      if (data.message !== undefined) updateData.message = data.message
      if (data.phone_number !== undefined) updateData.phone_number = data.phone_number
      if (data.timezone !== undefined) updateData.timezone = data.timezone
      if (data.recurrence_type !== undefined) updateData.recurrence_type = data.recurrence_type
      if (data.recurrence_end_date !== undefined) {
        updateData.recurrence_end_date = data.recurrence_end_date || undefined
      }
      
      // Combine date and time if both are provided
      if (data.date && data.time) {
        updateData.scheduled_at = `${data.date}T${data.time}:00`
      }

      const response = await api.patch(`/reminders/${reminder.id}`, updateData)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reminders'] })
      toast({
        title: 'Reminder updated',
        description: 'Your reminder has been updated successfully.',
      })
      setOpen(false)
    },
    onError: (error: any) => {
      const errorMessage = ErrorHandler.parseApiError(error)
      const fieldErrors = ErrorHandler.extractFieldErrors(error)
      
      Object.entries(fieldErrors).forEach(([field, message]) => {
        // Handle field errors if needed
      })
      
      toast({
        title: 'Error',
        description: errorMessage,
        variant: 'destructive',
      })
    },
  })

  const onSubmit = (data: UpdateReminderFormData) => {
    updateMutation.mutate(data)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto animate-scale-in">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold">Edit Reminder</DialogTitle>
          <DialogDescription className="text-base">
            Update your reminder details
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <FormField
            label="Title"
            htmlFor="title"
            error={errors.title?.message}
            description={`${watch('title')?.length || 0}/20 characters`}
          >
            <Input
              id="title"
              maxLength={20}
              {...register('title')}
              className={cn(
                'h-11',
                errors.title && 'border-destructive focus-visible:ring-destructive'
              )}
            />
          </FormField>

          <FormField
            label="Message"
            htmlFor="message"
            error={errors.message?.message}
            description={`${watch('message')?.length || 0}/200 characters`}
          >
            <Textarea
              id="message"
              rows={4}
              maxLength={200}
              {...register('message')}
              className={cn(
                errors.message && 'border-destructive focus-visible:ring-destructive'
              )}
            />
          </FormField>

          <FormField
            label="Phone Number"
            htmlFor="phone"
            error={errors.phone_number?.message}
          >
            <PhoneInput
              international
              defaultCountry="US"
              value={watch('phone_number')}
              onChange={(value) => {
                setValue('phone_number', value || '', { shouldValidate: true })
              }}
              className={cn(
                'phone-input',
                errors.phone_number && 'border-destructive'
              )}
            />
          </FormField>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
              label="Date"
              error={errors.date?.message}
            >
              <DatePicker
                value={watchedDate || ''}
                onChange={handleDateChange}
                className={errors.date ? 'border-destructive' : ''}
              />
            </FormField>

            <FormField
              label="Time"
              error={errors.time?.message}
            >
              <TimePicker
                value={watchedTime || ''}
                onChange={handleTimeChange}
                selectedDate={watchedDate}
                className={errors.time ? 'border-destructive' : ''}
              />
            </FormField>
          </div>

          <FormField
            label="Timezone"
            htmlFor="timezone"
            description="Automatically detected from your browser"
          >
            <Input
              id="timezone"
              {...register('timezone')}
              readOnly
              className="bg-muted cursor-not-allowed"
            />
          </FormField>

          <FormField
            label="Recurrence"
            htmlFor="recurrence_type"
          >
            <Select
              value={watchedRecurrence}
              onValueChange={(value) => {
                setValue('recurrence_type', value as RecurrenceType, { shouldValidate: true })
              }}
            >
              <SelectTrigger
                className={errors.recurrence_type ? 'border-destructive' : ''}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={RecurrenceType.NONE}>None</SelectItem>
                <SelectItem value={RecurrenceType.DAILY}>Daily</SelectItem>
                <SelectItem value={RecurrenceType.WEEKLY}>Weekly</SelectItem>
                <SelectItem value={RecurrenceType.MONTHLY}>Monthly</SelectItem>
                <SelectItem value={RecurrenceType.YEARLY}>Yearly</SelectItem>
              </SelectContent>
            </Select>
            {errors.recurrence_type && (
              <p className="text-xs text-destructive mt-1 font-medium">
                {errors.recurrence_type.message}
              </p>
            )}
          </FormField>

          {watchedRecurrence !== RecurrenceType.NONE && (
            <FormField
              label="Recurrence End Date"
              error={errors.recurrence_end_date?.message}
              description="Optional: Set when the recurrence should stop"
            >
              <DatePicker
                value={watch('recurrence_end_date') || ''}
                onChange={(date) => {
                  setValue('recurrence_end_date', date || '', { shouldValidate: true })
                }}
                minDate={watchedDate ? new Date(watchedDate) : new Date()}
                className={errors.recurrence_end_date ? 'border-destructive' : ''}
              />
            </FormField>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isSubmitting || updateMutation.isPending}
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={isSubmitting || updateMutation.isPending}
              className="min-w-[120px]"
            >
              {isSubmitting || updateMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Updating...
                </>
              ) : (
                'Update Reminder'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
