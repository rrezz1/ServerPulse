from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import (
    Alert,
    AlertStatus,
    APIEndpoint,
    Project,
    Server,
    ServerMetric,
    ServerStatus,
    User,
)
from app.schemas.dashboard import AnalyticsResponse, DashboardStats

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/stats", response_model=DashboardStats)
async def get_dashboard_stats(
    project_id: UUID | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    server_query = select(Server).join(Project).where(Project.owner_id == current_user.id)
    if project_id:
        server_query = server_query.where(Server.project_id == project_id)
    servers_result = await db.execute(server_query)
    servers = servers_result.scalars().all()

    api_query = select(func.count()).select_from(APIEndpoint).join(Project).where(Project.owner_id == current_user.id)
    if project_id:
        api_query = api_query.where(APIEndpoint.project_id == project_id)
    api_count = await db.scalar(api_query) or 0

    alert_query = (
        select(func.count())
        .select_from(Alert)
        .join(Project)
        .where(Project.owner_id == current_user.id, Alert.status == AlertStatus.ACTIVE)
    )
    if project_id:
        alert_query = alert_query.where(Alert.project_id == project_id)
    active_alerts = await db.scalar(alert_query) or 0

    since = datetime.now(UTC) - timedelta(hours=1)
    avg_cpu, avg_ram, net_in, net_out = 0.0, 0.0, 0.0, 0.0
    if servers:
        server_ids = [s.id for s in servers]
        metrics_result = await db.execute(
            select(
                func.avg(ServerMetric.cpu_usage),
                func.avg(ServerMetric.ram_usage),
                func.avg(ServerMetric.network_in),
                func.avg(ServerMetric.network_out),
            ).where(ServerMetric.server_id.in_(server_ids), ServerMetric.recorded_at >= since)
        )
        row = metrics_result.one()
        avg_cpu = float(row[0] or 0)
        avg_ram = float(row[1] or 0)
        net_in = float(row[2] or 0)
        net_out = float(row[3] or 0)

    api_avg_response = await db.scalar(
        select(func.avg(APIEndpoint.avg_response_time))
        .join(Project)
        .where(Project.owner_id == current_user.id)
    ) or 0.0

    api_avg_uptime = await db.scalar(
        select(func.avg(APIEndpoint.uptime_percentage))
        .join(Project)
        .where(Project.owner_id == current_user.id)
    ) or 100.0

    return DashboardStats(
        total_servers=len(servers),
        healthy_servers=sum(1 for s in servers if s.status == ServerStatus.HEALTHY),
        offline_servers=sum(1 for s in servers if s.status == ServerStatus.OFFLINE),
        apis_monitored=api_count,
        active_alerts=active_alerts,
        avg_cpu_usage=round(avg_cpu, 1),
        avg_ram_usage=round(avg_ram, 1),
        avg_response_time=round(float(api_avg_response), 1),
        avg_uptime=round(float(api_avg_uptime), 1),
        network_traffic_in=round(net_in, 1),
        network_traffic_out=round(net_out, 1),
    )


@router.get("/analytics", response_model=AnalyticsResponse)
async def get_analytics(
    project_id: UUID | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    since = datetime.now(UTC) - timedelta(days=30)

    server_query = select(Server).join(Project).where(Project.owner_id == current_user.id)
    if project_id:
        server_query = server_query.where(Server.project_id == project_id)
    servers = (await db.execute(server_query)).scalars().all()

    avg_cpu, avg_ram = 0.0, 0.0
    health_scores = []
    if servers:
        server_ids = [s.id for s in servers]
        metrics = await db.execute(
            select(
                func.avg(ServerMetric.cpu_usage),
                func.avg(ServerMetric.ram_usage),
            ).where(ServerMetric.server_id.in_(server_ids), ServerMetric.recorded_at >= since)
        )
        row = metrics.one()
        avg_cpu = float(row[0] or 0)
        avg_ram = float(row[1] or 0)
        health_scores = [{"name": s.name, "score": s.health_score, "status": s.status.value} for s in servers]

    alert_trends_result = await db.execute(
        select(
            func.date_trunc("day", Alert.created_at).label("day"),
            func.count().label("count"),
        )
        .join(Project)
        .where(Project.owner_id == current_user.id, Alert.created_at >= since)
        .group_by("day")
        .order_by("day")
    )
    alert_trends = [{"date": str(row.day.date()), "count": row.count} for row in alert_trends_result]

    alert_freq_result = await db.execute(
        select(Alert.alert_type, func.count().label("count"))
        .join(Project)
        .where(Project.owner_id == current_user.id, Alert.created_at >= since)
        .group_by(Alert.alert_type)
        .order_by(func.count().desc())
        .limit(5)
    )
    most_frequent_alerts = [
        {"type": row.alert_type.value, "count": row.count} for row in alert_freq_result
    ]

    api_availability = await db.scalar(
        select(func.avg(APIEndpoint.uptime_percentage))
        .join(Project)
        .where(Project.owner_id == current_user.id)
    ) or 100.0

    api_response = await db.scalar(
        select(func.avg(APIEndpoint.avg_response_time))
        .join(Project)
        .where(Project.owner_id == current_user.id)
    ) or 0.0

    return AnalyticsResponse(
        avg_cpu_usage=round(avg_cpu, 1),
        avg_ram_usage=round(avg_ram, 1),
        most_active_servers=sorted(health_scores, key=lambda x: x["score"])[:5],
        most_frequent_alerts=most_frequent_alerts,
        api_availability=round(float(api_availability), 1),
        avg_response_time=round(float(api_response), 1),
        alert_trends=alert_trends,
        monthly_uptime=[{"month": datetime.now(UTC).strftime("%B"), "uptime": float(api_availability)}],
        server_health_scores=health_scores,
    )
