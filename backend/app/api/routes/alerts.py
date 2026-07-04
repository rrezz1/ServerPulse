from datetime import UTC, datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import Alert, AlertStatus, AlertThreshold, AlertType, Project, User
from app.schemas.alert import AlertResponse, AlertThresholdCreate, AlertThresholdResponse, AlertUpdate

router = APIRouter(prefix="/alerts", tags=["Alerts"])


@router.get("", response_model=list[AlertResponse])
async def list_alerts(
    project_id: UUID | None = None,
    severity: str | None = None,
    status_filter: str | None = Query(None, alias="status"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    query = select(Alert).join(Project).where(Project.owner_id == current_user.id)
    if project_id:
        query = query.where(Alert.project_id == project_id)
    if severity:
        query = query.where(Alert.severity == severity)
    if status_filter:
        query = query.where(Alert.status == status_filter)
    result = await db.execute(query.order_by(Alert.created_at.desc()))
    return result.scalars().all()


@router.patch("/{alert_id}", response_model=AlertResponse)
async def update_alert(
    alert_id: UUID,
    data: AlertUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Alert)
        .join(Project)
        .where(Alert.id == alert_id, Project.owner_id == current_user.id)
    )
    alert = result.scalar_one_or_none()
    if not alert:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found")

    if data.status:
        alert.status = AlertStatus(data.status)
        if alert.status == AlertStatus.RESOLVED:
            alert.resolved_at = datetime.now(UTC)
    return alert


@router.get("/thresholds/{project_id}", response_model=list[AlertThresholdResponse])
async def list_thresholds(
    project_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    thresholds = await db.execute(
        select(AlertThreshold).where(AlertThreshold.project_id == project_id)
    )
    return thresholds.scalars().all()


@router.post("/thresholds/{project_id}", response_model=AlertThresholdResponse, status_code=status.HTTP_201_CREATED)
async def create_threshold(
    project_id: UUID,
    data: AlertThresholdCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    threshold = AlertThreshold(
        project_id=project_id,
        alert_type=AlertType(data.alert_type),
        warning_threshold=data.warning_threshold,
        critical_threshold=data.critical_threshold,
        is_enabled=data.is_enabled,
    )
    db.add(threshold)
    await db.flush()
    return threshold
