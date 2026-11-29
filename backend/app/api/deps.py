"""Authentication and authorization dependencies for protected routes."""

from typing import Annotated, Collection

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import decode_token, get_token_subject
from app.models.user import User
from app.repositories.user import UserRepository

# Bearer token scheme. tokenUrl points at the login endpoint for OpenAPI docs.
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


def get_db_session(db: Session = Depends(get_db)) -> Session:
    return db


def get_current_user(
    token: Annotated[str, Depends(oauth2_scheme)],
    db: Session = Depends(get_db),
) -> User:
    """Return the authenticated user from a bearer access token.

    Raises 401 if the token is missing, invalid, expired, or the user is
    inactive. Never returns None.
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = decode_token(token)
        if payload.get("type") != "access":
            raise credentials_exception
        user_id = get_token_subject(payload)
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    repo = UserRepository(db)
    user = repo.get(int(user_id))
    if user is None or not user.is_active:
        raise credentials_exception
    return user


def require_role(allowed_roles: Collection[str]):
    """Return a dependency that requires the current user to hold one of the
    given roles.

    Usage: Depends(require_role(["admin", "recruiter"]))
    """

    def role_checker(current_user: User = Depends(get_current_user)) -> User:
        user_role = current_user.role.name if current_user.role else None
        if user_role not in set(allowed_roles):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions",
            )
        return current_user

    return role_checker


# Convenience dependencies
require_candidate = require_role(["candidate"])
require_recruiter = require_role(["recruiter", "admin"])
require_reviewer = require_role(["reviewer", "admin"])
require_admin = require_role(["admin"])
