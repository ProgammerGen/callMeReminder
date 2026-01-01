from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class ActivityLogResponse(BaseModel):
    id: str
    reminder_id: Optional[str]
    action: str
    status: str
    message: Optional[str]
    metadata: Optional[dict]
    created_at: datetime

    class Config:
        from_attributes = True


class ActivityLogListResponse(BaseModel):
    logs: List[ActivityLogResponse]
    total: int