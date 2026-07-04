from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class ServerCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    description: str | None = None
    host: str
    environment: str = "production"
    operating_system: str | None = None
    tags: list[str] = []


class ServerUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    host: str | None = None
    environment: str | None = None
    operating_system: str | None = None
    tags: list[str] | None = None


class ServerResponse(BaseModel):
    id: UUID
    project_id: UUID
    name: str
    description: str | None
    host: str
    environment: str
    operating_system: str | None
    tags: list[str] | None
    status: str
    health_score: float
    agent_token: str | None
    last_seen_at: datetime | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ServerMetricResponse(BaseModel):
    id: UUID
    server_id: UUID
    cpu_usage: float
    ram_usage: float
    disk_usage: float
    network_in: float
    network_out: float
    uptime_seconds: float
    temperature: float | None
    recorded_at: datetime

    model_config = {"from_attributes": True}


class ServerProcessResponse(BaseModel):
    id: UUID
    pid: int
    name: str
    cpu_percent: float
    memory_percent: float
    status: str
    recorded_at: datetime

    model_config = {"from_attributes": True}


class AgentMetricPayload(BaseModel):
    cpu_usage: float
    ram_usage: float
    disk_usage: float
    network_in: float = 0.0
    network_out: float = 0.0
    uptime_seconds: float = 0.0
    temperature: float | None = None
    processes: list[dict] = []
