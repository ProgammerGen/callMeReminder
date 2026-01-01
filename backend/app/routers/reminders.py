from fastapi import APIRouter, Depends, HTTPException, status, Query
from typing import Optional
from datetime import datetime
import pytz
import logging
import json

from sqlalchemy import func, or_, select,asc, desc
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.database import get_session
from app.models import Reminder, ReminderStatus, ActivityLog, User, RecurrenceType
from app.schemas.reminder import (
    ReminderCreate,
    ReminderUpdate,
    ReminderResponse,
    ReminderListResponse,
    SnoozeRequest,
    DeleteReminderResponse,
)

logger = logging.getLogger(__name__)


def _get_timezone(tz_name: str):
    try:
        return pytz.timezone(tz_name)
    except Exception as e:
        logger.warning(f"Invalid timezone {tz_name}, using UTC: {e}")
        return pytz.UTC


def _ensure_aware(dt: datetime, tz_name: str) -> datetime:
    if dt.tzinfo is not None:
        return dt
    tz = _get_timezone(tz_name)
    return tz.localize(dt)


def _validate_at_least_minutes_in_future(target_dt: datetime, tz_name: str, minutes: int = 5) -> None:
    from datetime import timedelta

    aware_target = _ensure_aware(target_dt, tz_name)
    now_in_tz = datetime.now(_get_timezone(tz_name))
    if aware_target < (now_in_tz + timedelta(minutes=minutes)):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Scheduled time must be at least {minutes} minutes in the future",
        )

def reminder_to_response(reminder: Reminder) -> ReminderResponse:
    return ReminderResponse(
        id=reminder.id,
        user_id=reminder.user_id,
        title=reminder.title,
        message=reminder.message,
        phone_number=reminder.phone_number,
        scheduled_at=reminder.scheduled_at,
        timezone=reminder.timezone,
        status=ReminderStatus(reminder.status),
        recurrence_type=RecurrenceType(reminder.recurrence_type),
        recurrence_end_date=reminder.recurrence_end_date,
        next_occurrence=reminder.next_occurrence,
        snooze_count=reminder.snooze_count,
        snoozed_until=reminder.snoozed_until,
        created_at=reminder.created_at,
        updated_at=reminder.updated_at,
        completed_at=reminder.completed_at,
    )

from app.services.auth import get_current_user
router = APIRouter(prefix="/api/reminders", tags=["reminders"])


@router.post("", response_model=ReminderResponse, status_code=status.HTTP_201_CREATED)
async def create_reminder(
    reminder: ReminderCreate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    try:
        scheduled = _ensure_aware(reminder.scheduled_at, reminder.timezone)
        _validate_at_least_minutes_in_future(scheduled, reminder.timezone, minutes=1)

        recurrence_end_date_local = None
        if reminder.recurrence_end_date:
            recurrence_end_date_local = _ensure_aware(reminder.recurrence_end_date, reminder.timezone)

        logger.info(f"Creating reminder: title={reminder.title}, scheduled_at={scheduled}")
        
        db_reminder = Reminder(
            user_id=current_user.id,
            title=reminder.title,
            message=reminder.message,
            phone_number=reminder.phone_number,
            scheduled_at=scheduled,
            timezone=reminder.timezone,
            status=ReminderStatus.SCHEDULED.value,
            recurrence_type=reminder.recurrence_type.value,
            recurrence_end_date=recurrence_end_date_local,
            snooze_count=0,
            snoozed_until=None,
            next_occurrence=None,
        )
        session.add(db_reminder)
        await session.commit()
        await session.refresh(db_reminder)
        logger.info(f"Reminder created successfully with ID: {db_reminder.id}")

        try:
            activity = ActivityLog(
                user_id=current_user.id,
                reminder_id=db_reminder.id,
                action="reminder_created",
                status="success",
                message=f"Reminder '{db_reminder.title}' created",
                metadata_json=None,
            )
            session.add(activity)
            await session.commit()
        except Exception as e:
            logger.error(f"Failed to create activity log: {e}")

        try:
            response = reminder_to_response(db_reminder)
            logger.info(f"Returning reminder: id={response.id}, status={response.status}")
            return response
        except Exception as serialization_error:
            logger.error(f"Error serializing reminder response: {str(serialization_error)}", exc_info=True)
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to serialize reminder response: {str(serialization_error)}"
            )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error creating reminder: {str(e)}", exc_info=True)
        import traceback
        logger.error(f"Traceback: {traceback.format_exc()}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create reminder: {str(e)}"
        )


@router.get("", response_model=ReminderListResponse)
async def list_reminders(
    status_filter: Optional[ReminderStatus] = Query(None, alias="status"),
    search: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    sort_by: Optional[str] = Query("asc", regex="^(asc|desc)$"),
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """List reminders with filtering and pagination"""

    filters = [Reminder.user_id == current_user.id]

    if status_filter:
        filters.append(Reminder.status == status_filter.value)

    if search:
        like = f"%{search}%"
        filters.append(or_(
            Reminder.title.ilike(like),
            Reminder.message.ilike(like)
        ))

    # Total count
    total_stmt = select(func.count()).select_from(Reminder).where(*filters)
    total = (await session.execute(total_stmt)).scalar_one()

    # Sorting
    order_clause = (
        asc(Reminder.scheduled_at)
        if sort_by == "asc"
        else desc(Reminder.scheduled_at)
    )

    stmt = (
        select(Reminder)
        .where(*filters)
        .order_by(order_clause)
        .offset((page - 1) * page_size)
        .limit(page_size)
    )

    reminders = (await session.execute(stmt)).scalars().all()

    return ReminderListResponse(
        reminders=[reminder_to_response(r) for r in reminders],
        total=total,
        page=page,
        page_size=page_size
    )


@router.get("/{reminder_id}", response_model=ReminderResponse)
async def get_reminder(
    reminder_id: str,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Get a specific reminder"""
    reminder = (await session.execute(select(Reminder).where(Reminder.id == reminder_id))).scalar_one_or_none()
    if not reminder or reminder.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reminder not found"
        )

    return reminder_to_response(reminder)


@router.patch("/{reminder_id}", response_model=ReminderResponse)
async def update_reminder(
    reminder_id: str,
    reminder_update: ReminderUpdate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    reminder = (await session.execute(select(Reminder).where(Reminder.id == reminder_id))).scalar_one_or_none()
    if not reminder or reminder.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reminder not found"
        )

    if reminder.status != ReminderStatus.SCHEDULED.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Can only update scheduled reminders"
        )

    update_data = reminder_update.model_dump(exclude_unset=True)

    effective_timezone = update_data.get("timezone") or reminder.timezone
    
    if "scheduled_at" in update_data:
        scheduled = update_data["scheduled_at"]
        scheduled = _ensure_aware(scheduled, effective_timezone)
        _validate_at_least_minutes_in_future(scheduled, effective_timezone, minutes=1)
        update_data["scheduled_at"] = scheduled

    if "recurrence_end_date" in update_data and update_data.get("recurrence_end_date") is not None:
        update_data["recurrence_end_date"] = _ensure_aware(update_data["recurrence_end_date"], effective_timezone)

    for field, value in update_data.items():
        if field == "recurrence_type" and value is not None:
            value = value.value
        setattr(reminder, field, value)
    
    reminder.updated_at = datetime.utcnow()
    await session.commit()
    await session.refresh(reminder)

    activity = ActivityLog(
        user_id=current_user.id,
        reminder_id=reminder.id,
        action="reminder_updated",
        status="success",
        message=f"Reminder '{reminder.title}' updated",
        metadata_json=None,
    )
    session.add(activity)
    await session.commit()

    return reminder_to_response(reminder)


@router.delete("/{reminder_id}",response_model=DeleteReminderResponse,status_code=status.HTTP_200_OK)
async def delete_reminder(
    reminder_id: str,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    reminder = (await session.execute(select(Reminder).where(Reminder.id == reminder_id))).scalar_one_or_none()
    if not reminder or reminder.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reminder not found"
        )

    activity = ActivityLog(
        user_id=current_user.id,
        reminder_id=reminder.id,
        action="reminder_deleted",
        status="success",
        message=f"Reminder '{reminder.title}' deleted",
        metadata_json=None,
    )
    session.add(activity)
    await session.commit()

    await session.delete(reminder)
    await session.commit()
    return {
        "reminder_id": reminder_id,
        "message": "Reminder deleted successfully"
    }


@router.post("/{reminder_id}/snooze", response_model=ReminderResponse)
async def snooze_reminder(
    reminder_id: str,
    snooze_request: SnoozeRequest,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Snooze a reminder"""
    reminder = (await session.execute(select(Reminder).where(Reminder.id == reminder_id))).scalar_one_or_none()
    if not reminder or reminder.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reminder not found"
        )

    if reminder.status not in (ReminderStatus.SCHEDULED.value, ReminderStatus.SNOOZED.value):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Can only snooze scheduled reminders"
        )

    # Calculate new scheduled time
    from datetime import timedelta
    now = datetime.now(_get_timezone(reminder.timezone))
    new_scheduled_at = now + timedelta(minutes=snooze_request.minutes)

    reminder.scheduled_at = new_scheduled_at
    reminder.snooze_count += 1
    reminder.snoozed_until = new_scheduled_at
    reminder.status = ReminderStatus.SNOOZED.value
    reminder.updated_at = datetime.utcnow()
    await session.commit()
    await session.refresh(reminder)

    # Log activity
    activity = ActivityLog(
        user_id=current_user.id,
        reminder_id=reminder.id,
        action="reminder_snoozed",
        status="success",
        message=f"Reminder '{reminder.title}' snoozed for {snooze_request.minutes} minutes",
        metadata_json=None,
    )
    session.add(activity)
    await session.commit()

    return reminder_to_response(reminder)
