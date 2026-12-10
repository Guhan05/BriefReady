# BriefReady - Round 2 Submission

**Team:** BriefBuilders
**Event:** TryHackMe / TryHackingMe Hackathon
**Date:** December 2026

---

## 1. Links

| Item | Link |
|------|------|
| **Live demo (incognito, no sign-in needed to view)** | https://psi-pressed-terminals-prediction.trycloudflare.com |
| **Source repository** | https://github.com/Guhan05/BriefReady |
| **Permanent deploy guide** | [`DEPLOYMENT.md`](../DEPLOYMENT.md) / [`render.yaml`](../render.yaml) |

> The demo URL is a Cloudflare quick tunnel kept alive for judging. For a
> permanent link, deploy with the included `render.yaml` (one click) - see
> `DEPLOYMENT.md`. The production bundle calls the API through a relative
> `/api/v1` path, so it works on any domain without rebuilds.

Demo flow: **Register -> create project (paste a vague client request) ->
Analyze -> answer questions (or use the client magic link) -> edit/tick the
brief -> export PDF/DOCX/Markdown/JSON.**

No OpenAI credits are required to demo: when the OpenAI call is unavailable the
app automatically runs its deterministic rule-based analyzer and labels the
result with a "fallback analysis" banner.

---

## 2. What was completed in Round 2

All items below are implemented and wired end-to-end (UI + API + database).

### Core workflow
- [x] JWT auth with register/login, protected routes, logout.
- [x] Create projects from pasted text or an uploaded PDF/DOCX/TXT/MD file.
- [x] AI analysis (OpenAI `gpt-4o-mini`) **plus** a rule-based NLP fallback.
- [x] Structured analysis: detected sections, confidence per section,
      confirmed/unclear/missing status, missing-information list, ambiguities,
      vague-term detection, assumptions, risks.
- [x] Prioritized clarification questions persisted to the database.

### Single, unified question list
- [x] The former "Questions" and "Client Q&A" tabs are merged into **one**
      question list backed by the `clarifications` table.
- [x] Answered and unanswered states are shown in the same view.
- [x] Questions are ordered by priority; the first **5** are shown with a
      **"Show all N questions"** control.
- [x] Every question records its provenance (`ai` vs `user`); re-analysis only
      replaces AI questions and never deletes user-added or answered ones.

### Client portal (magic link, no sign-in)
- [x] "Share with client" generates a per-project token (`POST /projects/{id}/share`).
- [x] Public page `/public/:token` loads the project's questions and lets the
      client answer them without an account (`GET/PATCH /public/{token}`).
- [x] Public endpoints are separate from authenticated project routes and only
      expose questions for the token's project.

### Review, edit, finalize
- [x] Split-view review: original request on one side with detected terms
      highlighted using word boundaries; analysis on the other.
- [x] Editable structured brief with per-section Confirmed/Unclear/Missing
      status badges loaded from the persisted `section_statuses`.
- [x] **Explicit finalize** step. Status stays `clarifying` until the user
      clicks "Finalize Brief" - no silent auto-finalization.
- [x] "Ready to finalize" banner appears only when every question is answered.

### Traceability + checklist
- [x] Each deliverable carries a `source_quote` back to the sentence in the
      client request that produced it.
- [x] Section-level source quotes are verified against the original text;
      quotes that do not appear in the request are dropped and a `confirmed`
      section is downgraded to `unclear`.
- [x] A task checklist view derived from deliverables / requirements / timeline.
      Tick state is persisted per brief + section so it survives reloads.

### Export & UX
- [x] Export to **PDF, DOCX, Markdown, JSON** (PDF generated server-side with
      no external binary; DOCX via `python-docx`).
- [x] Toast notifications, delete-with-confirmation, pagination, empty states.
- [x] Responsive layout, accessible controls, security headers.

---

## 3. Technical / implementation details

### Stack
| Layer | Choice |
|-------|--------|
| Frontend | React 18 + TypeScript + Vite + Tailwind CSS |
| State | React Context (Auth, Projects) |
| Backend | FastAPI + Pydantic v2 |
| DB | PostgreSQL 15 + SQLAlchemy 2.0 async (`asyncpg`) |
| Auth | JWT (HS256) + bcrypt |
| AI | OpenAI `gpt-4o-mini` with deterministic rule-based fallback |
| Deploy | Docker Compose locally; Render blueprint for public hosting |

### Notable implementation decisions
- **Grounded analysis.** The analyzer prompt forbids inventing facts and
  requires `<To be confirmed>` for unknowns. Section quotes are normalised and
  checked against the source text before being stored.
- **Graceful degradation.** OpenAI failures (quota, bad key, model access) are
  caught and turned into a rule-based analysis with a user-visible explanation,
  instead of a 500 error.
- **Idempotent schema upgrades.** On startup `init_db()` runs
  `create_all()` then `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` for columns
  added after the first release (`analysis_data`, `share_token`,
  `clarifications.source`, `briefs.section_statuses`). No manual migration
  step is needed for the demo or the hosted deploy.
- **Provenance-aware clarifications.** `Clarification.source` (`ai` / `user`)
  plus resolved-state checks make re-analysis safe: user questions and answered
  questions are preserved; only stale AI questions are replaced.
- **Public/private split.** Magic-link routes live in `api/routes/public.py`
  and never require a JWT; share tokens are random (`secrets.token_urlsafe(24)`)
  and unique.
- **Security hardening.** Production refuses to boot without a strong
  `SECRET_KEY`; uploads are size-capped (10 MB) and extension-allowlisted;
  CORS is an explicit allowlist; responses set CSP, HSTS (prod),
  X-Frame-Options, X-Content-Type-Options, Referrer-Policy and Permissions-Policy.
- **Reverse-proxy aware.** Uvicorn runs with `--proxy-headers`, and the
  frontend calls the API through relative `/api/v1`, so the same image works
  behind nginx, Render, Railway or a tunnel.

### Data model (key tables)
- `users` - account, role, hashed password.
- `projects` - source request, type, status, `analysis_data` JSON,
  `share_token`, client fields.
- `briefs` - versioned structured brief, JSON sections,
  `section_statuses`, `is_final`.
- `clarifications` - question, category, priority, `source`, answer,
  `answered_by`, `is_resolved`.
- `audit_logs` - append-only record of sensitive actions.

### Tests
- Backend pytest suite runs against in-memory **SQLite (`aiosqlite`)** with
  async fixtures; `10 passed`.
- `npx tsc --noEmit` passes with zero TypeScript errors.
- End-to-end API smoke test covers: register -> login -> create -> analyze ->
  answer question -> re-analyze (provenance preserved) -> add user question ->
  share link -> public answer -> finalize -> export -> delete.

---

## 4. Changes vs the original (Round 1) plan

| Original plan | What we actually built / changed | Why |
|---------------|----------------------------------|-----|
| Live AI analysis only | OpenAI **plus** rule-based fallback | The available key had no credits; the demo must still work |
| `gpt-4-turbo`, temp 0.3 | `gpt-4o-mini`, temp 0.2 | Cheaper/faster; better JSON adherence |
| Separate "Questions" and "Client Q&A" tabs | One unified question list | Two lists drifted out of sync |
| Client portal "coming in Round 2" | Real magic-link portal, no auth | Judges must be able to test without accounts |
| Auto-finalize when all questions answered | Explicit "Finalize Brief" action | Auto-finalizing hid unanswered edits and felt destructive |
| Mock analysis in dev / no audit persistence | Grounded rule-based fallback + persisted audit log | Need trustworthy, repeatable behaviour |
| Zustand for state | React Context | Fewer moving parts; no unused dependency |
| "Immutable" audit trail, Prometheus/Grafana, CI, GDPR purge (claimed) | Accurate scope: append-only DB audit log, no monitoring stack, no CI workflow | Removed unbuilt claims from docs to keep the submission honest |
| Checklist stored in component state | Persisted per brief + section | Ticks were lost on every render |

---

## 5. Known limitations (stated honestly)

- OpenAI analysis needs credits; the shipped demo uses the rule-based analyzer.
- The demo URL is a temporary tunnel; use the Render blueprint for a permanent link.
- Checklist ticks persist in the browser (per brief + section), not yet synced
  across devices.
- No email delivery yet - "Share with client" produces a copyable link/template.
- Audit logs are append-only in the database, not cryptographically tamper-proof.
- No CI workflow; security scans are documented as optional manual runs.

---

## 6. Three major Round 3 improvements

1. **Adaptive, memory-aware question generation.**
   Learn from a team's past projects to rank which questions actually changed a
   brief, auto-suggest answers with confidence, stop asking questions the
   client has answered before, and use a small local model / embeddings so
   analysis works with zero API credits.

2. **True server-side collaboration & task sync.**
   Persist the task checklist and brief edits server-side with optimistic
   updates and conflict handling; add real-time multi-user presence
   (WebSocket/SSE), comment threads, and two-way sync to Jira/Linear/Notion so
   a finalized brief becomes tracked tasks in one click.

3. **Production deployment, observability & compliance.**
   One-click infrastructure-as-code deploy with HTTPS, automated backups,
   structured logs and metrics/tracing (OpenTelemetry -> Prometheus/Grafana),
   a real CI/CD pipeline (build, `tsc`, pytest, Trivy) and a documented data
   lifecycle (export/delete/GDPR purge) with role-based admin controls.

---

## 7. How to run locally

```bash
git clone https://github.com/Guhan05/BriefReady.git
cd BriefReady
cp .env.example .env        # optional: add OPENAI_API_KEY (otherwise fallback)
docker compose up -d --build
# Frontend: http://localhost:3000
# API:      http://localhost:8000  (docs at /docs when DEBUG=true)
```

Backend tests:

```bash
docker compose exec backend python -m pytest -q
```
