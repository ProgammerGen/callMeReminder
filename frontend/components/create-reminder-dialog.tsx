"use client"

import { useState } from 'react'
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
import { useToast } from '@/hooks/use-toast'
import api from '@/lib/api'
import { RecurrenceType } from '@/lib/types'
import { createReminderSchema, type CreateReminderFormData } from '@/lib/validations'
import { ErrorHandler } from '@/lib/error-handler'
import { Plus, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface CreateReminderDialogProps {
  children: React.ReactNode
}

export function CreateReminderDialog({ children }: CreateReminderDialogProps) {
  const [open, setOpen] = useState(false)
  const queryClient = useQueryClient()
  const { toast } = useToast()
  
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    watch,
    setValue,
    reset,
    trigger,
  } = useForm<CreateReminderFormData>({
    resolver: zodResolver(createReminderSchema),
    defaultValues: {
      title: '',
      message: '',
      phone_number: '',
      date: '',
      time: '',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      recurrence_type: RecurrenceType.NONE,
      recurrence_end_date: '',
    },
    mode: 'onChange', // Real-time validation
  })

  const watchedDate = watch('date')
  const watchedTime = watch('time')
  const watchedRecurrence = watch('recurrence_type')

  // Watch for date/time changes to trigger validation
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

  const createMutation = useMutation({
    mutationFn: async (data: CreateReminderFormData) => {
      // Combine date and time
      const scheduled_at = `${data.date}T${data.time}:00`
      
      const response = await api.post('/reminders', {
        title: data.title,
        message: data.message,
        phone_number: data.phone_number,
        scheduled_at,
        timezone: data.timezone,
        recurrence_type: data.recurrence_type,
        recurrence_end_date: data.recurrence_end_date || undefined,
      })
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reminders'] })
      toast({
        title: 'Reminder created',
        description: 'Your reminder has been scheduled successfully.',
      })
      setOpen(false)
      reset()
    },
    onError: (error: any) => {
      const errorMessage = ErrorHandler.parseApiError(error)
      const fieldErrors = ErrorHandler.extractFieldErrors(error)
      
      // Set field-level errors if available
      Object.entries(fieldErrors).forEach(([field, message]) => {
        setValue(field as keyof CreateReminderFormData, '' as any, {
          shouldValidate: false,
        })
      })
      
      toast({
        title: 'Error',
        description: errorMessage,
        variant: 'destructive',
      })
    },
  })

  const onSubmit = (data: CreateReminderFormData) => {
    createMutation.mutate(data)
  }

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen)
    if (!newOpen) {
      reset()
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto animate-scale-in">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold">Create New Reminder</DialogTitle>
          <DialogDescription className="text-base">
            Schedule a reminder that will call you at the specified time
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <FormField
            label="Title"
            htmlFor="title"
            required
            error={errors.title?.message}
            description={`${watch('title')?.length || 0}/20 characters`}
          >
            <Input
              id="title"
              placeholder="e.g., Doctor Appointment"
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
            required
            error={errors.message?.message}
            description={`${watch('message')?.length || 0}/200 characters - This message will be spoken during the call`}
          >
            <Textarea
              id="message"
              placeholder="Enter the message for your reminder call..."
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
            required
            error={errors.phone_number?.message}
            description="Enter phone number with country code"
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
              required
              error={errors.date?.message}
            >
              <DatePicker
                value={watchedDate}
                onChange={handleDateChange}
                className={errors.date ? 'border-destructive' : ''}
              />
            </FormField>

            <FormField
              label="Time"
              required
              error={errors.time?.message}
            >
              <TimePicker
                value={watchedTime}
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
              onClick={() => handleOpenChange(false)}
              disabled={isSubmitting || createMutation.isPending}
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={isSubmitting || createMutation.isPending}
              className="min-w-[120px]"
            >
              {isSubmitting || createMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Reminder
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
