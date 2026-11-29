"""Recruiter company profile stored on the server."""

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import require_recruiter
from app.core.database import get_db
from app.models.company import CompanyProfile
from app.models.user import User

router = APIRouter(prefix="/company", tags=["company"])


class CompanyIn(BaseModel):
    name: str = Field("", max_length=255)
    about: str = ""
    industry: str = Field("", max_length=255)
    established: str = Field("", max_length=32)
    website: str = Field("", max_length=255)
    vision: str = ""


class CompanyOut(CompanyIn):
    id: int | None = None


def _out(profile: CompanyProfile | None) -> CompanyOut:
    if profile is None:
        return CompanyOut()
    return CompanyOut(
        id=profile.id,
        name=profile.name or "",
        about=profile.about or "",
        industry=profile.industry or "",
        established=profile.established or "",
        website=profile.website or "",
        vision=profile.vision or "",
    )


@router.get("/me", response_model=CompanyOut)
def get_company(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_recruiter),
):
    profile = db.query(CompanyProfile).filter(CompanyProfile.user_id == current_user.id).first()
    return _out(profile)


@router.put("/me", response_model=CompanyOut)
def save_company(
    payload: CompanyIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_recruiter),
):
    profile = db.query(CompanyProfile).filter(CompanyProfile.user_id == current_user.id).first()
    if profile is None:
        profile = CompanyProfile(user_id=current_user.id)
        db.add(profile)
    profile.name = payload.name.strip() or None
    profile.about = payload.about.strip() or None
    profile.industry = payload.industry.strip() or None
    profile.established = payload.established.strip() or None
    profile.website = payload.website.strip() or None
    profile.vision = payload.vision.strip() or None
    db.commit()
    db.refresh(profile)
    return _out(profile)
