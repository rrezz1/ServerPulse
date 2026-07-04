from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, EmailStr


class TeamInviteCreate(BaseModel):
    email: EmailStr
    role: str = "member"


class TeamMemberResponse(BaseModel):
    id: UUID
    user_id: UUID
    role: str
    joined_at: datetime
    email: str | None = None
    full_name: str | None = None

    model_config = {"from_attributes": True}


class TeamInvitationResponse(BaseModel):
    id: UUID
    email: str
    role: str
    expires_at: datetime
    created_at: datetime

    model_config = {"from_attributes": True}
