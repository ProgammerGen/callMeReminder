export enum ReminderStatus {
  SCHEDULED = 'scheduled',
  COMPLETED = 'completed',
  FAILED = 'failed',
  SNOOZED = 'snoozed',
}

export enum RecurrenceType {
  NONE = 'none',
  DAILY = 'daily',
  WEEKLY = 'weekly',
  MONTHLY = 'monthly',
  YEARLY = 'yearly',
}

export interface Reminder {
  id: string
  user_id: string
  title: string
  message: string
  phone_number: string
  scheduled_at: string
  timezone: string
  status: ReminderStatus
  recurrence_type: RecurrenceType
  recurrence_end_date?: string
  snooze_count: number
  snoozed_until?: string
  next_occurrence?: string
  created_at: string
  updated_at?: string
  completed_at?: string
}

export interface ReminderCreate {
  title: string
  message: string
  phone_number: string
  scheduled_at: string
  timezone: string
  recurrence_type?: RecurrenceType
  recurrence_end_date?: string
}

export interface ReminderUpdate {
  title?: string
  message?: string
  phone_number?: string
  scheduled_at?: string
  timezone?: string
  recurrence_type?: RecurrenceType
  recurrence_end_date?: string
}

export interface ActivityLog {
  id: string
  reminder_id?: string
  action: string
  status: string
  message?: string
  metadata?: object
  created_at: string
}

