from sqlalchemy import Column, String, Text, DateTime, ForeignKey, Enum as SQLEnum, Integer, JSON, Boolean
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import uuid
import enum
from app.db.base import Base


class ProjectStatus(str, enum.Enum):
    DRAFT = "draft"
    ANALYZING = "analyzing"
    CLARIFYING = "clarifying"
    FINALIZED = "finalized"
    ARCHIVED = "archived"


class ProjectType(str, enum.Enum):
    SOFTWARE = "software"
    DESIGN = "design"
    MARKETING = "marketing"
    CONTENT = "content"
    CONSTRUCTION = "construction"
    CONSULTING = "consulting"
    RESEARCH = "research"
    EVENT = "event"
    OTHER = "other"


class Project(Base):
    __tablename__ = "projects"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False, index=True)
    title = Column(String(500), nullable=False)
    description = Column(Text, nullable=True)
    project_type = Column(SQLEnum(ProjectType), default=ProjectType.OTHER, nullable=False)
    status = Column(SQLEnum(ProjectStatus), default=ProjectStatus.DRAFT, nullable=False)
    client_name = Column(String(255), nullable=True)
    client_email = Column(String(255), nullable=True)
    budget_range = Column(String(100), nullable=True)
    timeline = Column(String(100), nullable=True)
    source_text = Column(Text, nullable=True)  # Original vague request
    source_file_path = Column(String(500), nullable=True)
    analysis_data = Column(JSON, nullable=True)  # Persisted BriefAnalysis JSON
    share_token = Column(String(100), nullable=True, unique=True)  # Magic link token for client access
    share_token_expires_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    # Relationships
    user = relationship("User", back_populates="projects")
    briefs = relationship("Brief", back_populates="project", cascade="all, delete-orphan")
    clarifications = relationship("Clarification", back_populates="project", cascade="all, delete-orphan")


class Brief(Base):
    __tablename__ = "briefs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False, index=True)
    version = Column(Integer, default=1, nullable=False)
    title = Column(String(500), nullable=False)
    executive_summary = Column(Text, nullable=True)
    objectives = Column(JSON, nullable=True)  # List of objectives
    scope = Column(JSON, nullable=True)  # In-scope / out-of-scope
    deliverables = Column(JSON, nullable=True)  # List of deliverables
    requirements = Column(JSON, nullable=True)  # Functional & non-functional
    timeline = Column(JSON, nullable=True)  # Phases with dates
    budget_breakdown = Column(JSON, nullable=True)
    assumptions = Column(JSON, nullable=True)
    risks = Column(JSON, nullable=True)
    success_criteria = Column(JSON, nullable=True)
    stakeholders = Column(JSON, nullable=True)
    technical_specifications = Column(JSON, nullable=True)
    design_requirements = Column(JSON, nullable=True)
    content_requirements = Column(JSON, nullable=True)
    compliance_requirements = Column(JSON, nullable=True)
    is_final = Column(Boolean, default=False)
    generated_by_ai = Column(Boolean, default=True)
    section_statuses = Column(JSON, nullable=True)  # Store Confirmed/Unclear/Missing status per section
    checklist = Column(JSON, nullable=True)  # Persisted task checklist ticks per section
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    project = relationship("Project", back_populates="briefs")


class Clarification(Base):
    __tablename__ = "clarifications"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False, index=True)
    question = Column(Text, nullable=False)
    category = Column(String(100), nullable=True)  # scope, budget, timeline, technical, etc.
    priority = Column(Integer, default=1)  # 1=high, 2=medium, 3=low
    context = Column(Text, nullable=True)
    ai_suggested_answer = Column(Text, nullable=True)
    answer = Column(Text, nullable=True)
    answered_by = Column(String(100), nullable=True)  # "client" or "ai_suggestion"
    answered_at = Column(DateTime(timezone=True), nullable=True)
    is_resolved = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    source = Column(String(20), default="ai")  # "ai" for AI-generated, "user" for user-added

    project = relationship("Project", back_populates="clarifications")


# Add back_populates to User model
from app.models.user import User
User.projects = relationship("Project", back_populates="user", cascade="all, delete-orphan")