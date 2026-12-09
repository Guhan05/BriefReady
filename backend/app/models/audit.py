from sqlalchemy import Column, String, Text, DateTime, ForeignKey, Enum as SQLEnum, JSON, Index
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func
import uuid
import enum
from app.db.base import Base


class AuditAction(str, enum.Enum):
    # Auth events
    USER_REGISTER = "user.register"
    USER_LOGIN = "user.login"
    USER_LOGIN_FAILED = "user.login_failed"
    USER_LOGOUT = "user.logout"
    PASSWORD_CHANGE = "user.password_change"
    PROFILE_UPDATE = "user.profile_update"
    
    # Project events
    PROJECT_CREATE = "project.create"
    PROJECT_UPDATE = "project.update"
    PROJECT_DELETE = "project.delete"
    PROJECT_ANALYZE = "project.analyze"
    PROJECT_EXPORT = "project.export"
    
    # Clarification events
    CLARIFICATION_ADD = "clarification.add"
    CLARIFICATION_ANSWER = "clarification.answer"
    CLARIFICATION_DELETE = "clarification.delete"
    
    # Brief events
    BRIEF_GENERATE = "brief.generate"
    BRIEF_UPDATE = "brief.update"
    BRIEF_EXPORT = "brief.export"
    
    # Admin events
    USER_SUSPEND = "admin.user_suspend"
    USER_DELETE = "admin.user_delete"


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    action = Column(SQLEnum(AuditAction), nullable=False, index=True)
    resource_type = Column(String(50), nullable=True)  # project, clarification, brief, user
    resource_id = Column(UUID(as_uuid=True), nullable=True, index=True)
    ip_address = Column(String(45), nullable=True)  # IPv4 or IPv6
    user_agent = Column(Text, nullable=True)
    request_id = Column(String(50), nullable=True, index=True)
    details = Column(JSON, nullable=True)  # Additional context
    success = Column(String(10), nullable=False, default="true")  # true, false, error
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False, index=True)

    # Composite indexes for common queries
    __table_args__ = (
        Index("ix_audit_user_action", "user_id", "action"),
        Index("ix_audit_resource", "resource_type", "resource_id"),
        Index("ix_audit_created", "created_at"),
    )