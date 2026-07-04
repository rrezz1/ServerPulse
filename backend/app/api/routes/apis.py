from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import APIEndpoint, APICheck, HTTPMethod, Project, User
from app.schemas.api import APICheckResponse, APICreate, APIResponse, APIUpdate

router = APIRouter(prefix="/apis", tags=["API Monitoring"])


@router.get("", response_model=list[APIResponse])
async def list_apis(
    project_id: UUID | None = None,
    search: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    query = select(APIEndpoint).join(Project).where(Project.owner_id == current_user.id)
    if project_id:
        query = query.where(APIEndpoint.project_id == project_id)
    if search:
        query = query.where(APIEndpoint.name.ilike(f"%{search}%"))
    result = await db.execute(query.order_by(APIEndpoint.name))
    return result.scalars().all()


@router.post("/projects/{project_id}/apis", response_model=APIResponse, status_code=status.HTTP_201_CREATED)
async def create_api(
    project_id: UUID,
    data: APICreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    api = APIEndpoint(
        project_id=project_id,
        name=data.name,
        url=data.url,
        method=HTTPMethod(data.method),
        headers=data.headers,
        body=data.body,
        interval_seconds=data.interval_seconds,
    )
    db.add(api)
    await db.flush()
    return api


@router.get("/{api_id}", response_model=APIResponse)
async def get_api(
    api_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(APIEndpoint)
        .join(Project)
        .where(APIEndpoint.id == api_id, Project.owner_id == current_user.id)
    )
    api = result.scalar_one_or_none()
    if not api:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="API not found")
    return api


@router.patch("/{api_id}", response_model=APIResponse)
async def update_api(
    api_id: UUID,
    data: APIUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(APIEndpoint)
        .join(Project)
        .where(APIEndpoint.id == api_id, Project.owner_id == current_user.id)
    )
    api = result.scalar_one_or_none()
    if not api:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="API not found")

    update_data = data.model_dump(exclude_unset=True)
    if "method" in update_data:
        update_data["method"] = HTTPMethod(update_data["method"])
    for field, value in update_data.items():
        setattr(api, field, value)
    return api


@router.delete("/{api_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_api(
    api_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(APIEndpoint)
        .join(Project)
        .where(APIEndpoint.id == api_id, Project.owner_id == current_user.id)
    )
    api = result.scalar_one_or_none()
    if not api:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="API not found")
    await db.delete(api)


@router.get("/{api_id}/checks", response_model=list[APICheckResponse])
async def get_api_checks(
    api_id: UUID,
    range: str = Query("24h", pattern="^(1h|24h|7d|30d)$"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(APIEndpoint)
        .join(Project)
        .where(APIEndpoint.id == api_id, Project.owner_id == current_user.id)
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="API not found")

    range_map = {"1h": 1, "24h": 24, "7d": 168, "30d": 720}
    since = datetime.now(UTC) - timedelta(hours=range_map[range])

    checks_result = await db.execute(
        select(APICheck)
        .where(APICheck.api_id == api_id, APICheck.checked_at >= since)
        .order_by(APICheck.checked_at)
    )
    return checks_result.scalars().all()
