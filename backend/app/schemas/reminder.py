from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime

from app.models import ReminderStatus, RecurrenceType


class ReminderBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    message: str = Field(..., min_length=1, max_length=1000)
    phone_number: str = Field(..., pattern=r'^\+[1-9]\d{1,14}$')
    scheduled_at: datetime
    timezone: str

    recurrence_type: RecurrenceType = RecurrenceType.NONE
    recurrence_end_date: Optional[datetime] = None


class ReminderCreate(ReminderBase):
    """
    scheduled_at validation is handled in the router.
    If scheduled_at is naive, it is localized using the provided timezone.
    Datetimes are stored as provided (no forced UTC conversion).
    """
    pass


class ReminderUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    message: Optional[str] = Field(None, min_length=1, max_length=1000)
    phone_number: Optional[str] = Field(None, pattern=r'^\+[1-9]\d{1,14}$')
    scheduled_at: Optional[datetime] = None
    timezone: Optional[str] = None
    recurrence_type: Optional[RecurrenceType] = None
    recurrence_end_date: Optional[datetime] = None


class ReminderResponse(ReminderBase):
    id: str
    user_id: str
    status: ReminderStatus

    snooze_count: int
    snoozed_until: Optional[datetime]
    next_occurrence: Optional[datetime]

    created_at: datetime
    updated_at: Optional[datetime]
    completed_at: Optional[datetime]

    class Config:
        from_attributes = True


class ReminderListResponse(BaseModel):
    reminders: List[ReminderResponse]
    total: int
    page: int
    page_size: int


class SnoozeRequest(BaseModel):
    minutes: int = Field(..., ge=1, le=1440)


class DeleteReminderResponse(BaseModel):
    reminder_id: str
    message: str
