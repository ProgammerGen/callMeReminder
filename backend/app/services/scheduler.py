import asyncio
import json
import logging
from datetime import datetime, timedelta

import pytz
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.interval import IntervalTrigger
from dateutil.relativedelta import relativedelta
from sqlalchemy import or_, select

from app.database.database import get_session
from app.models import (
    Reminder,
    ReminderStatus,
    ActivityLog,
    RecurrenceType,
)
from app.services.vapi_service import vapi_service

logger = logging.getLogger(__name__)

scheduler = BackgroundScheduler()


# ----------------------------
# Timezone helpers
# ----------------------------

def _get_timezone(tz_name: str):
    try:
        return pytz.timezone(tz_name)
    except Exception:
        return pytz.UTC


def _ensure_aware(dt: datetime, tz_name: str) -> datetime:
    if dt.tzinfo is not None:
        return dt
    return _get_timezone(tz_name).localize(dt)


# ----------------------------
# Recurrence calculation
# ----------------------------

def calculate_next_occurrence(
    current_date: datetime,
    recurrence_type: RecurrenceType,
    end_date: datetime | None = None,
) -> datetime | None:
    if recurrence_type == RecurrenceType.DAILY:
        return current_date + timedelta(days=1)
    if recurrence_type == RecurrenceType.WEEKLY:
        return current_date + timedelta(weeks=1)
    if recurrence_type == RecurrenceType.MONTHLY:
        return current_date + relativedelta(months=1)
    if recurrence_type == RecurrenceType.YEARLY:
        return current_date + relativedelta(years=1)
    return None


# ----------------------------
# Core async job
# ----------------------------

async def process_due_reminders():
    """
    Find due reminders and trigger Vapi calls.
    Only marks reminders as IN_PROGRESS or FAILED.
    Final call status and recurrence handled in webhook.
    """
    now_utc = datetime.now(pytz.UTC)

    async for session in get_session():
        stmt = select(Reminder).where(
            or_(
                Reminder.status == ReminderStatus.SCHEDULED.value,
                Reminder.status == ReminderStatus.SNOOZED.value,
            )
        )

        reminders = (await session.execute(stmt)).scalars().all()
        due_reminders: list[Reminder] = []

        for reminder in reminders:
            tz_name = reminder.timezone or "UTC"

            scheduled_at = _ensure_aware(reminder.scheduled_at, tz_name)
            snoozed_until = (
                _ensure_aware(reminder.snoozed_until, tz_name)
                if reminder.snoozed_until
                else None
            )

            scheduled_at_utc = scheduled_at.astimezone(pytz.UTC)
            snoozed_until_utc = (
                snoozed_until.astimezone(pytz.UTC) if snoozed_until else None
            )

            # Check if due (snoozed or scheduled)
            if (
                reminder.status == ReminderStatus.SNOOZED.value
                and snoozed_until_utc
                and snoozed_until_utc <= now_utc
            ):
                due_reminders.append(reminder)
                continue

            if (
                reminder.status == ReminderStatus.SCHEDULED.value
                and scheduled_at_utc <= now_utc
            ):
                due_reminders.append(reminder)

        logger.info(f"Found {len(due_reminders)} due reminders")

        for reminder in due_reminders:
            try:
                # Safety: prevent double-call
                if reminder.status not in (
                    ReminderStatus.SCHEDULED.value,
                    ReminderStatus.SNOOZED.value,
                ):
                    continue

                # Initiate call (runs sync in thread safely)
                result = await asyncio.to_thread(
                    vapi_service.make_call, reminder
                )

                # Log call initiation
                activity = ActivityLog(
                    user_id=reminder.user_id,
                    reminder_id=reminder.id,
                    action="call_initiated",
                    status="success" if result.get("success") else "failed",
                    message=f"Call initiated for reminder: {reminder.title}",
                    metadata_json=json.dumps(
                        {
                            "call_id": result.get("call_id"),
                            "error": result.get("error"),
                        }
                    ),
                )
                session.add(activity)

                # ✅ Scheduler only marks IN_PROGRESS or FAILED
                if result.get("success"):
                    reminder.status = ReminderStatus.IN_PROGRESS.value
                else:
                    reminder.status = ReminderStatus.FAILED.value

                reminder.updated_at = datetime.utcnow()
                await session.commit()

                logger.info(
                    f"Processed reminder {reminder.id} → {reminder.status}"
                )

            except Exception as e:
                logger.error(
                    f"Error processing reminder {reminder.id}: {e}",
                    exc_info=True,
                )
                reminder.status = ReminderStatus.FAILED.value
                reminder.updated_at = datetime.utcnow()
                await session.commit()


# ----------------------------
# Sync wrapper for APScheduler
# ----------------------------

def process_due_reminders_sync():
    """
    APScheduler entrypoint (sync → async bridge)
    """
    try:
        asyncio.run(process_due_reminders())
    except RuntimeError:
        # If already in event loop (rare but safe)
        loop = asyncio.new_event_loop()
        loop.run_until_complete(process_due_reminders())
        loop.close()
    except Exception as e:
        logger.error(
            f"Scheduler execution error: {e}", exc_info=True
        )


# ----------------------------
# Scheduler lifecycle
# ----------------------------

def start_scheduler():
    scheduler.add_job(
        process_due_reminders_sync,
        trigger=IntervalTrigger(seconds=30),
        id="process_reminders",
        name="Process due reminders",
        replace_existing=True,
        max_instances=1,  # prevent overlap
        coalesce=True,
    )
    scheduler.start()
    logger.info("Reminder scheduler started")


def shutdown_scheduler():
    scheduler.shutdown(wait=False)
    logger.info("Reminder scheduler stopped")
