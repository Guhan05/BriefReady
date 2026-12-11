from pydantic import BaseModel, Field, field_validator
from typing import Optional, List, Dict, Any
from datetime import datetime
import uuid
from app.core.config import settings
from app.models.project import ProjectStatus, ProjectType


def validate_checklist_shape(value: Optional[Dict[str, List[str]]]) -> Optional[Dict[str, List[str]]]:
    """Bound the persisted checklist so it cannot be used as an unbounded JSON store."""
    if value is None:
        return value
    if len(value) > 100:
        raise ValueError("Checklist may contain at most 100 sections")
    for key, items in value.items():
        if len(key) > 100:
            raise ValueError("Checklist section names must be 100 characters or fewer")
        if not isinstance(items, list) or len(items) > 500:
            raise ValueError("Checklist sections may contain at most 500 items")
        if any(len(str(item)) > 200 for item in items):
            raise ValueError("Checklist items must be 200 characters or fewer")
    return value


class ProjectBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=500)
    description: Optional[str] = None
    project_type: ProjectType = ProjectType.OTHER
    client_name: Optional[str] = None
    client_email: Optional[str] = None
    budget_range: Optional[str] = None
    timeline: Optional[str] = None


class ProjectCreate(ProjectBase):
    source_text: Optional[str] = None


class ProjectUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=500)
    description: Optional[str] = None
    project_type: Optional[ProjectType] = None
    status: Optional[ProjectStatus] = None
    client_name: Optional[str] = None
    client_email: Optional[str] = None
    budget_range: Optional[str] = None
    timeline: Optional[str] = None


class ProjectResponse(ProjectBase):
    id: uuid.UUID
    user_id: uuid.UUID
    status: ProjectStatus
    source_text: Optional[str] = None
    source_file_path: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    completed_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class ProjectListResponse(BaseModel):
    projects: List[ProjectResponse]
    total: int
    page: int
    page_size: int


class ProjectStats(BaseModel):
    """Server-side dashboard aggregates for the current user (not the page)."""

    total: int = 0
    active: int = 0
    completed: int = 0
    drafts: int = 0
    archived: int = 0
    open_questions: int = 0


class BriefSection(BaseModel):
    """A section of the brief with confidence scoring and source traceability"""
    title: str
    content: Any
    confidence: float = Field(..., ge=0.0, le=1.0)
    status: str = "confirmed"  # confirmed, unclear, missing
    source: str = "ai_generated"  # ai_generated, user_edited, client_confirmed, rule_based
    source_quote: Optional[str] = None
    missing_fields: List[str] = Field(default_factory=list)


class BriefAnalysis(BaseModel):
    """Analysis result of a vague project request"""
    project_type: ProjectType
    confidence: float
    detected_sections: List[BriefSection]
    missing_information: List[Dict[str, Any]]  # category, field, importance, suggested_questions
    suggested_questions: List[Dict[str, Any]]  # question, category, priority, context
    ambiguities: List[Dict[str, Any]] = Field(default_factory=list)  # term, ambiguity_type, source_quote, explanation, suggested_question
    vague_terms: List[str] = Field(default_factory=list)
    assumptions: List[str] = Field(default_factory=list)
    risks: List[str] = Field(default_factory=list)
    estimated_complexity: str = "medium"  # low, medium, high
    estimated_timeline: Optional[str] = None
    estimated_budget_range: Optional[str] = None
    analysis_source: str = "openai"  # openai, rule_based_fallback
    analysis_warning: Optional[str] = None


class ClarificationQuestion(BaseModel):
    id: Optional[uuid.UUID] = None
    question: str
    category: str
    priority: int = Field(..., ge=1, le=3)
    context: Optional[str] = None
    ai_suggested_answer: Optional[str] = None


class ClarificationCreate(BaseModel):
    question: str
    category: str
    priority: int = Field(..., ge=1, le=3)
    context: Optional[str] = None


class ClarificationResponse(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    question: str
    category: str
    priority: int
    context: Optional[str] = None
    ai_suggested_answer: Optional[str] = None
    answer: Optional[str] = None
    answered_by: Optional[str] = None
    answered_at: Optional[datetime] = None
    is_resolved: bool
    created_at: datetime
    source: str = "ai"

    class Config:
        from_attributes = True


class ClarificationAnswer(BaseModel):
    answer: str = Field(..., min_length=1, max_length=settings.MAX_ANSWER_LENGTH)
    answered_by: str = "client"


class ChecklistUpdate(BaseModel):
    checklist: Dict[str, List[str]] = Field(default_factory=dict)

    @field_validator("checklist")
    @classmethod
    def _validate_checklist(cls, value: Dict[str, List[str]]) -> Dict[str, List[str]]:
        return validate_checklist_shape(value) or {}


class BriefUpdate(BaseModel):
    title: Optional[str] = None
    executive_summary: Optional[str] = None
    objectives: Optional[List[str]] = None
    scope: Optional[Dict[str, List[str]]] = None
    deliverables: Optional[List[Dict[str, Any]]] = None
    requirements: Optional[Dict[str, List[str]]] = None
    timeline: Optional[List[Dict[str, Any]]] = None
    budget_breakdown: Optional[Dict[str, Any]] = None
    assumptions: Optional[List[str]] = None
    risks: Optional[List[str]] = None
    success_criteria: Optional[List[str]] = None
    stakeholders: Optional[List[Dict[str, Any]]] = None
    technical_specifications: Optional[Any] = None
    design_requirements: Optional[Any] = None
    content_requirements: Optional[Any] = None
    compliance_requirements: Optional[Any] = None
    is_final: Optional[bool] = None
    checklist: Optional[Dict[str, List[str]]] = None

    @field_validator("checklist")
    @classmethod
    def _validate_checklist(
        cls, value: Optional[Dict[str, List[str]]]
    ) -> Optional[Dict[str, List[str]]]:
        return validate_checklist_shape(value)


class BriefResponse(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    version: int
    title: str
    executive_summary: Optional[str] = None
    objectives: Optional[List[str]] = None
    scope: Optional[Dict[str, List[str]]] = None  # in_scope, out_of_scope
    deliverables: Optional[List[Dict[str, Any]]] = None
    requirements: Optional[Dict[str, List[str]]] = None  # functional, non_functional
    timeline: Optional[List[Dict[str, Any]]] = None
    budget_breakdown: Optional[Dict[str, Any]] = None
    assumptions: Optional[List[str]] = None
    risks: Optional[List[str]] = None
    success_criteria: Optional[List[str]] = None
    stakeholders: Optional[List[Dict[str, Any]]] = None
    technical_specifications: Optional[Any] = None
    design_requirements: Optional[Any] = None
    content_requirements: Optional[Any] = None
    compliance_requirements: Optional[Any] = None
    is_final: bool
    generated_by_ai: bool
    section_statuses: Optional[Dict[str, str]] = None
    checklist: Optional[Dict[str, List[str]]] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class BriefExportRequest(BaseModel):
    format: str = Field(..., pattern="^(pdf|docx|markdown|json)$")
    include_unresolved: bool = False
    template: Optional[str] = None


class ProjectWithAnalysis(BaseModel):
    project: ProjectResponse
    analysis: Optional[BriefAnalysis] = None
    brief: Optional[BriefResponse] = None
    clarifications: List[ClarificationResponse] = []
    progress: Dict[str, Any]  # completion percentage, sections done, etc.
