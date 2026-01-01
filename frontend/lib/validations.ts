/**
 * Validation Schemas using Zod
 * Centralized validation rules for forms
 */

import { z } from 'zod'
import { RecurrenceType } from './types'

/**
 * Phone number validation
 */
const phoneSchema = z
  .string()
  .min(1, 'Phone number is required')
  .refine(
    (val) => val.startsWith('+'),
    'Phone number must include country code (e.g., +1)'
  )
  .refine(
    (val) => /^\+[1-9]\d{1,14}$/.test(val),
    'Please enter a valid phone number with country code'
  )

/**
 * Date validation - must be in the future
 */
const futureDateSchema = z
  .string()
  .min(1, 'Date is required')
  .refine(
    (val) => {
      const date = new Date(val)
      const now = new Date()
      now.setHours(0, 0, 0, 0)
      return date >= now
    },
    'Date must be today or in the future'
  )

/**
 * Time validation
 */
const timeSchema = z
  .string()
  .min(1, 'Time is required')
  .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Please enter a valid time (HH:MM)')

/**
 * Combined date and time validation - must be at least 1 minute in the future
 */
export const validateScheduledTime = (date: string, time: string, timezone: string): boolean => {
  if (!date || !time) return false
  
  try {
    const scheduledDateTime = new Date(`${date}T${time}:00`)
    const now = new Date()
    const minTime = new Date(now.getTime() + 1 * 60 * 1000) // 1 minute from now
    
    return scheduledDateTime >= minTime
  } catch {
    return false
  }
}

/**
 * Reminder creation schema
 */
export const createReminderSchema = z
  .object({
    title: z
      .string()
      .min(1, 'Title is required')
      .min(3, 'Title must be at least 3 characters')
      .max(20, 'Title must be 20 characters or less')
      .trim(),
    
    message: z
      .string()
      .min(1, 'Message is required')
      .min(10, 'Message must be at least 10 characters')
      .max(200, 'Message must be 200 characters or less')
      .trim(),
    
    phone_number: phoneSchema,
    
    date: futureDateSchema,
    
    time: timeSchema,
    
    timezone: z.string().min(1, 'Timezone is required'),
    
    recurrence_type: z.nativeEnum(RecurrenceType),
    
    recurrence_end_date: z.string().optional(),
  })
  .refine(
    (data) => {
      if (data.recurrence_type !== RecurrenceType.NONE && data.recurrence_end_date) {
        const endDate = new Date(data.recurrence_end_date)
        const startDate = new Date(data.date)
        return endDate >= startDate
      }
      return true
    },
    {
      message: 'Recurrence end date must be on or after the start date',
      path: ['recurrence_end_date'],
    }
  )
  .refine(
    (data) => validateScheduledTime(data.date, data.time, data.timezone),
    {
      message: 'Scheduled time must be at least 1 minute in the future',
      path: ['time'],
    }
  )

/**
 * Reminder update schema (all fields optional)
 */
export const updateReminderSchema = z
  .object({
    title: z
      .string()
      .min(3, 'Title must be at least 3 characters')
      .max(20, 'Title must be 20 characters or less')
      .trim()
      .optional(),
    
    message: z
      .string()
      .min(10, 'Message must be at least 10 characters')
      .max(200, 'Message must be 200 characters or less')
      .trim()
      .optional(),
    
    phone_number: z
      .string()
      .refine(
        (val) => !val || val.startsWith('+'),
        'Phone number must include country code (e.g., +1)'
      )
      .refine(
        (val) => !val || /^\+[1-9]\d{1,14}$/.test(val),
        'Please enter a valid phone number with country code'
      )
      .optional(),
    
    date: z.string().optional(),
    time: z.string().optional(),
    
    timezone: z.string().optional(),
    
    recurrence_type: z.nativeEnum(RecurrenceType).optional(),
    
    recurrence_end_date: z.string().optional(),
  })
  .refine(
    (data) => {
      // If both date and time are provided, validate together
      if (data.date && data.time && data.timezone) {
        return validateScheduledTime(data.date, data.time, data.timezone)
      }
      return true
    },
    {
      message: 'Scheduled time must be at least 1 minute in the future',
      path: ['time'],
    }
  )
  .refine(
    (data) => {
      if (data.recurrence_type !== RecurrenceType.NONE && data.recurrence_end_date && data.date) {
        const endDate = new Date(data.recurrence_end_date)
        const startDate = new Date(data.date)
        return endDate >= startDate
      }
      return true
    },
    {
      message: 'Recurrence end date must be on or after the start date',
      path: ['recurrence_end_date'],
    }
  )

export type CreateReminderFormData = z.infer<typeof createReminderSchema>
export type UpdateReminderFormData = z.infer<typeof updateReminderSchema>

