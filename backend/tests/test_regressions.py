"""Regression tests for the Round 2 security/completeness fixes.

These exercise the real FastAPI app against an isolated in-memory SQLite
database (see conftest.py). They are intentionally end-to-end: register ->
login -> project -> portal -> re-analysis -> regeneration.
"""

import uuid
from types import SimpleNamespace

import pytest
from httpx import AsyncClient
from sqlalchemy import select

from app.models.audit import AuditAction, AuditLog
from app.models.project import Project, ProjectStatus
from app.schemas.project import ProjectType
from app.services.ai_analyzer import AIAnalyzer
from app.services.project_service import ProjectService

PASSWORD = "Str0ng!Passw0rd"


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


async def register_and_login(client: AsyncClient, email: str, role: str = "freelancer") -> str:
    response = await client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": PASSWORD,
            "role": role,
            "full_name": "Test User",
        },
    )
    assert response.status_code == 201, response.text

    response = await client.post(
        "/api/v1/auth/login",
        data={"username": email, "password": PASSWORD},
    )
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


async def create_project(client: AsyncClient, token: str, title: str, source_text: str) -> dict:
    response = await client.post(
        "/api/v1/projects",
        headers=auth(token),
        data={
            "title": title,
            "project_type": "software",
            "source_text": source_text,
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


# ---------------------------------------------------------------------------
# Auth / privilege
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_admin_role_cannot_be_self_registered(client):
    response = await client.post(
        "/api/v1/auth/register",
        json={"email": "admin@example.com", "password": PASSWORD, "role": "admin"},
    )
    assert response.status_code == 422, response.text


@pytest.mark.asyncio
async def test_patch_me_cannot_escalate_role_or_reactivate(client):
    token = await register_and_login(client, "agency@example.com", role="agency")

    response = await client.patch(
        "/api/v1/auth/me",
        headers=auth(token),
        json={"role": "admin", "is_active": False, "full_name": "Renamed"},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["role"] == "agency"
    assert body["is_active"] is True
    assert body["full_name"] == "Renamed"


@pytest.mark.asyncio
async def test_failed_login_creates_audit_row(client, test_db):
    await register_and_login(client, "audit@example.com")

    response = await client.post(
        "/api/v1/auth/login",
        data={"username": "audit@example.com", "password": "WrongPassw0rd!"},
    )
    assert response.status_code == 401

    result = await test_db.execute(
        select(AuditLog).where(AuditLog.action == AuditAction.USER_LOGIN_FAILED)
    )
    assert result.scalars().first() is not None


# ---------------------------------------------------------------------------
# Quote verification
# ---------------------------------------------------------------------------


def test_fabricated_quote_is_dropped():
    analyzer = AIAnalyzer()
    analysis = analyzer._parse_analysis_result(
        {
            "project_type": "software",
            "confidence": 0.9,
            "detected_sections": [
                {
                    "title": "Deliverables",
                    "content": ["A portal"],
                    "confidence": 0.9,
                    "status": "confirmed",
                    "source_quote": "This sentence does not exist in the source.",
                }
            ],
        },
        ProjectType.SOFTWARE,
        {"ambiguities": [], "vague_terms": []},
        source_text="Build a customer portal with login.",
    )

    section = analysis.detected_sections[0]
    assert section.source_quote is None
    assert section.status == "unclear"


# ---------------------------------------------------------------------------
# Ownership
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_user_cannot_access_another_users_project(client):
    token_a = await register_and_login(client, "owner@example.com")
    token_b = await register_and_login(client, "intruder@example.com")
    project = await create_project(client, token_a, "Private", "Build a secret portal.")

    assert (await client.get(f"/api/v1/projects/{project['id']}", headers=auth(token_b))).status_code == 404
    assert (
        await client.patch(
            f"/api/v1/projects/{project['id']}",
            headers=auth(token_b),
            json={"title": "Hijacked"},
        )
    ).status_code == 404
    assert (await client.delete(f"/api/v1/projects/{project['id']}", headers=auth(token_b))).status_code == 404

    # The owner still has access and nothing was modified.
    response = await client.get(f"/api/v1/projects/{project['id']}", headers=auth(token_a))
    assert response.status_code == 200
    assert response.json()["project"]["title"] == "Private"


# ---------------------------------------------------------------------------
# Client portal
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_portal_is_scoped_revocable_and_minimal(client):
    token = await register_and_login(client, "portal@example.com")
    project_one = await create_project(client, token, "Project One", "Portal source text one.")
    project_two = await create_project(client, token, "Project Two", "Portal source text two.")

    q1 = await client.post(
        f"/api/v1/projects/{project_one['id']}/clarifications",
        headers=auth(token),
        json={"question": "Question for one?", "category": "scope", "priority": 1},
    )
    q2 = await client.post(
        f"/api/v1/projects/{project_two['id']}/clarifications",
        headers=auth(token),
        json={"question": "Question for two?", "category": "scope", "priority": 1},
    )
    q1_id, q2_id = q1.json()["id"], q2.json()["id"]

    share = await client.post(f"/api/v1/projects/{project_one['id']}/share", headers=auth(token))
    assert share.status_code == 200, share.text
    share_token = share.json()["token"]
    assert len(share_token) >= 32
    assert share.json()["expires_at"] is not None

    public = await client.get(f"/api/v1/public/{share_token}")
    assert public.status_code == 200
    body = public.json()
    # Only client-facing fields are exposed.
    assert "source_text" not in body
    assert [q["id"] for q in body["questions"]] == [q1_id]
    assert "ai_suggested_answer" not in body["questions"][0]
    assert "Project Two" not in str(body)

    # A token from project one cannot write to project two's question.
    cross = await client.patch(
        f"/api/v1/public/{share_token}/questions/{q2_id}",
        json={"answer": "Cross-project write"},
    )
    assert cross.status_code == 404

    # The correct question can be answered.
    ok = await client.patch(
        f"/api/v1/public/{share_token}/questions/{q1_id}",
        json={"answer": "Scoped answer"},
    )
    assert ok.status_code == 200, ok.text

    # Revocation makes the link behave exactly like an unknown token.
    revoke = await client.delete(f"/api/v1/projects/{project_one['id']}/share", headers=auth(token))
    assert revoke.status_code == 204
    revoked = await client.get(f"/api/v1/public/{share_token}")
    unknown = await client.get("/api/v1/public/this-token-does-not-exist")
    assert revoked.status_code == unknown.status_code == 404
    assert revoked.json()["detail"] == unknown.json()["detail"]


@pytest.mark.asyncio
async def test_public_answer_is_length_limited(client):
    token = await register_and_login(client, "limits@example.com")
    project = await create_project(client, token, "Limits", "Source text.")
    question = await client.post(
        f"/api/v1/projects/{project['id']}/clarifications",
        headers=auth(token),
        json={"question": "Answer briefly?", "category": "scope", "priority": 1},
    )
    share_token = (
        await client.post(f"/api/v1/projects/{project['id']}/share", headers=auth(token))
    ).json()["token"]

    response = await client.patch(
        f"/api/v1/public/{share_token}/questions/{question.json()['id']}",
        json={"answer": "x" * 5001},
    )
    assert response.status_code == 422


# ---------------------------------------------------------------------------
# Re-analysis / regeneration
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_reanalysis_preserves_user_and_answered_questions(client):
    token = await register_and_login(client, "reanalyze@example.com")
    project = await create_project(
        client,
        token,
        "Reanalyze",
        "We need a bakery website. Customers order cakes online. Budget flexible. Launch ASAP.",
    )

    analyzed = await client.post(f"/api/v1/projects/{project['id']}/analyze", headers=auth(token))
    assert analyzed.status_code == 200, analyzed.text
    questions = analyzed.json()["clarifications"]
    assert questions
    ai_question = questions[0]

    answer = await client.patch(
        f"/api/v1/projects/{project['id']}/clarifications/{ai_question['id']}",
        headers=auth(token),
        json={"answer": "Launch on 2026-06-01", "answered_by": "client"},
    )
    assert answer.status_code == 200, answer.text

    user_question = await client.post(
        f"/api/v1/projects/{project['id']}/clarifications",
        headers=auth(token),
        json={"question": "Who owns the domain?", "category": "technical", "priority": 2},
    )
    assert user_question.status_code == 201
    user_question_id = user_question.json()["id"]

    reanalyzed = await client.post(f"/api/v1/projects/{project['id']}/analyze", headers=auth(token))
    assert reanalyzed.status_code == 200, reanalyzed.text

    final = await client.get(f"/api/v1/projects/{project['id']}", headers=auth(token))
    clarifications = final.json()["clarifications"]
    by_id = {c["id"]: c for c in clarifications}

    assert user_question_id in by_id
    assert by_id[user_question_id]["source"] == "user"
    assert ai_question["id"] in by_id
    assert by_id[ai_question["id"]]["is_resolved"] is True
    assert by_id[ai_question["id"]]["answer"] == "Launch on 2026-06-01"


@pytest.mark.asyncio
async def test_regenerate_three_times_has_no_duplicates(client):
    token = await register_and_login(client, "regenerate@example.com")
    project = await create_project(
        client,
        token,
        "Regenerate",
        "Build a marketing site. Need it soon. Budget flexible.",
    )

    analyzed = await client.post(f"/api/v1/projects/{project['id']}/analyze", headers=auth(token))
    assert analyzed.status_code == 200, analyzed.text
    questions = analyzed.json()["clarifications"]

    # Answer one question in each category the deterministic refiner handles.
    answers = {
        "timeline": "Launch on 2026-09-15",
        "budget": "Budget ceiling is 12000 USD",
        "stakeholders": "Priya is the account owner",
        "scope": "Includes a blog and a contact form",
    }
    answered_categories = set()
    for question in questions:
        category = question["category"]
        if category in answers and category not in answered_categories:
            response = await client.patch(
                f"/api/v1/projects/{project['id']}/clarifications/{question['id']}",
                headers=auth(token),
                json={"answer": answers[category], "answered_by": "client"},
            )
            assert response.status_code == 200, response.text
            answered_categories.add(category)

    latest = None
    for _ in range(3):
        response = await client.post(f"/api/v1/projects/{project['id']}/regenerate-brief", headers=auth(token))
        assert response.status_code == 200, response.text
        latest = response.json()

    timeline_descriptions = [
        item.get("description") for item in (latest.get("timeline") or []) if isinstance(item, dict)
    ]
    assert timeline_descriptions.count(answers["timeline"]) == 1

    budget_descriptions = [
        item.get("description")
        for item in ((latest.get("budget_breakdown") or {}).get("items") or [])
        if isinstance(item, dict)
    ]
    assert budget_descriptions.count(answers["budget"]) == 1

    stakeholder_names = [
        item.get("name") for item in (latest.get("stakeholders") or []) if isinstance(item, dict)
    ]
    assert stakeholder_names.count(answers["stakeholders"]) == 1

    in_scope = (latest.get("scope") or {}).get("in_scope") or []
    assert in_scope.count(answers["scope"]) == 1


# ---------------------------------------------------------------------------
# P3-4 / P1-5 / P1-10: file cleanup and honest export labels
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_delete_project_removes_uploaded_file(test_db, tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    uploads = tmp_path / "uploads"
    uploads.mkdir()
    uploaded = uploads / "source.txt"
    uploaded.write_text("original client request", encoding="utf-8")

    project = Project(
        id=uuid.uuid4(),
        user_id=uuid.uuid4(),
        title="Uploaded project",
        project_type=ProjectType.SOFTWARE,
        status=ProjectStatus.DRAFT,
        source_file_path=str(uploaded),
        source_text="original client request",
    )
    test_db.add(project)
    await test_db.commit()

    service = ProjectService(test_db)
    assert await service.delete_project(project.id) is True
    assert not uploaded.exists()


def test_export_labels_unclear_sections_and_ai_suggestions():
    project = SimpleNamespace(
        project_type=SimpleNamespace(value="software"),
        status=SimpleNamespace(value="clarifying"),
        title="Export project",
        client_name=None,
        source_text="We need a website. Launch ASAP.",
        clarifications=[
            SimpleNamespace(
                is_resolved=True,
                category="timeline",
                question="When should it launch?",
                answer="2026-06-01",
                answered_by="ai_suggestion",
            )
        ],
    )
    brief = SimpleNamespace(
        title="Export project - Brief",
        executive_summary="A website is requested.",
        objectives=[],
        scope={},
        deliverables=[],
        requirements={},
        timeline=[],
        budget_breakdown={},
        stakeholders=[],
        assumptions=[],
        risks=[],
        success_criteria=[],
        section_statuses={"timeline": "unclear", "budget_breakdown": "missing"},
    )

    text = "\n".join(ProjectService._build_brief_lines(project, brief, include_unresolved=True))

    assert "## Timeline [Unclear]" in text
    assert "## Budget Breakdown [Missing]" in text
    assert "[AI suggested - confirmed by client]" in text
