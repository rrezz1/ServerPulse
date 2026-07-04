from datetime import datetime
from uuid import UUID

from pydantic import BaseModel


class AlertResponse(BaseModel):
    id: UUID
    project_id: UUID
    server_id: UUID | None
    api_id: UUID | None
    alert_type: str
    severity: str
    status: str
    title: str
    description: str
    threshold_value: float | None
    current_value: float | None
    created_at: datetime
    resolved_at: datetime | None

    model_config = {"from_attributes": True}


class AlertThresholdCreate(BaseModel):
    alert_type: str
    warning_threshold: float
    critical_threshold: float
    is_enabled: bool = True


class AlertThresholdResponse(BaseModel):
    id: UUID
    project_id: UUID
    alert_type: str
    warning_threshold: float
    critical_threshold: float
    is_enabled: bool

    model_config = {"from_attributes": True}


class AlertUpdate(BaseModel):
    status: str | None = None
