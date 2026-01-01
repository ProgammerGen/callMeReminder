"""VAPI webhook endpoint for handling call events.

This module processes webhook events from VAPI and updates reminder statuses.
"""
from fastapi import APIRouter, Request, status, HTTPException
from app.models import Reminder, ActivityLog, ReminderStatus, RecurrenceType
from datetime import datetime
import pytz
import logging
import json

from app.services.utils import calculate_next_occurrence
from app.database.database import get_session
from sqlalchemy import select

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/vapi", tags=["vapi"])


@router.post("/webhook")
async def vapi_webhook(request: Request) -> dict:
    """Webhook endpoint for VAPI call events.
    
    Handles call status updates and updates reminder status accordingly.
    This endpoint is called by VAPI when call events occur.
    
    The webhook processes various event types:
    - call-status-update: Call status changed
    - status-update: Status update
    - ended: Call ended
    - completed: Call completed
    - failed: Call failed
    - error: Call error
    
    Args:
        request: FastAPI request object containing webhook data
        
    Returns:
        Dictionary with status and message
    """
    try:
        raw = await request.json()
        logger.info(f"Received VAPI webhook: {raw}")

        # Some VAPI payloads nest the actual event under a `message` key.
        # Normalize so `payload` always points to the object containing `metadata`, `status`, `call`, etc.
        payload = raw.get("message") if isinstance(raw.get("message"), dict) else raw
        logger.debug(f"Normalized VAPI payload: {payload}")

        # Extract event information (from normalized payload)
        event_type = (
            payload.get('type') or
            payload.get('event') or
            payload.get('eventType') or
            payload.get('name') or
            payload.get('status') or
            'unknown'
        )

        # Extract metadata to find the reminder
        metadata = payload.get("metadata") or payload.get("call", {}).get("metadata") or raw.get("metadata", {})
        reminder_id = metadata.get("reminder_id") if isinstance(metadata, dict) else None
        call_id = (payload.get("id") or payload.get("call", {}).get("id") or raw.get("id") or raw.get("callId") or raw.get("call_id"))
        
        # Check for error events specifically
        if "error" in event_type.lower() or "fail" in event_type.lower():
            logger.warning(
                f"Error event detected in webhook: {event_type} "
                f"for reminder_id: {reminder_id or 'unknown'}"
            )
        
        logger.info(
            f"Processing VAPI webhook - event_type: {event_type}, "
            f"reminder_id: {reminder_id}, call_id: {call_id}"
        )
        
        if not reminder_id:
            logger.warning("Webhook received without reminder_id in metadata")
            return {"status": "ok", "message": "No reminder_id found"}
        
        # Use a single DB session to query the reminder and process updates
        async for session in get_session():
            reminder = None
            try:
                stmt = select(Reminder).where(Reminder.id == reminder_id)
                result = await session.execute(stmt)
                reminder = result.scalars().first()
            except Exception as e:
                logger.warning(f"Error querying reminder {reminder_id}: {e}")

            if not reminder:
                logger.warning(f"Reminder {reminder_id} not found for webhook")
                return {"status": "ok", "message": "Reminder not found"}

            # Extract call status from various possible fields on the normalized payload
            call_status = (
                payload.get("status") or
                payload.get("callStatus") or
                payload.get("call_status") or
                payload.get("call", {}).get("status") or
                event_type or
                ""
            )
            call_status = (call_status or "").lower()

            # Check for error information in the webhook payload
            error_info = (
                payload.get("error") or
                payload.get("errorMessage") or
                payload.get("error_message") or
                payload.get("message") or
                ""
            )

            # If error info contains Twilio or call errors, treat as failure
            if error_info and any(keyword in error_info.lower() for keyword in [
                "error", "fail", "twilio", "unverified", "couldn't", "could not"
            ]):
                logger.warning(
                    f"Error detected in webhook for reminder {reminder_id}: {error_info}"
                )
                # Force status to indicate failure
                if not call_status or call_status == "unknown":
                    call_status = "error"

            logger.info(
                f"Processing call status for reminder {reminder_id}: "
                f"status={call_status}, event_type={event_type}, "
                f"error_info={error_info[:100] if error_info else 'None'}"
            )

            # Process ALL webhook events using the same session to avoid session conflicts
            await _process_call_status(
                reminder=reminder,
                call_status=call_status,
                event_type=event_type,
                reminder_id=reminder_id,
                webhook_message=error_info,
                call_id=call_id,
                webhook_data=payload,
                session=session,
            )
            break
        
        return {"status": "ok", "processed": True}
        
    except Exception as e:
        logger.error(
            f"Error processing VAPI webhook: {str(e)}",
            exc_info=True
        )
        # Return 200 to prevent VAPI from retrying
        return {"status": "error", "message": str(e)}


async def _process_call_status(
    reminder: Reminder,
    call_status: str,
    event_type: str,
    reminder_id: str,
    webhook_message: str | None = None,
    call_id: str | None = None,
    webhook_data: dict | None = None,
    session=None,
) -> None:
    """Process call status and update reminder accordingly.
    
    This function handles the status updates based on VAPI webhook responses:
    - Success statuses (ended, completed, finished, no-answer) -> COMPLETED
      Note: "no-answer" is treated as completed per user requirement
    - Failure statuses (failed, error, busy) -> FAILED
    
    Args:
        reminder: Reminder object to update
        call_status: Call status from webhook
        event_type: Event type from webhook
        reminder_id: Reminder ID for logging
    """
    # Check if reminder is already in final state and this is a duplicate webhook
    if reminder.status in [ReminderStatus.COMPLETED, ReminderStatus.FAILED]:
        logger.debug(
            f"Reminder {reminder_id} is already in final status {reminder.status}, "
            f"but processing webhook anyway to ensure consistency"
        )

    # Success statuses - mark as completed
    success_statuses = {
        "ended", "completed", "finished", "call-ended", "call-completed",
        "no-answer", "no_answer", "noanswer"
    }

    # Failure statuses - mark as failed
    failure_statuses = {
        "failed", "error", "busy", "call-failed", "call-error",
        "declined", "canceled", "cancelled", "rejected", "unverified",
        "twilio-error", "start-error", "transport-error", "error-get-transport"
    }

    # Determine error patterns
    event_type_lower = (event_type or "").lower()
    has_error_pattern = any(pattern in event_type_lower for pattern in [
        "error", "fail", "twilio", "unverified", "transport-error",
        "start-error", "couldn't", "could not"
    ])

    call_status_norm = (call_status or "").lower()

    is_success = (call_status_norm in success_statuses or event_type_lower in success_statuses) and not has_error_pattern
    is_failure = (call_status_norm in failure_statuses or event_type_lower in failure_statuses or has_error_pattern)

    # Debug: log computed flags and current reminder status
    logger.debug(
        f"_process_call_status: reminder_id={reminder_id}, call_id={call_id}, call_status_norm={call_status_norm}, "
        f"event_type_lower={event_type_lower}, is_success={is_success}, is_failure={is_failure}, "
        f"reminder_status_before={reminder.status}"
    )

    # Helper to build a readable message from webhook
    def _build_message() -> str:
        if webhook_message:
            return str(webhook_message)
        if webhook_data:
            # Prefer clear end reason fields when available
            for k in ("endedReason", "ended_reason", "endReason", "end_reason"):
                # check nested call object as well
                if k in webhook_data and webhook_data.get(k):
                    return str(webhook_data.get(k))
                if isinstance(webhook_data.get("call"), dict) and webhook_data.get("call").get(k):
                    return str(webhook_data.get("call").get(k))

            for k in ("message", "error", "errorMessage", "reason"):
                if k in webhook_data and webhook_data.get(k):
                    return str(webhook_data.get(k))
            # fallback to entire webhook text
            try:
                return json.dumps(webhook_data)
            except Exception:
                return str(webhook_data)
        return f"Call status: {call_status_norm} (event: {event_type})"

    # Helper to persist an activity
    async def _create_activity(action: str, status: str, message: str, metadata: dict | None = None):
        try:
            # Prevent duplicate final activities for the same call_id.
            # If metadata contains a call_id, check for an existing activity with same action and call_id.
            if session is not None and metadata and metadata.get("call_id"):
                existing_stmt = select(ActivityLog).where(
                    ActivityLog.reminder_id == str(reminder.id),
                    ActivityLog.action == action,
                    ActivityLog.metadata_json.contains(metadata.get("call_id"))
                )
                existing = await session.execute(existing_stmt)
                if existing.scalars().first():
                    logger.debug(f"Skipping duplicate activity '{action}' for reminder {reminder_id} and call {metadata.get('call_id')}")
                    return

            activity = ActivityLog(
                user_id=reminder.user_id,
                reminder_id=str(reminder.id),
                action=action,
                status=status,
                message=message,
                metadata_json=json.dumps(metadata) if metadata is not None else None,
            )
            if session is not None:
                session.add(activity)
                await session.commit()
                logger.info(f"Created activity '{action}' id={activity.id} for reminder {reminder_id}")
            else:
                logger.error("No DB session provided to _create_activity; activity not saved")
        except Exception as e:
            logger.error(f"Failed to create activity {action} for reminder {reminder_id}: {e}", exc_info=True)

    # Handle success
    if is_success:
        logger.info(f"Call completed for reminder {reminder_id} (status: {call_status_norm}, event: {event_type})")
        message = _build_message()

        # Only update if not already completed
        if reminder.status != ReminderStatus.COMPLETED:
            reminder.status = ReminderStatus.COMPLETED
            reminder.completed_at = datetime.now(pytz.UTC)
            reminder.updated_at = datetime.now(pytz.UTC)

            # Handle recurrence: compute next occurrence and reschedule if applicable
            if reminder.recurrence_type != RecurrenceType.NONE:
                next_date = calculate_next_occurrence(
                    reminder.scheduled_at,
                    reminder.recurrence_type,
                    reminder.recurrence_end_date,
                )
                if next_date and (not reminder.recurrence_end_date or next_date <= reminder.recurrence_end_date):
                    reminder.next_occurrence = next_date
                    reminder.scheduled_at = next_date
                    reminder.status = ReminderStatus.SCHEDULED
                    reminder.completed_at = None
                    logger.info(f"Reminder {reminder_id} rescheduled for recurrence: {next_date}")
                else:
                    reminder.recurrence_type = RecurrenceType.NONE
                    logger.info(f"Reminder {reminder_id} recurrence ended")

            # Persist reminder changes
            try:
                if session is not None:
                    session.add(reminder)
                    await session.commit()
                    logger.info(f"Reminder {reminder_id} persisted with status {reminder.status}")
                else:
                    logger.error("No DB session provided to _process_call_status; reminder not saved")
            except Exception as e:
                logger.error(f"Failed to save reminder {reminder_id}: {e}", exc_info=True)

        else:
            logger.debug(f"Reminder {reminder_id} already COMPLETED, skipping duplicate webhook update")

        # Create a final activity indicating completion
        await _create_activity(
            action="call_completed",
            status=call_status_norm,
            message=message,
            metadata={"call_id": call_id, "event_type": event_type, "webhook_data": webhook_data},
        )
        return

    # Handle failure
    if is_failure:
        logger.warning(f"Call failed for reminder {reminder_id} (status: {call_status_norm}, event: {event_type})")
        message = _build_message()

        if reminder.status != ReminderStatus.FAILED:
            reminder.status = ReminderStatus.FAILED
            reminder.updated_at = datetime.now(pytz.UTC)
            try:
                if session is not None:
                    session.add(reminder)
                    await session.commit()
                    logger.info(f"Reminder {reminder_id} persisted with status FAILED")
                else:
                    logger.error("No DB session provided to _process_call_status; reminder not saved")
            except Exception as e:
                logger.error(f"Failed to save reminder {reminder_id}: {e}", exc_info=True)
        else:
            logger.debug(f"Reminder {reminder_id} already FAILED, skipping duplicate webhook update")

        await _create_activity(
            action="call_failed",
            status=call_status_norm,
            message=message,
            metadata={"call_id": call_id, "event_type": event_type, "webhook_data": webhook_data},
        )
        return

    # Unknown status - try to infer
    logger.warning(f"Unknown call status for reminder {reminder_id}: {call_status_norm} (event: {event_type}). Attempting to infer status from context.")
    status_lower = (call_status_norm + " " + event_type_lower).lower()
    has_error_keywords = any(keyword in status_lower for keyword in ["error", "fail", "twilio", "unverified", "rejected", "declined"]) 
    has_success_keywords = any(keyword in status_lower for keyword in ["end", "complete", "finish", "success"]) 

    message = _build_message()
    if has_success_keywords and not has_error_keywords:
        logger.info(f"Inferring completion from context '{event_type}'/'{call_status_norm}' for reminder {reminder_id}")
        if reminder.status != ReminderStatus.COMPLETED:
            reminder.status = ReminderStatus.COMPLETED
            reminder.completed_at = datetime.now(pytz.UTC)
            reminder.updated_at = datetime.now(pytz.UTC)
            try:
                if session is not None:
                    session.add(reminder)
                    await session.commit()
                else:
                    logger.error("No DB session provided to _process_call_status; reminder not saved")
            except Exception as e:
                logger.error(f"Failed to save reminder {reminder_id}: {e}", exc_info=True)
        await _create_activity(
            action="call_completed",
            status=call_status_norm,
            message=message,
            metadata={"call_id": call_id, "event_type": event_type, "webhook_data": webhook_data},
        )
        return

    if has_error_keywords:
        logger.warning(f"Inferring failure from context '{event_type}'/'{call_status_norm}' for reminder {reminder_id}")
        if reminder.status != ReminderStatus.FAILED:
            reminder.status = ReminderStatus.FAILED
            reminder.updated_at = datetime.now(pytz.UTC)
            try:
                if session is not None:
                    session.add(reminder)
                    await session.commit()
                else:
                    logger.error("No DB session provided to _process_call_status; reminder not saved")
            except Exception as e:
                logger.error(f"Failed to save reminder {reminder_id}: {e}", exc_info=True)
        await _create_activity(
            action="call_failed",
            status=call_status_norm,
            message=message,
            metadata={"call_id": call_id, "event_type": event_type, "webhook_data": webhook_data},
        )
        return

    # Fallback: mark failed to prevent infinite retries
    logger.error(f"Could not determine status for reminder {reminder_id}. Marking as FAILED to prevent infinite retries.")
    if reminder.status == ReminderStatus.SCHEDULED:
        reminder.status = ReminderStatus.FAILED
        reminder.updated_at = datetime.now(pytz.UTC)
        try:
            if session is not None:
                session.add(reminder)
                await session.commit()
            else:
                logger.error("No DB session provided to _process_call_status; reminder not saved")
        except Exception as e:
            logger.error(f"Failed to save reminder {reminder_id}: {e}", exc_info=True)
    await _create_activity(
        action="call_failed",
        status=call_status_norm,
        message=message,
        metadata={"call_id": call_id, "event_type": event_type, "webhook_data": webhook_data},
    )