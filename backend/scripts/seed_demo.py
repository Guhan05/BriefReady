#!/usr/bin/env python
"""Seed an idempotent demo account + project and print a no-sign-in portal URL.

Run inside the backend container while the stack is up:

    docker compose exec backend python scripts/seed_demo.py

Environment:
    DEMO_EMAIL       default demo@briefready.app
    DEMO_PASSWORD    default DemoBrief!2026 (demo only; change for production)
    DEMO_BASE_URL    default http://localhost:3000 (used only to print the URL)
    SMOKE_BASE_URL   default http://localhost:8000 (API)
"""

from __future__ import annotations

import os
import sys

import httpx

API_BASE = os.environ.get("SMOKE_BASE_URL", "http://localhost:8000")
WEB_BASE = os.environ.get("DEMO_BASE_URL", "http://localhost:3000").rstrip("/")
EMAIL = os.environ.get("DEMO_EMAIL", "demo@briefready.app")
PASSWORD = os.environ.get("DEMO_PASSWORD", "DemoBrief!2026")
TITLE = "Demo: bakery website refresh"

SOURCE_TEXT = (
    "We need a bakery website. Customers should order cakes online and pay by card. "
    "Budget is $20,000. Launch by March 15, 2026. Our project manager will coordinate. "
    "We also need a gallery of past cakes."
)


def main() -> int:
    with httpx.Client(base_url=API_BASE, timeout=60.0) as client:
        register = client.post(
            "/api/v1/auth/register",
            json={
                "email": EMAIL,
                "password": PASSWORD,
                "role": "agency",
                "full_name": "BriefReady Demo",
            },
        )
        if register.status_code not in (201, 400, 409):
            print(f"Register failed: {register.status_code} {register.text}", file=sys.stderr)
            return 1

        login = client.post("/api/v1/auth/login", data={"username": EMAIL, "password": PASSWORD})
        if login.status_code != 200:
            print(f"Login failed: {login.status_code} {login.text}", file=sys.stderr)
            return 1
        headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

        projects = client.get("/api/v1/projects?page_size=100", headers=headers)
        if projects.status_code != 200:
            print(f"List failed: {projects.status_code} {projects.text}", file=sys.stderr)
            return 1

        project = next((p for p in projects.json()["projects"] if p["title"] == TITLE), None)
        if project is None:
            created = client.post(
                "/api/v1/projects",
                headers=headers,
                data={"title": TITLE, "project_type": "software", "source_text": SOURCE_TEXT},
            )
            if created.status_code != 201:
                print(f"Create failed: {created.status_code} {created.text}", file=sys.stderr)
                return 1
            project = created.json()

        analyze = client.post(f"/api/v1/projects/{project['id']}/analyze", headers=headers)
        if analyze.status_code != 200:
            print(f"Analyze failed: {analyze.status_code} {analyze.text}", file=sys.stderr)
            return 1

        share = client.post(f"/api/v1/projects/{project['id']}/share", headers=headers)
        if share.status_code != 200:
            print(f"Share failed: {share.status_code} {share.text}", file=sys.stderr)
            return 1

        token = share.json()["token"]
        print(f"Project:  {project['id']} ({TITLE})")
        print(f"Portal:   {WEB_BASE}/public/{token}")
        print(f"API token: {token}")
        print(f"Expires:  {share.json()['expires_at']}")
        print(f"Login:    {EMAIL} / {PASSWORD} (demo account; change in production)")
        return 0


if __name__ == "__main__":
    raise SystemExit(main())
