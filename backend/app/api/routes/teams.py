import secrets
from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_admin_user, get_current_user
from app.models import Project, Team, TeamInvitation, TeamMember, TeamRole, User
from app.schemas.team import TeamInvitationResponse, TeamInviteCreate, TeamMemberResponse
from app.services.email import _send_email

router = APIRouter(prefix="/teams", tags=["Teams"])


@router.post("/projects/{project_id}/invite", response_model=TeamInvitationResponse, status_code=status.HTTP_201_CREATED)
async def invite_member(
    project_id: UUID,
    data: TeamInviteCreate,
    current_user: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    team_result = await db.execute(select(Team).where(Team.project_id == project_id))
    team = team_result.scalar_one_or_none()
    if not team:
        team = Team(project_id=project_id, name=f"{project.name} Team")
        db.add(team)
        await db.flush()

    token = secrets.token_urlsafe(32)
    invitation = TeamInvitation(
        team_id=team.id,
        email=data.email,
        role=TeamRole(data.role),
        token=token,
        expires_at=datetime.now(UTC) + timedelta(days=7),
    )
    db.add(invitation)
    await db.flush()

    await _send_email(
        data.email,
        f"Invitation to join {project.name} on ServerPulse",
        f"You've been invited to join the {project.name} team.\n\nAccept: http://localhost:5173/invite/{token}",
    )
    return invitation


@router.get("/projects/{project_id}/members", response_model=list[TeamMemberResponse])
async def list_members(
    project_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(TeamMember, User)
        .join(Team)
        .join(User, TeamMember.user_id == User.id)
        .where(Team.project_id == project_id)
    )
    members = []
    for member, user in result:
        resp = TeamMemberResponse.model_validate(member)
        resp.email = user.email
        resp.full_name = user.full_name
        members.append(resp)
    return members
