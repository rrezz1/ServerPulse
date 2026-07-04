from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import LogEntry, Project, User
from app.schemas.notification import LogResponse

router = APIRouter(prefix="/logs", tags=["Logs"])


@router.get("", response_model=list[LogResponse])
async def list_logs(
    project_id: UUID | None = None,
    server_id: UUID | None = None,
    level: str | None = None,
    search: str | None = None,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    limit: int = Query(100, le=500),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    query = select(LogEntry).join(Project).where(Project.owner_id == current_user.id)
    if project_id:
        query = query.where(LogEntry.project_id == project_id)
    if server_id:
        query = query.where(LogEntry.server_id == server_id)
    if level:
        query = query.where(LogEntry.level == level)
    if search:
        query = query.where(LogEntry.message.ilike(f"%{search}%"))
    if start_date:
        query = query.where(LogEntry.timestamp >= start_date)
    if end_date:
        query = query.where(LogEntry.timestamp <= end_date)

    result = await db.execute(query.order_by(LogEntry.timestamp.desc()).limit(limit))
    return result.scalars().all()
