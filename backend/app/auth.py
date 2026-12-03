import hashlib
import logging
import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import PasswordResetToken, User, utcnow
from app.schemas import (
    ChangePasswordRequest, ForgotPasswordRequest, LoginRequest, RegisterRequest,
    ResetPasswordRequest, TokenResponse, UserOut, UserUpdate,
)
from app.services.mail_service import reset_email, send_email

log = logging.getLogger("travelmate.auth")

router = APIRouter(prefix="/auth", tags=["auth"])
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)


def hash_password(p: str) -> str:
    return pwd_context.hash(p)


def verify_password(p: str, h: str) -> bool:
    try:
        return pwd_context.verify(p, h)
    except Exception:
        return False


def create_token(user_id: int) -> str:
    exp = datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_expire_minutes)
    return jwt.encode({"sub": str(user_id), "exp": exp},
                      settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def get_current_user(token: Optional[str] = Depends(oauth2_scheme),
                     db: Session = Depends(get_db)) -> User:
    if not token:
        raise HTTPException(401, "Not authenticated")
    try:
        payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
        user_id = int(payload.get("sub"))
    except (JWTError, TypeError, ValueError):
        raise HTTPException(401, "Invalid or expired token")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(401, "User not found")
    return user


def _find_user(db: Session, email: str) -> Optional[User]:
    # case-insensitive so "Ayan@x.com" and "ayan@x.com" are the same account
    return db.query(User).filter(func.lower(User.email) == email.strip().lower()).first()


def _authenticate(db: Session, email: str, password: str) -> User:
    user = _find_user(db, email)
    if not user or not verify_password(password, user.hashed_password):
        raise HTTPException(401, "Invalid email or password")
    return user


@router.post("/register", response_model=TokenResponse)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    if _find_user(db, email):
        raise HTTPException(400, "Email already registered")
    user = User(
        email=email,
        hashed_password=hash_password(payload.password),
        name=payload.name or email.split("@")[0],
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return TokenResponse(access_token=create_token(user.id), user=UserOut.model_validate(user))


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = _authenticate(db, payload.email, payload.password)
    return TokenResponse(access_token=create_token(user.id), user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user


@router.put("/me", response_model=UserOut)
def update_me(payload: UserUpdate, db: Session = Depends(get_db),
              user: User = Depends(get_current_user)):
    user.name = payload.name
    db.commit()
    db.refresh(user)
    return user


# ---------- forgot / reset / change password ----------
def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _valid_reset(db: Session, token: str) -> Optional[PasswordResetToken]:
    row = db.query(PasswordResetToken).filter(PasswordResetToken.token_hash == _hash_token(token)).first()
    if not row or row.used or row.expires_at < utcnow():
        return None
    return row


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    """Always answers the same way, so nobody can use it to find out which e-mails have accounts.

    With SMTP configured the link is e-mailed. Without SMTP (dev mode) the link is returned in
    `dev_reset_link` (only for real accounts) and written to the server log.
    """
    out = {"message": "If an account exists for that e-mail, a reset link has been sent.",
           "email_sent": False, "dev_reset_link": None}
    user = _find_user(db, payload.email)
    if not user:
        return out

    # invalidate older unused links, then issue a fresh one
    db.query(PasswordResetToken).filter(
        PasswordResetToken.user_id == user.id, PasswordResetToken.used.is_(False)
    ).update({"used": True})
    token = secrets.token_urlsafe(32)
    db.add(PasswordResetToken(
        user_id=user.id, token_hash=_hash_token(token),
        expires_at=utcnow() + timedelta(minutes=settings.reset_token_minutes),
    ))
    db.commit()

    link = f"{settings.frontend_url.rstrip('/')}/reset-password?token={token}"
    if settings.smtp_configured:
        subject, text, html = reset_email(user.name or "there", link, settings.reset_token_minutes)
        out["email_sent"] = send_email(user.email, subject, text, html)
        if not out["email_sent"]:
            log.error("Reset e-mail failed for user %s; link: %s", user.id, link)
            out["message"] = "We couldn't send the e-mail right now. Please try again in a few minutes."
    else:
        log.warning("SMTP not configured - password reset link for %s: %s", user.email, link)
        out["dev_reset_link"] = link
    return out


@router.get("/reset-password/check")
def check_reset_token(token: str, db: Session = Depends(get_db)):
    return {"valid": _valid_reset(db, token) is not None}


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    row = _valid_reset(db, payload.token)
    if not row:
        raise HTTPException(400, "This reset link is invalid or has expired. Please request a new one.")
    user = db.query(User).filter(User.id == row.user_id).first()
    if not user:
        raise HTTPException(400, "This reset link is invalid or has expired. Please request a new one.")
    user.hashed_password = hash_password(payload.password)
    row.used = True
    db.commit()
    return {"ok": True, "message": "Password updated. You can sign in now."}


@router.post("/change-password")
def change_password(payload: ChangePasswordRequest, db: Session = Depends(get_db),
                    user: User = Depends(get_current_user)):
    if not verify_password(payload.current_password, user.hashed_password):
        raise HTTPException(400, "Current password is incorrect")
    user.hashed_password = hash_password(payload.new_password)
    db.commit()
    return {"ok": True}
