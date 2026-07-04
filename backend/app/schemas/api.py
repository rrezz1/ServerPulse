from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class APICreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    url: str
    method: str = "GET"
    headers: dict | None = None
    body: str | None = None
    interval_seconds: int = 60


class APIUpdate(BaseModel):
    name: str | None = None
    url: str | None = None
    method: str | None = None
    headers: dict | None = None
    body: str | None = None
    interval_seconds: int | None = None


class APIResponse(BaseModel):
    id: UUID
    project_id: UUID
    name: str
    url: str
    method: str
    interval_seconds: int
    status: str
    uptime_percentage: float
    avg_response_time: float
    last_check_at: datetime | None
    last_success_at: datetime | None
    last_failure_at: datetime | None
    ssl_valid: bool | None
    ssl_expires_at: datetime | None
    created_at: datetime

    model_config = {"from_attributes": True}


class APICheckResponse(BaseModel):
    id: UUID
    response_time_ms: float
    status_code: int | None
    response_size: int | None
    is_success: bool
    error_message: str | None
    ssl_valid: bool | None
    checked_at: datetime

    model_config = {"from_attributes": True}
