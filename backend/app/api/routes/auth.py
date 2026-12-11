from fastapi import APIRouter, Depends, HTTPException, status, Request
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import timedelta

from app.api.deps import get_auth_service, get_current_active_user
from app.core.config import settings
from app.core.rate_limit import limiter
from app.schemas.user import UserCreate, UserResponse, Token, UserUpdate, PasswordChange
from app.models.user import User
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])

# Rate limiting uses the shared limiter so every instance shares the same
# per-IP bucket. Limits are configured in Settings.
auth_limiter = limiter


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
@auth_limiter.limit(settings.RATE_LIMIT_AUTH_REGISTER)
async def register(
    request: Request,
    user_data: UserCreate,
    auth_service: AuthService = Depends(get_auth_service)
):
    # Check if user exists
    existing_user = await auth_service.get_user_by_email(user_data.email)
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )
    
    user = await auth_service.create_user(user_data, request)
    return user


@router.post("/login", response_model=Token)
@auth_limiter.limit(settings.RATE_LIMIT_AUTH_LOGIN)
async def login(
    request: Request,
    form_data: OAuth2PasswordRequestForm = Depends(),
    auth_service: AuthService = Depends(get_auth_service)
):
    user = await auth_service.authenticate_user(form_data.username, form_data.password, request)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    access_token = auth_service.create_access_token(
        data={"sub": str(user.id), "email": user.email}
    )
    
    await auth_service.update_last_login(user.id)
    
    return {"access_token": access_token, "token_type": "bearer"}


@router.post("/logout")
@auth_limiter.limit(settings.RATE_LIMIT_API_DEFAULT)
async def logout(
    request: Request,
    current_user: User = Depends(get_current_active_user),
    auth_service: AuthService = Depends(get_auth_service)
):
    await auth_service.logout(current_user, request)
    return {"message": "Logged out successfully"}


@router.post("/change-password")
@auth_limiter.limit(settings.RATE_LIMIT_AUTH_REGISTER)
async def change_password(
    request: Request,
    password_data: PasswordChange,
    current_user: User = Depends(get_current_active_user),
    auth_service: AuthService = Depends(get_auth_service)
):
    success = await auth_service.change_password(current_user, password_data, request)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect"
        )
    return {"message": "Password changed successfully"}


@router.get("/me", response_model=UserResponse)
@auth_limiter.limit(settings.RATE_LIMIT_API_DEFAULT)
async def get_current_user_info(
    request: Request,
    current_user: User = Depends(get_current_active_user)
):
    return current_user


@router.patch("/me", response_model=UserResponse)
@auth_limiter.limit(settings.RATE_LIMIT_API_DEFAULT)
async def update_current_user(
    request: Request,
    user_data: UserUpdate,
    current_user: User = Depends(get_current_active_user),
    auth_service: AuthService = Depends(get_auth_service)
):
    update_data = user_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(current_user, field, value)
    
    await auth_service.db.commit()
    await auth_service.db.refresh(current_user)
    return current_user