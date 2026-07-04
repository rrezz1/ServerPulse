import json
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import AIReport, Alert, AlertStatus, APICheck, LogEntry, Project, Server, ServerMetric, User
from app.schemas.dashboard import AIAnalysisRequest, AIAnalysisResponse
from app.services.ai import generate_diagnosis

router = APIRouter(prefix="/ai", tags=["AI Diagnostics"])


@router.post("/analyze", response_model=AIAnalysisResponse)
async def analyze(
    data: AIAnalysisRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    context: dict = {}

    if data.server_id:
        result = await db.execute(
            select(Server)
            .join(Project)
            .where(Server.id == data.server_id, Project.owner_id == current_user.id)
        )
        server = result.scalar_one_or_none()
        if not server:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Server not found")

        metrics_result = await db.execute(
            select(ServerMetric)
            .where(ServerMetric.server_id == server.id)
            .order_by(ServerMetric.recorded_at.desc())
            .limit(20)
        )
        alerts_result = await db.execute(
            select(Alert)
            .where(Alert.server_id == server.id, Alert.status == AlertStatus.ACTIVE)
        )
        logs_result = await db.execute(
            select(LogEntry)
            .where(LogEntry.server_id == server.id)
            .order_by(LogEntry.timestamp.desc())
            .limit(20)
        )

        context = {
            "type": "server",
            "server": {"name": server.name, "host": server.host, "status": server.status.value, "health_score": server.health_score},
            "metrics": [{"cpu": m.cpu_usage, "ram": m.ram_usage, "disk": m.disk_usage, "at": str(m.recorded_at)} for m in metrics_result.scalars()],
            "alerts": [{"title": a.title, "severity": a.severity.value} for a in alerts_result.scalars()],
            "logs": [{"level": l.level.value, "message": l.message} for l in logs_result.scalars()],
        }

    elif data.api_id:
        from app.models import APIEndpoint
        result = await db.execute(
            select(APIEndpoint)
            .join(Project)
            .where(APIEndpoint.id == data.api_id, Project.owner_id == current_user.id)
        )
        api = result.scalar_one_or_none()
        if not api:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="API not found")

        checks_result = await db.execute(
            select(APICheck)
            .where(APICheck.api_id == api.id)
            .order_by(APICheck.checked_at.desc())
            .limit(20)
        )
        context = {
            "type": "api",
            "api": {"name": api.name, "url": api.url, "status": api.status.value, "uptime": api.uptime_percentage},
            "checks": [{"response_time": c.response_time_ms, "status_code": c.status_code, "success": c.is_success} for c in checks_result.scalars()],
        }
    else:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Provide server_id or api_id")

    analysis = await generate_diagnosis(context)

    report = AIReport(
        project_id=data.project_id,
        server_id=data.server_id,
        api_id=data.api_id,
        analysis=analysis,
        context_data=context,
    )
    db.add(report)
    await db.flush()
    return report


@router.get("/reports/{resource_id}", response_model=list[AIAnalysisResponse])
async def list_reports(
    resource_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(AIReport)
        .where((AIReport.server_id == resource_id) | (AIReport.api_id == resource_id))
        .order_by(AIReport.created_at.desc())
        .limit(10)
    )
    return result.scalars().all()
