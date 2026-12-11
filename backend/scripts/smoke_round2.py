#!/usr/bin/env python
"""End-to-end smoke test for the Round 2 fixes against a running API.

Run from ``backend/`` while the stack is up:

    python scripts/smoke_round2.py
"""

from __future__ import annotations

import os
import sys
import time

import httpx

BASE_URL = os.environ.get("SMOKE_BASE_URL", "http://localhost:8000")
PASSWORD = "Sm0ke!Passw0rd"


def check(name: str, condition: bool, detail: str = "") -> None:
    status = "PASS" if condition else "FAIL"
    print(f"[{status}] {name}" + (f" - {detail}" if detail and not condition else ""))
    if not condition:
        raise AssertionError(name)


def main() -> int:
    email = f"smoke-{int(time.time())}@example.com"
    with httpx.Client(base_url=BASE_URL, timeout=60.0) as client:
        health = client.get("/health")
        check("health", health.status_code == 200, health.text)

        admin = client.post(
            "/api/v1/auth/register",
            json={"email": f"admin-{email}", "password": PASSWORD, "role": "admin"},
        )
        check("admin self-registration blocked", admin.status_code == 422, admin.text)

        register = client.post(
            "/api/v1/auth/register",
            json={"email": email, "password": PASSWORD, "role": "agency", "full_name": "Smoke"},
        )
        check("register", register.status_code == 201, register.text)

        login = client.post(
            "/api/v1/auth/login", data={"username": email, "password": PASSWORD}
        )
        check("login", login.status_code == 200, login.text)
        headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

        empty_stats = client.get("/api/v1/projects/stats", headers=headers)
        check("empty stats", empty_stats.status_code == 200 and empty_stats.json()["total"] == 0, empty_stats.text)

        create = client.post(
            "/api/v1/projects",
            headers=headers,
            data={
                "title": "Smoke Project",
                "project_type": "software",
                "source_text": (
                    "We need a bakery website. Customers should order cakes online. "
                    "Budget flexible. Launch ASAP. Project manager will coordinate."
                ),
            },
        )
        check("create project", create.status_code == 201, create.text)
        project_id = create.json()["id"]

        analyze = client.post(f"/api/v1/projects/{project_id}/analyze", headers=headers)
        check("analyze", analyze.status_code == 200, analyze.text)
        questions = analyze.json().get("clarifications") or []
        check("questions generated", len(questions) >= 3, str(len(questions)))

        stats = client.get("/api/v1/projects/stats", headers=headers)
        check("stats total", stats.status_code == 200 and stats.json()["total"] == 1, stats.text)

        project = client.get(f"/api/v1/projects/{project_id}", headers=headers)
        check("project detail", project.status_code == 200, project.text)
        brief = project.json().get("brief")
        check("brief generated on analyze", brief is not None, project.text)

        share = client.post(f"/api/v1/projects/{project_id}/share", headers=headers)
        check("share", share.status_code == 200, share.text)
        token = share.json()["token"]
        check("token length", len(token) >= 32, token)
        check("expiry set", share.json().get("expires_at") is not None, share.text)

        public = client.get(f"/api/v1/public/{token}")
        check("public get", public.status_code == 200, public.text)
        check("public minimal", "source_text" not in public.text and "ai_suggested_answer" not in public.text, public.text)

        unresolved = next((q for q in public.json()["questions"] if not q["is_resolved"]), None)
        check("public has unresolved question", unresolved is not None, public.text)
        answer = client.patch(
            f"/api/v1/public/{token}/questions/{unresolved['id']}",
            json={"answer": "Launch on 2026-06-01"},
        )
        check("public answer", answer.status_code == 200, answer.text)

        checklist = client.patch(
            f"/api/v1/projects/{project_id}/brief/checklist",
            headers=headers,
            json={"checklist": {"deliverables": ["deliverable-0"]}},
        )
        check("checklist persisted", checklist.status_code == 200 and checklist.json()["checklist"]["deliverables"] == ["deliverable-0"], checklist.text)

        reanalyze = client.post(f"/api/v1/projects/{project_id}/analyze", headers=headers)
        check("re-analyze", reanalyze.status_code == 200, reanalyze.text)
        after = client.get(f"/api/v1/projects/{project_id}", headers=headers).json()
        answered = next((c for c in after["clarifications"] if c["id"] == unresolved["id"]), None)
        check("answered question preserved", answered is not None and answered["is_resolved"], str(answered))

        revoke = client.delete(f"/api/v1/projects/{project_id}/share", headers=headers)
        check("revoke", revoke.status_code == 204, revoke.text)
        revoked = client.get(f"/api/v1/public/{token}")
        unknown = client.get("/api/v1/public/not-a-real-token")
        check(
            "revoked behaves like unknown",
            revoked.status_code == unknown.status_code == 404
            and revoked.json()["detail"] == unknown.json()["detail"],
            revoked.text,
        )

        delete = client.delete(f"/api/v1/projects/{project_id}", headers=headers)
        check("delete project", delete.status_code == 204, delete.text)

    print("\nAll Round 2 smoke checks passed.")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except AssertionError as exc:
        print(f"\nSmoke check failed: {exc}")
        raise SystemExit(1)
