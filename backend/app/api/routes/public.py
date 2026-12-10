from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import datetime, timezone
import uuid

from app.db.base import get_db
from app.models.project import Project, Clarification
from app.schemas.project import ClarificationAnswer

router = APIRouter(prefix="/public", tags=["public"])


async def _get_project_by_token(share_token: str, db: AsyncSession) -> Project:
    result = await db.execute(select(Project).where(Project.share_token == share_token))
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="Invalid or expired link")
    return project


@router.get("/{share_token}")
async def get_public_project(
    share_token: str,
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Public, read-only project info + questions via magic link (no auth required)."""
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
async def answer_public_question(
    share_token: str,
    clarification_id: uuid.UUID,
    answer_data: ClarificationAnswer,
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Answer a clarification via magic link (no auth required)."""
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

    if not answer_data.answer.strip():
        raise HTTPException(status_code=400, detail="Answer cannot be empty")

    clarification.answer = answer_data.answer.strip()
    clarification.answered_by = "client"
    clarification.answered_at = datetime.now(timezone.utc)
    clarification.is_resolved = True

    await db.commit()
    await db.refresh(clarification)

    return {
        "id": str(clarification.id),
        "question": clarification.question,
        "is_resolved": clarification.is_resolved,
        "answer": clarification.answer,
    }
