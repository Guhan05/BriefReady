import uuid
import logging
from typing import List, Optional, Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, update
from sqlalchemy.orm import selectinload
from fastapi import Request

from app.models.project import Project, Brief, Clarification, ProjectStatus
from app.models.user import User
from app.schemas.project import (
    ProjectCreate, ProjectUpdate, ProjectResponse,
    BriefAnalysis, ClarificationCreate, ClarificationResponse,
    BriefResponse, ProjectWithAnalysis
)
from app.services.ai_analyzer import ai_analyzer
from app.services.file_processor import FileProcessor
from app.services.audit_service import (
    AuditService, audit_project_create, audit_project_analyze,
    audit_clarification_answer, audit_brief_generate
)

logger = logging.getLogger(__name__)


class ProjectService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.audit = AuditService(db)

    async def create_project(self, user_id: uuid.UUID, project_data: ProjectCreate, file_content: bytes = None, filename: str = None) -> Project:
        """Create a new project from a vague request"""
        source_text = project_data.source_text
        source_file_path = None
        
        # Process uploaded file if provided
        if file_content and filename:
            is_valid, error = FileProcessor.validate_file(filename, len(file_content))
            if not is_valid:
                raise ValueError(error)
            
            source_file_path = FileProcessor.save_uploaded_file(file_content, filename)
            try:
                file_text = FileProcessor.extract_text(source_file_path)
                if file_text.strip():
                    source_text = (source_text or "") + "\n\n--- From uploaded file ---\n" + file_text
            except Exception as e:
                logger.warning(f"Could not extract text from file: {e}")

        # Create project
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
        
        # Audit log
        # Note: request is not available here, would need to pass it from the route
        # audit_project_create will be called from the route handler
        
        # Analyze the request
        await self.analyze_project(project.id)
        
        return project

    async def analyze_project(self, project_id: uuid.UUID, request: Request = None) -> BriefAnalysis:
        """Analyze project request and generate initial brief structure"""
        project = await self.get_project(project_id)
        if not project:
            raise ValueError("Project not found")
        
        # Update status
        project.status = ProjectStatus.ANALYZING
        await self.db.commit()
        
        # Run AI analysis
        analysis = await ai_analyzer.analyze_request(
            project.source_text or "",
            project.project_type
        )
        
        # Create initial brief from analysis
        brief = await self._create_brief_from_analysis(project.id, analysis)
        
        # Create clarification questions
        for q in analysis.suggested_questions:
            clarification = Clarification(
                project_id=project.id,
                question=q.question,
                category=q.category,
                priority=q.priority,
                context=q.context,
            )
            self.db.add(clarification)
        
        # Update project status
        project.status = ProjectStatus.CLARIFYING
        await self.db.commit()
        
        # Audit log
        if request:
            # Get user from project
            from app.models.user import User
            result = await self.db.execute(select(User).where(User.id == project.user_id))
            user = result.scalar_one_or_none()
            if user:
                await audit_project_analyze(self.db, user, request, str(project.id))
        
        return analysis

    async def _create_brief_from_analysis(self, project_id: uuid.UUID, analysis: BriefAnalysis) -> Brief:
        """Create a brief from AI analysis"""
        brief_data = {}
        for section in analysis.detected_sections:
            brief_data[section.title.lower().replace(" ", "_")] = section.content
        
        brief = Brief(
            project_id=project_id,
            version=1,
            title=f"Brief v1 - {analysis.project_type.value.title()} Project",
            executive_summary=brief_data.get("executive_summary"),
            objectives=brief_data.get("objectives"),
            scope=brief_data.get("scope"),
            deliverables=brief_data.get("deliverables"),
            requirements=brief_data.get("requirements"),
            timeline=brief_data.get("timeline"),
            budget_breakdown=brief_data.get("budget_breakdown"),
            assumptions=analysis.assumptions,
            risks=analysis.risks,
            success_criteria=brief_data.get("success_criteria"),
            stakeholders=brief_data.get("stakeholders"),
            technical_specifications=brief_data.get("technical_specifications"),
            design_requirements=brief_data.get("design_requirements"),
            content_requirements=brief_data.get("content_requirements"),
            compliance_requirements=brief_data.get("compliance_requirements"),
            generated_by_ai=True,
        )
        
        self.db.add(brief)
        await self.db.flush()
        return brief

    async def get_project(self, project_id: uuid.UUID) -> Optional[Project]:
        result = await self.db.execute(
            select(Project)
            .options(selectinload(Project.briefs), selectinload(Project.clarifications))
            .where(Project.id == project_id)
        )
        return result.scalar_one_or_none()

    async def get_user_projects(
        self, 
        user_id: uuid.UUID, 
        page: int = 1, 
        page_size: int = 20,
        status: Optional[ProjectStatus] = None
    ) -> tuple[List[Project], int]:
        query = select(Project).where(Project.user_id == user_id)
        
        if status:
            query = query.where(Project.status == status)
        
        # Count total
        count_query = select(func.count()).select_from(query.subquery())
        total = await self.db.scalar(count_query)
        
        # Paginate
        query = query.order_by(Project.created_at.desc())
        query = query.offset((page - 1) * page_size).limit(page_size)
        
        result = await self.db.execute(query)
        projects = result.scalars().all()
        
        return list(projects), total

    async def update_project(self, project_id: uuid.UUID, project_data: ProjectUpdate) -> Optional[Project]:
        project = await self.get_project(project_id)
        if not project:
            return None
        
        update_data = project_data.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(project, field, value)
        
        await self.db.commit()
        await self.db.refresh(project)
        return project

    async def delete_project(self, project_id: uuid.UUID) -> bool:
        project = await self.get_project(project_id)
        if not project:
            return False
        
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
        )
        
        self.db.add(clarification)
        await self.db.commit()
        await self.db.refresh(clarification)
        return clarification

    async def answer_clarification(
        self, 
        clarification_id: uuid.UUID, 
        answer: str, 
        answered_by: str = "client",
        request: Request = None
    ) -> Optional[Clarification]:
        result = await self.db.execute(
            select(Clarification).where(Clarification.id == clarification_id)
        )
        clarification = result.scalar_one_or_none()
        
        if not clarification:
            return None
        
        clarification.answer = answer
        clarification.answered_by = answered_by
        clarification.answered_at = func.now()
        clarification.is_resolved = True
        
        await self.db.commit()
        await self.db.refresh(clarification)
        
        # Audit log
        if request:
            project = await self.get_project(clarification.project_id)
            if project:
                from app.models.user import User
                result = await self.db.execute(select(User).where(User.id == project.user_id))
                user = result.scalar_one_or_none()
                if user:
                    await audit_clarification_answer(self.db, user, request, str(project.id), str(clarification_id))
        
        # Check if all clarifications are resolved
        await self._check_and_update_project_status(clarification.project_id)
        
        return clarification

    async def _check_and_update_project_status(self, project_id: uuid.UUID):
        """Update project status based on clarification progress"""
        project = await self.get_project(project_id)
        if not project:
            return
        
        unresolved = [c for c in project.clarifications if not c.is_resolved]
        
        if not unresolved and project.status == ProjectStatus.CLARIFYING:
            project.status = ProjectStatus.FINALIZED
            await self.db.commit()
            
            # Regenerate brief with all answers
            await self.regenerate_brief(project_id)

    async def regenerate_brief(self, project_id: uuid.UUID, request: Request = None) -> Brief:
        """Regenerate brief with all clarification answers"""
        project = await self.get_project(project_id)
        if not project:
            raise ValueError("Project not found")
        
        # Get current brief
        current_brief = project.briefs[-1] if project.briefs else None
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
        
        # Get answered clarifications
        clarifications = [
            {
                "question": c.question,
                "answer": c.answer,
                "category": c.category,
            }
            for c in project.clarifications if c.is_resolved
        ]
        
        # Refine with AI
        refined_brief = await ai_analyzer.refine_brief_with_answers(
            project.source_text or "",
            current_brief_dict,
            clarifications
        )
        
        # Create new version
        new_version = (current_brief.version + 1) if current_brief else 1
        
        brief = Brief(
            project_id=project_id,
            version=new_version,
            title=f"Brief v{new_version} - {project.project_type.value.title()} Project",
            executive_summary=refined_brief.get("executive_summary"),
            objectives=refined_brief.get("objectives"),
            scope=refined_brief.get("scope"),
            deliverables=refined_brief.get("deliverables"),
            requirements=refined_brief.get("requirements"),
            timeline=refined_brief.get("timeline"),
            budget_breakdown=refined_brief.get("budget_breakdown"),
            assumptions=refined_brief.get("assumptions"),
            risks=refined_brief.get("risks"),
            success_criteria=refined_brief.get("success_criteria"),
            stakeholders=refined_brief.get("stakeholders"),
            technical_specifications=refined_brief.get("technical_specifications"),
            design_requirements=refined_brief.get("design_requirements"),
            content_requirements=refined_brief.get("content_requirements"),
            compliance_requirements=refined_brief.get("compliance_requirements"),
            generated_by_ai=True,
        )
        
        self.db.add(brief)
        await self.db.commit()
        await self.db.refresh(brief)
        
        # Audit log
        if request:
            from app.models.user import User
            result = await self.db.execute(select(User).where(User.id == project.user_id))
            user = result.scalar_one_or_none()
            if user:
                await audit_brief_generate(self.db, user, request, str(project.id), new_version)
        
        return brief

    async def get_project_with_analysis(self, project_id: uuid.UUID) -> Optional[ProjectWithAnalysis]:
        project = await self.get_project(project_id)
        if not project:
            return None
        
        # Get latest brief
        brief = project.briefs[-1] if project.briefs else None
        
        # Calculate progress
        total_clarifications = len(project.clarifications)
        resolved_clarifications = len([c for c in project.clarifications if c.is_resolved])
        
        sections = [
            "executive_summary", "objectives", "scope", "deliverables",
            "requirements", "timeline", "budget_breakdown", "assumptions",
            "risks", "success_criteria", "stakeholders"
        ]
        filled_sections = 0
        if brief:
            for section in sections:
                value = getattr(brief, section)
                if value and (isinstance(value, list) and len(value) > 0 or isinstance(value, dict) and len(value) > 0 or isinstance(value, str) and value.strip()):
                    filled_sections += 1
        
        progress = {
            "clarifications_resolved": resolved_clarifications,
            "clarifications_total": total_clarifications,
            "clarifications_percentage": (resolved_clarifications / total_clarifications * 100) if total_clarifications > 0 else 100,
            "sections_filled": filled_sections,
            "sections_total": len(sections),
            "sections_percentage": (filled_sections / len(sections) * 100),
            "overall_percentage": (
                (resolved_clarifications / total_clarifications * 0.5 + filled_sections / len(sections) * 0.5) * 100
            ) if total_clarifications > 0 else (filled_sections / len(sections) * 100),
        }
        
        return ProjectWithAnalysis(
            project=ProjectResponse.model_validate(project),
            brief=BriefResponse.model_validate(brief) if brief else None,
            clarifications=[ClarificationResponse.model_validate(c) for c in project.clarifications],
            progress=progress,
        )