from datetime import datetime, timedelta, timezone
from typing import Optional
import uuid
from jose import jwt, JWTError
from passlib.context import CryptContext
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update as sqlalchemy_update
from fastapi import Request

from app.core.config import settings
from app.models.user import User
from app.schemas.user import UserCreate, UserInDB, TokenData, PasswordChange
from app.services.audit_service import (
    AuditService, audit_user_register, audit_user_login, 
    audit_user_logout, audit_password_change
)

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


class AuthService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.audit = AuditService(db)

    def verify_password(self, plain_password: str, hashed_password: str) -> bool:
        return pwd_context.verify(plain_password, hashed_password)

    def get_password_hash(self, password: str) -> str:
        return pwd_context.hash(password)

    async def get_user_by_email(self, email: str) -> Optional[User]:
        result = await self.db.execute(select(User).where(User.email == email))
        return result.scalar_one_or_none()

    async def get_user_by_id(self, user_id: uuid.UUID) -> Optional[User]:
        result = await self.db.execute(select(User).where(User.id == user_id))
        return result.scalar_one_or_none()

    async def create_user(self, user_data: UserCreate, request: Optional[Request] = None) -> User:
        hashed_password = self.get_password_hash(user_data.password)
        user = User(
            email=user_data.email,
            hashed_password=hashed_password,
            full_name=user_data.full_name,
            company_name=user_data.company_name,
            role=user_data.role,
        )
        self.db.add(user)
        await self.db.commit()
        await self.db.refresh(user)
        
        # Audit log
        if request:
            await audit_user_register(self.db, user, request)
        
        return user

    async def authenticate_user(self, email: str, password: str, request: Optional[Request] = None) -> Optional[User]:
        user = await self.get_user_by_email(email)
        if not user:
            if request:
                await audit_user_login(self.db, None, request, success=False, error=email)
            return None
        if not self.verify_password(password, user.hashed_password):
            if request:
                await audit_user_login(self.db, user, request, success=False, error="invalid_password")
            return None
        
        if request:
            await audit_user_login(self.db, user, request, success=True)
        
        return user

    def create_access_token(self, data: dict, expires_delta: Optional[timedelta] = None) -> str:
        to_encode = data.copy()
        if expires_delta:
            expire = datetime.now(timezone.utc) + expires_delta
        else:
            expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        to_encode.update({"exp": expire})
        encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
        return encoded_jwt

    async def decode_token(self, token: str) -> Optional[TokenData]:
        try:
            payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
            user_id: str = payload.get("sub")
            email: str = payload.get("email")
            if user_id is None:
                return None
            return TokenData(user_id=uuid.UUID(user_id), email=email)
        except JWTError:
            return None

    async def get_current_user(self, token: str) -> Optional[User]:
        token_data = await self.decode_token(token)
        if not token_data:
            return None
        user = await self.get_user_by_id(token_data.user_id)
        if not user or not user.is_active:
            return None
        return user

    async def update_last_login(self, user_id: uuid.UUID):
        await self.db.execute(
            sqlalchemy_update(User)
            .where(User.id == user_id)
            .values(last_login=datetime.now(timezone.utc))
        )
        await self.db.commit()

    async def change_password(self, user: User, password_data: PasswordChange, request: Optional[Request] = None) -> bool:
        """Change user password with current password verification"""
        if not self.verify_password(password_data.current_password, user.hashed_password):
            return False
        
        user.hashed_password = self.get_password_hash(password_data.new_password)
        await self.db.commit()
        
        if request:
            await audit_password_change(self.db, user, request)
        
        return True

    async def logout(self, user: User, request: Optional[Request] = None):
        """Log user out (audit logging)"""
        if request:
            await audit_user_logout(self.db, user, request)