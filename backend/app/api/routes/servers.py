import secrets
from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import Project, Server, ServerMetric, ServerProcess, ServerStatus, User
from app.schemas.server import (
    AgentMetricPayload,
    ServerCreate,
    ServerMetricResponse,
    ServerProcessResponse,
    ServerResponse,
    ServerUpdate,
)

router = APIRouter(prefix="/servers", tags=["Servers"])


async def _verify_project_access(project_id: UUID, user: User, db: AsyncSession) -> Project:
    result = await db.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == user.id)
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    return project


@router.get("", response_model=list[ServerResponse])
async def list_servers(
    project_id: UUID | None = None,
    search: str | None = None,
    status_filter: str | None = Query(None, alias="status"),
    environment: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    query = (
        select(Server)
        .join(Project)
        .where(Project.owner_id == current_user.id)
    )
    if project_id:
        query = query.where(Server.project_id == project_id)
    if search:
        query = query.where(Server.name.ilike(f"%{search}%"))
    if status_filter:
        query = query.where(Server.status == status_filter)
    if environment:
        query = query.where(Server.environment == environment)

    result = await db.execute(query.order_by(Server.name))
    return result.scalars().all()


@router.post("/projects/{project_id}/servers", response_model=ServerResponse, status_code=status.HTTP_201_CREATED)
async def create_server(
    project_id: UUID,
    data: ServerCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await _verify_project_access(project_id, current_user, db)
    server = Server(
        project_id=project_id,
        name=data.name,
        description=data.description,
        host=data.host,
        environment=data.environment,
        operating_system=data.operating_system,
        tags=data.tags,
        agent_token=secrets.token_urlsafe(32),
    )
    db.add(server)
    await db.flush()
    return server


@router.get("/{server_id}", response_model=ServerResponse)
async def get_server(
    server_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Server)
        .join(Project)
        .where(Server.id == server_id, Project.owner_id == current_user.id)
    )
    server = result.scalar_one_or_none()
    if not server:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Server not found")
    return server


@router.patch("/{server_id}", response_model=ServerResponse)
async def update_server(
    server_id: UUID,
    data: ServerUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Server)
        .join(Project)
        .where(Server.id == server_id, Project.owner_id == current_user.id)
    )
    server = result.scalar_one_or_none()
    if not server:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Server not found")

    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(server, field, value)
    return server


@router.delete("/{server_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_server(
    server_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Server)
        .join(Project)
        .where(Server.id == server_id, Project.owner_id == current_user.id)
    )
    server = result.scalar_one_or_none()
    if not server:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Server not found")
    await db.delete(server)


@router.get("/{server_id}/metrics", response_model=list[ServerMetricResponse])
async def get_server_metrics(
    server_id: UUID,
    range: str = Query("24h", pattern="^(1h|24h|7d|30d)$"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Server)
        .join(Project)
        .where(Server.id == server_id, Project.owner_id == current_user.id)
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Server not found")

    range_map = {"1h": 1, "24h": 24, "7d": 168, "30d": 720}
    since = datetime.now(UTC) - timedelta(hours=range_map[range])

    metrics_result = await db.execute(
        select(ServerMetric)
        .where(ServerMetric.server_id == server_id, ServerMetric.recorded_at >= since)
        .order_by(ServerMetric.recorded_at)
    )
    return metrics_result.scalars().all()


@router.get("/{server_id}/processes", response_model=list[ServerProcessResponse])
async def get_server_processes(
    server_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Server)
        .join(Project)
        .where(Server.id == server_id, Project.owner_id == current_user.id)
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Server not found")

    proc_result = await db.execute(
        select(ServerProcess)
        .where(ServerProcess.server_id == server_id)
        .order_by(ServerProcess.cpu_percent.desc())
        .limit(20)
    )
    return proc_result.scalars().all()


@router.post("/agent/metrics", status_code=status.HTTP_201_CREATED)
async def receive_agent_metrics(
    data: AgentMetricPayload,
    token: str = Query(...),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Server).where(Server.agent_token == token))
    server = result.scalar_one_or_none()
    if not server:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid agent token")

    metric = ServerMetric(
        server_id=server.id,
        cpu_usage=data.cpu_usage,
        ram_usage=data.ram_usage,
        disk_usage=data.disk_usage,
        network_in=data.network_in,
        network_out=data.network_out,
        uptime_seconds=data.uptime_seconds,
        temperature=data.temperature,
    )
    db.add(metric)

    server.last_seen_at = datetime.now(UTC)
    if data.cpu_usage > 90 or data.ram_usage > 85:
        server.status = ServerStatus.CRITICAL
    elif data.cpu_usage > 70 or data.ram_usage > 70:
        server.status = ServerStatus.WARNING
    else:
        server.status = ServerStatus.HEALTHY

    server.health_score = max(0, 100 - (data.cpu_usage * 0.4 + data.ram_usage * 0.3 + data.disk_usage * 0.3))

    for proc in data.processes:
        db.add(ServerProcess(
            server_id=server.id,
            pid=proc.get("pid", 0),
            name=proc.get("name", "unknown"),
            cpu_percent=proc.get("cpu_percent", 0),
            memory_percent=proc.get("memory_percent", 0),
            status=proc.get("status", "running"),
        ))

    return {"status": "ok"}
