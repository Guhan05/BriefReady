from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form, Request, Response
from typing import Optional
import uuid

from app.api.deps import get_current_active_user, get_project_service
from app.schemas.project import (
    ProjectCreate,
    ProjectUpdate,
    ProjectResponse,
    ProjectListResponse,
    ProjectWithAnalysis,
    ClarificationCreate,
    ClarificationResponse,
    ClarificationAnswer,
    BriefUpdate,
    BriefResponse,
    BriefExportRequest,
)
from app.models.user import User
from app.services.project_service import ProjectService
from app.services.audit_service import audit_project_create
from app.core.config import settings

router = APIRouter(prefix="/projects", tags=["projects"])


@router.post("", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
async def create_project(
    request: Request,
    title: str = Form(...),
    description: Optional[str] = Form(None),
    project_type: str = Form("other"),
    client_name: Optional[str] = Form(None),
    client_email: Optional[str] = Form(None),
    budget_range: Optional[str] = Form(None),
    timeline: Optional[str] = Form(None),
    source_text: Optional[str] = Form(None),
    auto_analyze: bool = Form(False),
    file: Optional[UploadFile] = File(None),
    current_user: User = Depends(get_current_active_user),
    project_service: ProjectService = Depends(get_project_service),
):
    project_data = ProjectCreate(
        title=title,
        description=description,
        project_type=project_type,
        client_name=client_name,
        client_email=client_email,
        budget_range=budget_range,
        timeline=timeline,
        source_text=source_text,
    )

    file_content = None
    filename = None
    if file:
        file_content = await file.read()
        if len(file_content) > settings.MAX_FILE_SIZE:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"File exceeds the maximum size of {settings.MAX_FILE_SIZE // (1024 * 1024)} MB",
            )
        filename = file.filename

    try:
        project = await project_service.create_project(
            current_user.id, project_data, file_content, filename, auto_analyze=auto_analyze
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

    await audit_project_create(
        project_service.db, current_user, request, str(project.id), project_data.project_type.value
    )
    await project_service.db.commit()

    return project


@router.get("", response_model=ProjectListResponse)
async def list_projects(
    page: int = 1,
    page_size: int = 20,
    status: Optional[str] = None,
    current_user: User = Depends(get_current_active_user),
    project_service: ProjectService = Depends(get_project_service),
):
    from app.models.project import ProjectStatus

    try:
        project_status = ProjectStatus(status) if status else None
    except ValueError:
        raise HTTPException(status_code=400, detail=f"Invalid status filter: {status}")

    projects, total = await project_service.get_user_projects(
        current_user.id, page, page_size, project_status
    )

    return ProjectListResponse(
        projects=[ProjectResponse.model_validate(p) for p in projects],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{project_id}", response_model=ProjectWithAnalysis)
async def get_project(
    project_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    project_service: ProjectService = Depends(get_project_service),
):
    project = await project_service.get_project_with_analysis(project_id)
    if not project or project.project.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


@router.patch("/{project_id}", response_model=ProjectResponse)
async def update_project(
    project_id: uuid.UUID,
    project_data: ProjectUpdate,
    current_user: User = Depends(get_current_active_user),
    project_service: ProjectService = Depends(get_project_service),
):
    project = await project_service.get_project(project_id)
    if not project or project.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Project not found")

    updated = await project_service.update_project(project_id, project_data)
    return updated


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_project(
    project_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    project_service: ProjectService = Depends(get_project_service),
):
    project = await project_service.get_project(project_id)
    if not project or project.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Project not found")

    await project_service.delete_project(project_id)


@router.post("/{project_id}/analyze", response_model=ProjectWithAnalysis)
async def analyze_project(
    request: Request,
    project_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    project_service: ProjectService = Depends(get_project_service),
):
    project = await project_service.get_project(project_id)
    if not project or project.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Project not found")

    await project_service.analyze_project(project_id, request)
    return await project_service.get_project_with_analysis(project_id)


@router.post("/{project_id}/clarifications", response_model=ClarificationResponse, status_code=status.HTTP_201_CREATED)
async def add_clarification(
    project_id: uuid.UUID,
    clarification_data: ClarificationCreate,
    current_user: User = Depends(get_current_active_user),
    project_service: ProjectService = Depends(get_project_service),
):
    project = await project_service.get_project(project_id)
    if not project or project.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Project not found")

    clarification = await project_service.add_clarification(project_id, clarification_data)
    return clarification


@router.patch("/{project_id}/clarifications/{clarification_id}", response_model=ClarificationResponse)
async def answer_clarification(
    request: Request,
    project_id: uuid.UUID,
    clarification_id: uuid.UUID,
    answer_data: ClarificationAnswer,
    current_user: User = Depends(get_current_active_user),
    project_service: ProjectService = Depends(get_project_service),
):
    project = await project_service.get_project(project_id)
    if not project or project.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Project not found")

    clarification = await project_service.answer_clarification(
        project_id, clarification_id, answer_data.answer, answer_data.answered_by, request
    )
    if not clarification:
        raise HTTPException(status_code=404, detail="Clarification not found")

    return clarification


@router.post("/{project_id}/regenerate-brief", response_model=BriefResponse)
async def regenerate_brief(
    request: Request,
    project_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    project_service: ProjectService = Depends(get_project_service),
):
    project = await project_service.get_project(project_id)
    if not project or project.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Project not found")

    brief = await project_service.regenerate_brief(project_id, request)
    return brief


@router.patch("/{project_id}/brief", response_model=BriefResponse)
async def update_brief(
    request: Request,
    project_id: uuid.UUID,
    brief_data: BriefUpdate,
    current_user: User = Depends(get_current_active_user),
    project_service: ProjectService = Depends(get_project_service),
):
    project = await project_service.get_project(project_id)
    if not project or project.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Project not found")

    updated = await project_service.update_brief(project_id, brief_data, request)
    if not updated:
        raise HTTPException(status_code=404, detail="Brief not found for this project")
    return updated


@router.post("/{project_id}/share")
async def create_share_link(
    project_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    project_service: ProjectService = Depends(get_project_service),
):
    """Create (or reuse) a public magic-link token so a client can answer questions."""
    project = await project_service.get_project(project_id)
    if not project or project.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Project not found")

    if not project.share_token:
        import secrets

        project.share_token = secrets.token_urlsafe(24)
        await project_service.db.commit()

    return {"token": project.share_token, "path": f"/public/{project.share_token}"}


@router.post("/{project_id}/export")
async def export_brief(
    project_id: uuid.UUID,
    export_request: BriefExportRequest,
    current_user: User = Depends(get_current_active_user),
    project_service: ProjectService = Depends(get_project_service),
):
    project = await project_service.get_project(project_id)
    if not project or project.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Project not found")

    try:
        content, media_type, filename = await project_service.export_brief(
            project_id, export_request.format, export_request.include_unresolved
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
