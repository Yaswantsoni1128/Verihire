"""Public contact form. The message is stored. It is not emailed."""

from fastapi import APIRouter, Depends, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.company import ContactMessage

router = APIRouter(prefix="/contact", tags=["contact"])


class ContactIn(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    email: EmailStr
    message: str = Field(..., min_length=1, max_length=5000)


class ContactOut(BaseModel):
    message: str
    emailed: bool


@router.post("/", response_model=ContactOut, status_code=status.HTTP_201_CREATED)
def submit_contact(payload: ContactIn, db: Session = Depends(get_db)):
    record = ContactMessage(name=payload.name.strip(), email=str(payload.email), message=payload.message.strip())
    db.add(record)
    db.commit()
    return ContactOut(
        message="Message stored. We will read it in the portal inbox.",
        emailed=False,
    )
