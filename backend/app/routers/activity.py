from fastapi import APIRouter, Depends, Query
from typing import Optional
import json

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.database import get_session
from app.models import ActivityLog, User
from app.schemas.activity_log import ActivityLogListResponse, ActivityLogResponse
from app.services.auth import get_current_user

router = APIRouter(prefix="/api/activity", tags=["activity"])


@router.get("", response_model=ActivityLogListResponse)
async def get_activity_logs(
    reminder_id: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Get activity logs for the current user"""
    filters = [ActivityLog.user_id == current_user.id]

    if reminder_id:
        filters.append(ActivityLog.reminder_id == reminder_id)

    total_stmt = select(func.count()).select_from(ActivityLog).where(*filters)
    total = (await session.execute(total_stmt)).scalar_one()

    stmt = (
        select(ActivityLog)
        .where(*filters)
        .order_by(ActivityLog.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    rows = (await session.execute(stmt)).scalars().all()

    logs: list[ActivityLogResponse] = []
    for row in rows:
        metadata: Optional[dict] = None
        if row.metadata_json:
            try:
                metadata = json.loads(row.metadata_json)
            except Exception:
                metadata = {"_raw": row.metadata_json}

        logs.append(
            ActivityLogResponse(
                id=row.id,
                reminder_id=row.reminder_id,
                action=row.action,
                status=row.status,
                message=row.message,
                metadata=metadata,
                created_at=row.created_at,
            )
        )

    return ActivityLogListResponse(logs=logs, total=total)
