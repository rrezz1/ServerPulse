from datetime import datetime
from uuid import UUID

from pydantic import BaseModel


class NotificationResponse(BaseModel):
    id: UUID
    notification_type: str
    title: str
    message: str
    is_read: bool
    link: str | None
    created_at: datetime

    model_config = {"from_attributes": True}


class LogResponse(BaseModel):
    id: UUID
    project_id: UUID
    server_id: UUID | None
    service: str | None
    level: str
    message: str
    timestamp: datetime

    model_config = {"from_attributes": True}


class LogFilter(BaseModel):
    level: str | None = None
    server_id: UUID | None = None
    project_id: UUID | None = None
    start_date: datetime | None = None
    end_date: datetime | None = None
    search: str | None = None
