import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ReminderCard } from '@/components/reminder-card'
import { Reminder, ReminderStatus } from '@/lib/types'

const mockReminder: Reminder = {
  id: 1,
  user_id: 1,
  title: 'Test Reminder',
  message: 'This is a test reminder message',
  phone_number: '+14155552671',
  scheduled_at: new Date(Date.now() + 3600000).toISOString(),
  timezone: 'America/New_York',
  status: ReminderStatus.SCHEDULED,
  recurrence_type: 'none' as any,
  snooze_count: 0,
  created_at: new Date().toISOString(),
}

describe('ReminderCard', () => {
  it('renders reminder title', () => {
    const onDelete = vi.fn()
    render(<ReminderCard reminder={mockReminder} onDelete={onDelete} />)
    expect(screen.getByText('Test Reminder')).toBeInTheDocument()
  })

  it('renders reminder message', () => {
    const onDelete = vi.fn()
    render(<ReminderCard reminder={mockReminder} onDelete={onDelete} />)
    expect(screen.getByText('This is a test reminder message')).toBeInTheDocument()
  })

  it('displays scheduled status badge', () => {
    const onDelete = vi.fn()
    render(<ReminderCard reminder={mockReminder} onDelete={onDelete} />)
    expect(screen.getByText('Scheduled')).toBeInTheDocument()
  })
})

