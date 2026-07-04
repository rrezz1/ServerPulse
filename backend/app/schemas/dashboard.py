from datetime import datetime
from uuid import UUID

from pydantic import BaseModel


class DashboardStats(BaseModel):
    total_servers: int
    healthy_servers: int
    offline_servers: int
    apis_monitored: int
    active_alerts: int
    avg_cpu_usage: float
    avg_ram_usage: float
    avg_response_time: float
    avg_uptime: float
    network_traffic_in: float
    network_traffic_out: float


class AnalyticsResponse(BaseModel):
    avg_cpu_usage: float
    avg_ram_usage: float
    most_active_servers: list[dict]
    most_frequent_alerts: list[dict]
    api_availability: float
    avg_response_time: float
    alert_trends: list[dict]
    monthly_uptime: list[dict]
    server_health_scores: list[dict]


class AIAnalysisRequest(BaseModel):
    server_id: UUID | None = None
    api_id: UUID | None = None
    project_id: UUID | None = None


class AIAnalysisResponse(BaseModel):
    id: UUID
    analysis: str
    created_at: datetime

    model_config = {"from_attributes": True}


class UserSettingsUpdate(BaseModel):
    theme: str | None = None
    email_notifications: bool | None = None
    alert_notifications: bool | None = None
    timezone: str | None = None


class UserSettingsResponse(BaseModel):
    theme: str
    email_notifications: bool
    alert_notifications: bool
    timezone: str

    model_config = {"from_attributes": True}
