import logging
from typing import Optional, Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from fastapi import Request

from app.models.audit import AuditLog, AuditAction
from app.models.user import User
from app.core.config import settings

logger = logging.getLogger(__name__)


class AuditService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def log(
        self,
        action: AuditAction,
        user: Optional[User] = None,
        request: Optional[Request] = None,
        resource_type: Optional[str] = None,
        resource_id: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None,
        success: bool = True,
        error_message: Optional[str] = None,
    ) -> Optional[AuditLog]:
        """Log an audit event (no-op when AUDIT_LOG_ENABLED is false)."""
        if not settings.AUDIT_LOG_ENABLED:
            return None

        # Extract request info
        ip_address = None
        user_agent = None
        request_id = None
        
        if request:
            ip_address = request.client.host if request.client else None
            user_agent = request.headers.get("user-agent")
            request_id = request.headers.get("x-request-id")
        
        parsed_resource_id = None
        if resource_id:
            try:
                import uuid as _uuid
                parsed_resource_id = resource_id if isinstance(resource_id, _uuid.UUID) else _uuid.UUID(str(resource_id))
            except ValueError:
                details = {**(details or {}), "raw_resource_id": str(resource_id)}

        audit_log = AuditLog(
            user_id=user.id if user else None,
            action=action,
            resource_type=resource_type,
            resource_id=parsed_resource_id,
            ip_address=ip_address,
            user_agent=user_agent,
            request_id=request_id,
            details=details,
            success="true" if success else "false",
            error_message=error_message,
        )
        
        try:
            self.db.add(audit_log)
            await self.db.flush()
            await self.db.commit()  # Persist immediately so audit trails survive later rollbacks
        except Exception as e:
            logger.error(f"Failed to write audit log: {e}")
            try:
                await self.db.rollback()
            except Exception:
                pass
            # Don't raise - audit logging should never break the main flow
        
        return audit_log

    async def get_user_audit_logs(
        self, 
        user_id: str, 
        limit: int = 100, 
        offset: int = 0
    ) -> list[AuditLog]:
        """Get audit logs for a user"""
        result = await self.db.execute(
            select(AuditLog)
            .where(AuditLog.user_id == user_id)
            .order_by(AuditLog.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
        return result.scalars().all()

    async def get_resource_audit_logs(
        self,
        resource_type: str,
        resource_id: str,
        limit: int = 100
    ) -> list[AuditLog]:
        """Get audit logs for a specific resource"""
        result = await self.db.execute(
            select(AuditLog)
            .where(AuditLog.resource_type == resource_type)
            .where(AuditLog.resource_id == resource_id)
            .order_by(AuditLog.created_at.desc())
            .limit(limit)
        )
        return result.scalars().all()


# Convenience functions for common audit events
async def audit_user_register(db: AsyncSession, user: User, request: Request):
    await AuditService(db).log(
        action=AuditAction.USER_REGISTER,
        user=user,
        request=request,
        resource_type="user",
        resource_id=str(user.id),
        details={"email": user.email, "role": user.role.value},
    )

async def audit_user_login(db: AsyncSession, user: User, request: Request, success: bool = True, error: str = None):
    await AuditService(db).log(
        action=AuditAction.USER_LOGIN if success else AuditAction.USER_LOGIN_FAILED,
        user=user if success else None,
        request=request,
        resource_type="user",
        resource_id=str(user.id) if user else None,
        details={"email": user.email} if user else {"attempted_email": error},
        success=success,
        error_message=error if not success else None,
    )

async def audit_user_logout(db: AsyncSession, user: User, request: Request):
    await AuditService(db).log(
        action=AuditAction.USER_LOGOUT,
        user=user,
        request=request,
        resource_type="user",
        resource_id=str(user.id),
    )

async def audit_password_change(db: AsyncSession, user: User, request: Request):
    await AuditService(db).log(
        action=AuditAction.PASSWORD_CHANGE,
        user=user,
        request=request,
        resource_type="user",
        resource_id=str(user.id),
    )

async def audit_project_create(db: AsyncSession, user: User, request: Request, project_id: str, project_type: str):
    await AuditService(db).log(
        action=AuditAction.PROJECT_CREATE,
        user=user,
        request=request,
        resource_type="project",
        resource_id=project_id,
        details={"project_type": project_type},
    )

async def audit_project_analyze(db: AsyncSession, user: User, request: Request, project_id: str):
    await AuditService(db).log(
        action=AuditAction.PROJECT_ANALYZE,
        user=user,
        request=request,
        resource_type="project",
        resource_id=project_id,
    )

async def audit_clarification_answer(db: AsyncSession, user: User, request: Request, project_id: str, clarification_id: str):
    await AuditService(db).log(
        action=AuditAction.CLARIFICATION_ANSWER,
        user=user,
        request=request,
        resource_type="clarification",
        resource_id=clarification_id,
        details={"project_id": project_id},
    )

async def audit_brief_generate(db: AsyncSession, user: User, request: Request, project_id: str, brief_version: int):
    await AuditService(db).log(
        action=AuditAction.BRIEF_GENERATE,
        user=user,
        request=request,
        resource_type="brief",
        resource_id=project_id,
        details={"version": brief_version},
    )