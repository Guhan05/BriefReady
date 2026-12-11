import io
import json
import textwrap
import uuid
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional, Dict, Any, Tuple
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from fastapi import Request

from app.models.project import Project, Brief, Clarification, ProjectStatus, ProjectType
from app.models.audit import AuditAction
from app.models.user import User
from app.schemas.project import (
    ProjectCreate,
    ProjectUpdate,
    ProjectResponse,
    BriefAnalysis,
    BriefUpdate,
    ClarificationCreate,
    ClarificationResponse,
    BriefResponse,
    ProjectWithAnalysis,
)
from app.services.ai_analyzer import ai_analyzer
from app.services.file_processor import FileProcessor
from app.services.audit_service import (
    AuditService,
    audit_project_analyze,
    audit_clarification_answer,
    audit_brief_generate,
)

logger = logging.getLogger(__name__)


def _is_meaningful(value: Any) -> bool:
    if value is None:
        return False
    if isinstance(value, str):
        stripped = value.strip()
        return bool(stripped) and stripped != "<To be confirmed>"
    if isinstance(value, list):
        return any(_is_meaningful(item) for item in value)
    if isinstance(value, dict):
        if "total" in value and "items" in value:
            return bool(value.get("total")) or any(_is_meaningful(i) for i in (value.get("items") or []))
        return any(_is_meaningful(v) for v in value.values())
    return bool(value)


def _render_simple_pdf(title: str, lines: List[str]) -> bytes:
    """Generate a valid multi-page PDF using standard Helvetica fonts (no external deps)."""
    wrapped: List[str] = []
    for raw in lines:
        if not raw.strip():
            wrapped.append("")
            continue
        for sub in textwrap.wrap(raw, width=88, replace_whitespace=False):
            wrapped.append(sub)

    lines_per_page = 48
    pages = [wrapped[i : i + lines_per_page] for i in range(0, max(1, len(wrapped)), lines_per_page)]

    def pdf_escape(s: str) -> str:
        safe = s.encode("latin-1", "replace").decode("latin-1")
        return safe.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")

    objects: List[bytes] = []
    # 1: Catalog, 2: Pages, 3: Font (Helvetica), 4: Bold Font
    objects.append(b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n")
    page_obj_ids = [5 + i * 2 for i in range(len(pages))]
    kids_str = " ".join(f"{pid} 0 R" for pid in page_obj_ids)
    objects.append(f"2 0 obj\n<< /Type /Pages /Kids [{kids_str}] /Count {len(pages)} >>\nendobj\n".encode("ascii"))
    objects.append(b"3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n")
    objects.append(b"4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n")

    for page_idx, page_lines in enumerate(pages):
        page_id = 5 + page_idx * 2
        content_id = page_id + 1
        stream_cmds = ["BT", "/F2 14 Tf", "50 760 Td"]
        if page_idx == 0:
            stream_cmds.append(f"({pdf_escape(title)}) Tj")
            stream_cmds.append("0 -24 Td")
        stream_cmds.append("/F1 10 Tf")
        for line in page_lines:
            stream_cmds.append(f"({pdf_escape(line)}) Tj")
            stream_cmds.append("0 -14 Td")
        stream_cmds.append("ET")
        stream_bytes = "\n".join(stream_cmds).encode("latin-1")

        objects.append(
            f"{page_id} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            f"/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {content_id} 0 R >>\nendobj\n".encode("ascii")
        )
        objects.append(
            f"{content_id} 0 obj\n<< /Length {len(stream_bytes)} >>\nstream\n".encode("ascii")
            + stream_bytes
            + b"\nendstream\nendobj\n"
        )

    out = io.BytesIO()
    out.write(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objects:
        offsets.append(out.tell())
        out.write(obj)
    xref_pos = out.tell()
    out.write(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    out.write(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        out.write(f"{off:010d} 00000 n \n".encode("ascii"))
    out.write(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii")
    )
    return out.getvalue()


class ProjectService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.audit = AuditService(db)

    async def create_project(
        self,
        user_id: uuid.UUID,
        project_data: ProjectCreate,
        file_content: bytes = None,
        filename: str = None,
        auto_analyze: bool = False,
    ) -> Project:
        """Create a new project from a vague request."""
        source_text = (project_data.source_text or "").strip() or None
        source_file_path = None

        if file_content and filename:
            is_valid, error = FileProcessor.validate_file(filename, len(file_content))
            if not is_valid:
                raise ValueError(error)

            source_file_path = FileProcessor.save_uploaded_file(file_content, filename)
            try:
                file_text = (FileProcessor.extract_text(source_file_path) or "").strip()
                if file_text:
                    prefix = f"{source_text}\n\n" if source_text else ""
                    source_text = f"{prefix}--- From uploaded file ({filename}) ---\n{file_text}"
                else:
                    # Scanned PDFs and image-only documents yield no text. Make
                    # the limitation visible instead of silently analysing an
                    # empty request.
                    logger.warning("No extractable text found in uploaded file %s", filename)
                    warning = (
                        f"[Warning: no extractable text was found in {filename}. "
                        "If this is a scanned PDF, please paste the request text manually.]"
                    )
                    prefix = f"{source_text}\n\n" if source_text else ""
                    source_text = f"{prefix}{warning}"
            except Exception as e:
                logger.warning(f"Could not extract text from file: {e}")

        project = Project(
            user_id=user_id,
            title=project_data.title,
            description=project_data.description,
            project_type=project_data.project_type,
            client_name=project_data.client_name,
            client_email=project_data.client_email,
            budget_range=project_data.budget_range,
            timeline=project_data.timeline,
            source_text=source_text,
            source_file_path=source_file_path,
            status=ProjectStatus.DRAFT,
        )

        self.db.add(project)
        await self.db.commit()
        await self.db.refresh(project)

        if auto_analyze and source_text:
            await self.analyze_project(project.id)
            await self.db.refresh(project)

        return project

    async def analyze_project(self, project_id: uuid.UUID, request: Request = None) -> BriefAnalysis:
        """Analyze project request, persist analysis, create brief version, and queue clarifications."""
        project = await self.get_project(project_id)
        if not project:
            raise ValueError("Project not found")

        project.status = ProjectStatus.ANALYZING
        await self.db.commit()

        analysis = await ai_analyzer.analyze_request(
            project.source_text or project.description or "",
            project.project_type,
        )

        # Persist full BriefAnalysis JSON on the project so GET /projects/{id} returns it
        project.analysis_data = analysis.model_dump(mode="json")
        if project.project_type == ProjectType.OTHER and analysis.project_type != ProjectType.OTHER:
            project.project_type = analysis.project_type

        # Create versioned brief from analysis
        await self._create_brief_from_analysis(project, analysis)

        # Preserve user-added clarifications by checking source
        # Only replace AI-generated clarifications, not user-added ones
        resolved_questions = {c.question.strip().lower() for c in project.clarifications if c.is_resolved}
        
        for existing in list(project.clarifications):
            if not existing.is_resolved:
                # Only delete AI-generated clarifications, preserve user-added ones
                if existing.source == "ai":
                    await self.db.delete(existing)

        for q in analysis.suggested_questions:
            q_text = (q.get("question") or "").strip()
            if not q_text or q_text.lower() in resolved_questions:
                continue
            clarification = Clarification(
                project_id=project.id,
                question=q_text,
                category=q.get("category") or "scope",
                priority=q.get("priority") or 2,
                context=q.get("context"),
                ai_suggested_answer=q.get("ai_suggested_answer"),
                source="ai",  # Mark as AI-generated
            )
            self.db.add(clarification)

        project.status = ProjectStatus.CLARIFYING
        project.updated_at = datetime.now(timezone.utc)
        await self.db.commit()

        if request:
            result = await self.db.execute(select(User).where(User.id == project.user_id))
            user = result.scalar_one_or_none()
            if user:
                await audit_project_analyze(self.db, user, request, str(project.id))

        return analysis

    async def _create_brief_from_analysis(self, project: Project, analysis: BriefAnalysis) -> Brief:
        """Create a versioned, schema-normalized brief from AI analysis."""
        raw_sections: Dict[str, Any] = {}
        for section in analysis.detected_sections:
            key = section.title.lower().strip().replace(" ", "_")
            raw_sections[key] = section.content

        raw_sections.setdefault("assumptions", analysis.assumptions)
        raw_sections.setdefault("risks", analysis.risks)
        normalized = ai_analyzer.normalize_brief_fields(raw_sections)

        next_version = max((b.version for b in project.briefs), default=0) + 1

        brief = Brief(
            project_id=project.id,
            version=next_version,
            title=f"{project.title} - Brief v{next_version}",
            executive_summary=normalized.get("executive_summary"),
            objectives=normalized.get("objectives"),
            scope=normalized.get("scope"),
            deliverables=normalized.get("deliverables"),
            requirements=normalized.get("requirements"),
            timeline=normalized.get("timeline"),
            budget_breakdown=normalized.get("budget_breakdown"),
            assumptions=normalized.get("assumptions"),
            risks=normalized.get("risks"),
            success_criteria=normalized.get("success_criteria"),
            stakeholders=normalized.get("stakeholders"),
            technical_specifications=normalized.get("technical_specifications"),
            design_requirements=normalized.get("design_requirements"),
            content_requirements=normalized.get("content_requirements"),
            compliance_requirements=normalized.get("compliance_requirements"),
            generated_by_ai=(analysis.analysis_source == "openai"),
            section_statuses={
                section.title.lower().strip().replace(" ", "_"): section.status
                for section in analysis.detected_sections
            },
        )

        self.db.add(brief)
        await self.db.flush()
        return brief

    async def get_project(self, project_id: uuid.UUID) -> Optional[Project]:
        result = await self.db.execute(
            select(Project)
            .options(selectinload(Project.briefs), selectinload(Project.clarifications))
            .where(Project.id == project_id)
            .execution_options(populate_existing=True)
        )
        return result.scalar_one_or_none()

    async def get_user_projects(
        self,
        user_id: uuid.UUID,
        page: int = 1,
        page_size: int = 20,
        status: Optional[ProjectStatus] = None,
    ) -> tuple[List[Project], int]:
        query = select(Project).where(Project.user_id == user_id)

        if status:
            query = query.where(Project.status == status)

        count_query = select(func.count()).select_from(query.subquery())
        total = await self.db.scalar(count_query)

        query = query.order_by(Project.created_at.desc())
        query = query.offset((page - 1) * page_size).limit(page_size)

        result = await self.db.execute(query)
        projects = result.scalars().all()

        return list(projects), total or 0

    async def get_project_stats(self, user_id: uuid.UUID) -> Dict[str, int]:
        """Aggregate counts for the whole account, not just the current page."""
        rows = await self.db.execute(
            select(Project.status, func.count())
            .where(Project.user_id == user_id)
            .group_by(Project.status)
        )
        counts: Dict[str, int] = {}
        for status_value, count in rows.all():
            key = getattr(status_value, "value", status_value)
            counts[str(key)] = int(count)

        open_questions = await self.db.scalar(
            select(func.count())
            .select_from(Clarification)
            .join(Project, Clarification.project_id == Project.id)
            .where(Project.user_id == user_id)
            .where(Clarification.is_resolved == False)  # noqa: E712 - SQL boolean
        )

        return {
            "total": sum(counts.values()),
            "active": counts.get("analyzing", 0) + counts.get("clarifying", 0),
            "completed": counts.get("finalized", 0),
            "drafts": counts.get("draft", 0),
            "archived": counts.get("archived", 0),
            "open_questions": int(open_questions or 0),
        }

    async def update_project(self, project_id: uuid.UUID, project_data: ProjectUpdate) -> Optional[Project]:
        project = await self.get_project(project_id)
        if not project:
            return None

        update_data = project_data.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(project, field, value)
        project.updated_at = datetime.now(timezone.utc)

        await self.db.commit()
        await self.db.refresh(project)
        return project

    async def delete_project(self, project_id: uuid.UUID) -> bool:
        project = await self.get_project(project_id)
        if not project:
            return False

        # Remove the uploaded source file too. Only touch files inside the
        # uploads directory so a corrupted path can never delete arbitrary files.
        if project.source_file_path:
            try:
                path = Path(project.source_file_path).resolve()
                uploads_root = Path("uploads").resolve()
                if uploads_root in path.parents and path.is_file():
                    path.unlink()
            except OSError as exc:
                logger.warning("Could not delete uploaded file %s: %s", project.source_file_path, exc)

        await self.db.delete(project)
        await self.db.commit()
        return True

    async def add_clarification(self, project_id: uuid.UUID, clarification_data: ClarificationCreate) -> Clarification:
        project = await self.get_project(project_id)
        if not project:
            raise ValueError("Project not found")

        clarification = Clarification(
            project_id=project_id,
            question=clarification_data.question,
            category=clarification_data.category,
            priority=clarification_data.priority,
            context=clarification_data.context,
            source="user",  # User-added questions must survive re-analysis
        )

        self.db.add(clarification)
        await self.db.commit()
        await self.db.refresh(clarification)
        return clarification

    async def answer_clarification(
        self,
        project_id: uuid.UUID,
        clarification_id: uuid.UUID,
        answer: str,
        answered_by: str = "client",
        request: Request = None,
    ) -> Optional[Clarification]:
        # Validate answered_by is one of the allowed values
        valid_answered_by = ["client", "ai_suggestion", "user"]
        if answered_by not in valid_answered_by:
            raise ValueError(f"answered_by must be one of {valid_answered_by}, got: {answered_by}")
        
        result = await self.db.execute(
            select(Clarification)
            .where(Clarification.id == clarification_id)
            .where(Clarification.project_id == project_id)
        )
        clarification = result.scalar_one_or_none()

        if not clarification:
            return None

        clarification.answer = answer
        clarification.answered_by = answered_by
        clarification.answered_at = datetime.now(timezone.utc)
        clarification.is_resolved = True

        await self.db.commit()
        await self.db.refresh(clarification)

        if request:
            project = await self.get_project(clarification.project_id)
            if project:
                user_res = await self.db.execute(select(User).where(User.id == project.user_id))
                user = user_res.scalar_one_or_none()
                if user:
                    await audit_clarification_answer(
                        self.db, user, request, str(project.id), str(clarification_id)
                    )

        await self._check_and_update_project_status(clarification.project_id)

        return clarification

    async def _check_and_update_project_status(self, project_id: uuid.UUID):
        """Update project status based on clarification progress."""
        project = await self.get_project(project_id)
        if not project:
            return

        unresolved = [c for c in project.clarifications if not c.is_resolved]

        # Don't auto-finalize - let user decide when to finalize
        # Just update status to show "Ready to finalize" if all questions resolved
        if not unresolved and project.clarifications and project.status == ProjectStatus.CLARIFYING:
            # Status remains CLARIFYING until user explicitly finalizes
            # Frontend will show "Ready to finalize" banner
            pass

    async def regenerate_brief(self, project_id: uuid.UUID, request: Request = None) -> Brief:
        """Regenerate brief with all clarification answers."""
        project = await self.get_project(project_id)
        if not project:
            raise ValueError("Project not found")

        sorted_briefs = sorted(project.briefs, key=lambda b: b.version)
        current_brief = sorted_briefs[-1] if sorted_briefs else None
        current_brief_dict = {}
        if current_brief:
            current_brief_dict = {
                "title": current_brief.title,
                "executive_summary": current_brief.executive_summary,
                "objectives": current_brief.objectives,
                "scope": current_brief.scope,
                "deliverables": current_brief.deliverables,
                "requirements": current_brief.requirements,
                "timeline": current_brief.timeline,
                "budget_breakdown": current_brief.budget_breakdown,
                "assumptions": current_brief.assumptions,
                "risks": current_brief.risks,
                "success_criteria": current_brief.success_criteria,
                "stakeholders": current_brief.stakeholders,
                "technical_specifications": current_brief.technical_specifications,
                "design_requirements": current_brief.design_requirements,
                "content_requirements": current_brief.content_requirements,
                "compliance_requirements": current_brief.compliance_requirements,
            }

        clarifications = [
            {
                "question": c.question,
                "answer": c.answer,
                "category": c.category,
            }
            for c in project.clarifications
            if c.is_resolved
        ]

        refined_brief = await ai_analyzer.refine_brief_with_answers(
            project.source_text or project.description or "",
            current_brief_dict,
            clarifications,
        )
        normalized = ai_analyzer.normalize_brief_fields(refined_brief)

        new_version = (current_brief.version + 1) if current_brief else 1

        brief = Brief(
            project_id=project_id,
            version=new_version,
            title=f"{project.title} - Brief v{new_version}",
            executive_summary=normalized.get("executive_summary"),
            objectives=normalized.get("objectives"),
            scope=normalized.get("scope"),
            deliverables=normalized.get("deliverables"),
            requirements=normalized.get("requirements"),
            timeline=normalized.get("timeline"),
            budget_breakdown=normalized.get("budget_breakdown"),
            assumptions=normalized.get("assumptions"),
            risks=normalized.get("risks"),
            success_criteria=normalized.get("success_criteria"),
            stakeholders=normalized.get("stakeholders"),
            technical_specifications=normalized.get("technical_specifications"),
            design_requirements=normalized.get("design_requirements"),
            content_requirements=normalized.get("content_requirements"),
            compliance_requirements=normalized.get("compliance_requirements"),
            generated_by_ai=True,
            # Carry forward user-visible state so regenerating does not reset
            # section badges or checklist progress.
            section_statuses=current_brief.section_statuses if current_brief else None,
            checklist=current_brief.checklist if current_brief else None,
        )

        self.db.add(brief)
        project.updated_at = datetime.now(timezone.utc)
        await self.db.commit()
        await self.db.refresh(brief)

        if request:
            user_res = await self.db.execute(select(User).where(User.id == project.user_id))
            user = user_res.scalar_one_or_none()
            if user:
                await audit_brief_generate(self.db, user, request, str(project.id), new_version)

        return brief

    async def update_brief(
        self, project_id: uuid.UUID, brief_data: BriefUpdate, request: Request = None
    ) -> Optional[Brief]:
        """Persist user edits to the latest brief version."""
        project = await self.get_project(project_id)
        if not project or not project.briefs:
            return None

        latest_brief = sorted(project.briefs, key=lambda b: b.version)[-1]
        payload = brief_data.model_dump(exclude_unset=True)

        # Normalize structured JSON fields while allowing direct title/is_final updates
        normalized = ai_analyzer.normalize_brief_fields(payload)
        for key, value in payload.items():
            if key in normalized:
                setattr(latest_brief, key, normalized[key])
            else:
                setattr(latest_brief, key, value)

        latest_brief.updated_at = datetime.now(timezone.utc)
        latest_brief.generated_by_ai = False
        project.updated_at = datetime.now(timezone.utc)
        if payload.get("is_final"):
            project.status = ProjectStatus.FINALIZED
            project.completed_at = datetime.now(timezone.utc)

        await self.db.commit()
        await self.db.refresh(latest_brief)

        if request:
            user_res = await self.db.execute(select(User).where(User.id == project.user_id))
            user = user_res.scalar_one_or_none()
            if user:
                await self.audit.log(
                    action=AuditAction.BRIEF_UPDATE,
                    user=user,
                    request=request,
                    resource_type="brief",
                    resource_id=str(latest_brief.id),
                    details={"project_id": str(project_id), "version": latest_brief.version},
                )
                await self.db.commit()

        return latest_brief

    async def update_checklist(
        self, project_id: uuid.UUID, checklist: Dict[str, List[str]]
    ) -> Optional[Brief]:
        """Persist checklist ticks on the latest brief version."""
        project = await self.get_project(project_id)
        if not project or not project.briefs:
            return None

        latest_brief = sorted(project.briefs, key=lambda b: b.version)[-1]
        latest_brief.checklist = checklist
        latest_brief.updated_at = datetime.now(timezone.utc)
        project.updated_at = datetime.now(timezone.utc)

        await self.db.commit()
        await self.db.refresh(latest_brief)
        return latest_brief

    async def export_brief(
        self, project_id: uuid.UUID, export_format: str, include_unresolved: bool = False
    ) -> Tuple[bytes, str, str]:
        """Export the latest brief (and clarifications if requested) in pdf, docx, markdown, or json."""
        project = await self.get_project(project_id)
        if not project:
            raise ValueError("Project not found")

        sorted_briefs = sorted(project.briefs, key=lambda b: b.version)
        brief = sorted_briefs[-1] if sorted_briefs else None
        slug = "".join(c if c.isalnum() or c in "-_" else "_" for c in project.title).strip("_") or "brief"

        if export_format == "json":
            payload = {
                "project": ProjectResponse.model_validate(project).model_dump(mode="json"),
                "brief": BriefResponse.model_validate(brief).model_dump(mode="json") if brief else None,
                "clarifications": [
                    ClarificationResponse.model_validate(c).model_dump(mode="json")
                    for c in project.clarifications
                    if include_unresolved or c.is_resolved
                ],
            }
            return json.dumps(payload, indent=2).encode("utf-8"), "application/json", f"{slug}.json"

        lines = self._build_brief_lines(project, brief, include_unresolved)

        if export_format == "markdown":
            md_text = "\n".join(lines) + "\n"
            return md_text.encode("utf-8"), "text/markdown; charset=utf-8", f"{slug}.md"

        if export_format == "docx":
            from docx import Document

            doc = Document()
            doc.add_heading(brief.title if brief else project.title, level=0)
            for line in lines[1:]:
                if line.startswith("## "):
                    doc.add_heading(line[3:], level=1)
                elif line.startswith("### "):
                    doc.add_heading(line[4:], level=2)
                elif line.startswith("- "):
                    doc.add_paragraph(line[2:], style="List Bullet")
                elif line.strip():
                    doc.add_paragraph(line)
            buf = io.BytesIO()
            doc.save(buf)
            return (
                buf.getvalue(),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                f"{slug}.docx",
            )

        if export_format == "pdf":
            pdf_bytes = _render_simple_pdf(brief.title if brief else project.title, [l.lstrip("# ").strip() for l in lines])
            return pdf_bytes, "application/pdf", f"{slug}.pdf"

        raise ValueError(f"Unsupported export format: {export_format}")

    @staticmethod
    def _build_brief_lines(project: Project, brief: Optional[Brief], include_unresolved: bool) -> List[str]:
        status_map = {
            str(k).lower().strip().replace(" ", "_"): str(v).lower()
            for k, v in ((brief.section_statuses if brief else None) or {}).items()
        }

        def tag_for(key: str) -> str:
            status = status_map.get(key)
            if status and status != "confirmed":
                return f" [{status.title()}]"
            return ""

        def heading(title: str, key: str) -> str:
            return f"## {title}{tag_for(key)}"

        lines: List[str] = [
            f"# {brief.title if brief else project.title}",
            f"Project Type: {project.project_type.value} | Status: {project.status.value}",
        ]
        if project.client_name:
            lines.append(f"Client: {project.client_name}")
        lines.append("")

        if not brief:
            lines.append("No brief generated yet. Original request:")
            lines.append(project.source_text or "<To be confirmed>")
            return lines

        lines.extend([heading("Executive Summary", "executive_summary"), brief.executive_summary or "<To be confirmed>", ""])

        def add_list(title: str, items: Optional[List[str]], key: str):
            lines.append(heading(title, key))
            if items:
                for item in items:
                    lines.append(f"- {item}")
            else:
                lines.append("- <To be confirmed>")
            lines.append("")

        add_list("Objectives", brief.objectives, "objectives")

        lines.append(heading("Scope", "scope"))
        scope = brief.scope or {}
        lines.append("### In Scope")
        for s in scope.get("in_scope") or ["<To be confirmed>"]:
            lines.append(f"- {s}")
        lines.append("### Out of Scope")
        for s in scope.get("out_of_scope") or ["<To be confirmed>"]:
            lines.append(f"- {s}")
        lines.append("")

        lines.append(heading("Deliverables", "deliverables"))
        if brief.deliverables:
            for d in brief.deliverables:
                lines.append(f"- {d.get('name', 'Deliverable')}: {d.get('description', '')} (Due: {d.get('due_date') or '<To be confirmed>'})")
        else:
            lines.append("- <To be confirmed>")
        lines.append("")

        lines.append(heading("Requirements", "requirements"))
        reqs = brief.requirements or {}
        lines.append("### Functional")
        for r in reqs.get("functional") or ["<To be confirmed>"]:
            lines.append(f"- {r}")
        lines.append("### Non-Functional")
        for r in reqs.get("non_functional") or ["<To be confirmed>"]:
            lines.append(f"- {r}")
        lines.append("")

        lines.append(heading("Timeline", "timeline"))
        if brief.timeline:
            for t in brief.timeline:
                lines.append(f"- {t.get('name', 'Phase')}: {t.get('description', '')} ({t.get('start_date') or 'TBD'} - {t.get('end_date') or 'TBD'})")
        else:
            lines.append("- <To be confirmed>")
        lines.append("")

        lines.append(heading("Budget Breakdown", "budget_breakdown"))
        budget = brief.budget_breakdown or {}
        lines.append(f"Total: {budget.get('currency', 'USD')} {budget.get('total', 0)}")
        for item in budget.get("items") or []:
            lines.append(f"- {item.get('category', 'Item')}: {item.get('description', '')} ({item.get('amount', 0)})")
        lines.append("")

        lines.append(heading("Stakeholders", "stakeholders"))
        if brief.stakeholders:
            for st in brief.stakeholders:
                lines.append(f"- {st.get('name', '<To be confirmed>')} ({st.get('role', 'Role')}): {st.get('responsibility', '')}")
        else:
            lines.append("- <To be confirmed>")
        lines.append("")

        add_list("Assumptions", brief.assumptions, "assumptions")
        add_list("Risks", brief.risks, "risks")
        add_list("Success Criteria", brief.success_criteria, "success_criteria")

        clarifications = [
            c for c in project.clarifications if include_unresolved or c.is_resolved
        ]
        if clarifications:
            lines.append("## Clarification Q&A")
            for c in clarifications:
                status_tag = "Resolved" if c.is_resolved else "Pending"
                lines.append(f"- [{status_tag} | {c.category}] Q: {c.question}")
                attribution = ""
                if c.answered_by == "ai_suggestion":
                    attribution = " [AI suggested - confirmed by client]"
                elif c.answered_by:
                    attribution = f" [answered by {c.answered_by}]"
                lines.append(f"  A: {c.answer or '<To be confirmed>'}{attribution}")
            lines.append("")

        # Keep an explicit status summary as well as inline tags, so a reader of
        # the exported PDF/DOCX can see at a glance what is still open.
        if status_map:
            lines.append("## Section Statuses")
            for section, status in status_map.items():
                label = section.replace("_", " ").title()
                lines.append(f"- {label}: [{status.title()}]")
            lines.append("")

        return lines

    async def get_project_with_analysis(self, project_id: uuid.UUID) -> Optional[ProjectWithAnalysis]:
        project = await self.get_project(project_id)
        if not project:
            return None

        sorted_briefs = sorted(project.briefs, key=lambda b: b.version)
        brief = sorted_briefs[-1] if sorted_briefs else None

        sorted_clarifications = sorted(
            project.clarifications,
            key=lambda c: (c.priority or 2, c.created_at or datetime.min.replace(tzinfo=timezone.utc)),
        )

        # Reconstruct persisted BriefAnalysis
        analysis: Optional[BriefAnalysis] = None
        if project.analysis_data:
            try:
                analysis = BriefAnalysis(**project.analysis_data)
            except Exception as e:
                logger.warning(f"Could not deserialize stored analysis_data for {project_id}: {e}")

        total_clarifications = len(sorted_clarifications)
        resolved_clarifications = len([c for c in sorted_clarifications if c.is_resolved])

        sections = [
            "executive_summary",
            "objectives",
            "scope",
            "deliverables",
            "requirements",
            "timeline",
            "budget_breakdown",
            "assumptions",
            "risks",
            "success_criteria",
            "stakeholders",
        ]
        filled_sections = 0
        if brief:
            for section in sections:
                value = getattr(brief, section)
                if _is_meaningful(value):
                    filled_sections += 1

        progress = {
            "clarifications_resolved": resolved_clarifications,
            "clarifications_total": total_clarifications,
            "clarifications_percentage": (
                (resolved_clarifications / total_clarifications * 100) if total_clarifications > 0 else 100
            ),
            "sections_filled": filled_sections,
            "sections_total": len(sections),
            "sections_percentage": (filled_sections / len(sections) * 100),
            "overall_percentage": (
                (resolved_clarifications / total_clarifications * 0.5 + filled_sections / len(sections) * 0.5) * 100
            )
            if total_clarifications > 0
            else (filled_sections / len(sections) * 100),
        }

        return ProjectWithAnalysis(
            project=ProjectResponse.model_validate(project),
            analysis=analysis,
            brief=BriefResponse.model_validate(brief) if brief else None,
            clarifications=[ClarificationResponse.model_validate(c) for c in sorted_clarifications],
            progress=progress,
        )
