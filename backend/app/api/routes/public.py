from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import datetime, timezone
import uuid

from app.core.config import settings
from app.core.rate_limit import limiter
from app.db.base import get_db
from app.models.audit import AuditAction
from app.models.project import Project, Clarification
from app.schemas.project import ClarificationAnswer
from app.services.audit_service import AuditService

router = APIRouter(prefix="/public", tags=["public"])


def _as_utc(value: datetime) -> datetime:
    """SQLite returns naive datetimes; normalise before comparing."""
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


async def _get_project_by_token(share_token: str, db: AsyncSession) -> Project:
    """Resolve a magic-link token.

    Missing, revoked and expired tokens all return the *same* 404 so an
    attacker cannot distinguish "never existed" from "revoked".
    """
    result = await db.execute(select(Project).where(Project.share_token == share_token))
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="Invalid or expired link")
    if project.share_token_expires_at and _as_utc(project.share_token_expires_at) < datetime.now(timezone.utc):
        raise HTTPException(status_code=404, detail="Invalid or expired link")
    return project


@router.get("/{share_token}")
@limiter.limit(settings.RATE_LIMIT_PUBLIC)
async def get_public_project(
    request: Request,
    share_token: str,
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Public, read-only project info + questions via magic link (no auth required).

    Deliberately narrow: only the project's display name and the client-facing
    questions/answers are returned. Source text, AI-suggested answers, brief
    content, owner details and other projects are never exposed.
    """
    project = await _get_project_by_token(share_token, db)

    result = await db.execute(
        select(Clarification)
        .where(Clarification.project_id == project.id)
        .order_by(Clarification.priority, Clarification.created_at)
    )
    clarifications = result.scalars().all()

    return {
        "project_title": project.title,
        "client_name": project.client_name,
        "project_type": project.project_type.value if project.project_type else "other",
        "questions": [
            {
                "id": str(c.id),
                "question": c.question,
                "category": c.category,
                "priority": c.priority,
                "context": c.context,
                "is_resolved": c.is_resolved,
                "answer": c.answer,
                "answered_at": c.answered_at.isoformat() if c.answered_at else None,
            }
            for c in clarifications
        ],
    }


@router.patch("/{share_token}/questions/{clarification_id}")
@limiter.limit(settings.RATE_LIMIT_PUBLIC)
async def answer_public_question(
    request: Request,
    share_token: str,
    clarification_id: uuid.UUID,
    answer_data: ClarificationAnswer,
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Answer a clarification via magic link (no auth required).

    The question must belong to the token's project, so a token from project A
    can never be used to write to a question in project B. This route can only
    write an answer - it cannot regenerate or finalize a brief.
    """
    project = await _get_project_by_token(share_token, db)

    result = await db.execute(
        select(Clarification)
        .where(Clarification.id == clarification_id)
        .where(Clarification.project_id == project.id)
    )
    clarification = result.scalar_one_or_none()
    if not clarification:
        raise HTTPException(status_code=404, detail="Question not found")
    if clarification.is_resolved:
        raise HTTPException(status_code=400, detail="Question already answered")

    answer = answer_data.answer.strip()
    if not answer:
        raise HTTPException(status_code=400, detail="Answer cannot be empty")
    if len(answer) > settings.MAX_ANSWER_LENGTH:
        raise HTTPException(
            status_code=400,
            detail=f"Answer must be {settings.MAX_ANSWER_LENGTH} characters or fewer",
        )

    clarification.answer = answer
    clarification.answered_by = "client"
    clarification.answered_at = datetime.now(timezone.utc)
    clarification.is_resolved = True

    await db.commit()
    await db.refresh(clarification)

    # Attribute the event to the project even though there is no authenticated
    # user: resource_id is the clarification, details carries the project id.
    await AuditService(db).log(
        action=AuditAction.CLARIFICATION_ANSWER,
        user=None,
        request=request,
        resource_type="clarification",
        resource_id=str(clarification.id),
        details={"project_id": str(project.id), "via": "public_link"},
    )

    return {
        "id": str(clarification.id),
        "question": clarification.question,
        "is_resolved": clarification.is_resolved,
        "answer": clarification.answer,
    }
