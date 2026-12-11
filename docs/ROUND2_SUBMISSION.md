# BriefReady - Round 2 Submission

**Team:** BriefBuilder
**Event:** TryHackMe / TryHackingMe Hackathon
**Date:** December 2026

---

## 1. Links and demo access

| Item | Link |
|------|------|
| **No-sign-in demo project (client portal)** | https://insulin-validation-directors-michelle.trycloudflare.com/public/zYvMnsFYaeSCE6NqRLTqG8cwIHJLAtPqzIQv2xZi_QA |
| **Full app (incognito)** | https://insulin-validation-directors-michelle.trycloudflare.com |
| **Demo account (optional, for the full workflow)** | `demo@briefready.app` / `DemoBrief!2026` |
| **Source repository** | https://github.com/Guhan05/BriefReady |
| **Permanent deploy guide** | [`DEPLOYMENT.md`](../DEPLOYMENT.md) / [`render.yaml`](../render.yaml) |

> The two links above are a Cloudflare quick tunnel kept alive for judging.
> The no-sign-in link opens the **public client portal** for a seeded demo
> project; it needs no account. The full app link opens the login page and the
> demo account can be used for the complete owner workflow. For a permanent
> link, deploy with the included `render.yaml` (see `DEPLOYMENT.md`). The
> production bundle calls the API through a relative `/api/v1` path, so it works
> on any domain without a rebuild.

**3-minute review path**

1. Open the **no-sign-in portal** link. It shows the client's questions without
   a login. Answer one; the answer is saved to the database.
2. Open the **full app**, sign in with the demo account, open
   **Demo: bakery website refresh**.
3. Inspect the detected sections, statuses, source quotes and the unified
   question list. Tick a checklist item, reload the page, and confirm it
   persists.
4. Export the brief as PDF/DOCX/Markdown/JSON. Unclear/missing sections are
   visibly tagged in the export.

No OpenAI credits are required: the shipped demo runs with
`AI_MODE=fallback`, a deterministic rule-based analyzer. The OpenAI code path
(`gpt-4o-mini`) remains in the codebase but is **not demonstrated** in this
submission because the available key has no credits.

---

## 2. Round 2 checklist closure (P0-P4)

All items below are implemented and wired end-to-end (UI + API + database).

### P0 - Correctness and security blockers
- [x] Auth loading state no longer flashes protected content before the session
      check completes.
- [x] Privilege escalation blocked: public registration cannot set `role`
      (`admin`/`agency`); only an existing admin can change roles. A regression
      test asserts a `role=admin` registration receives `422`.
- [x] Audit events are persisted to the `audit_logs` table (previously emitted
      to logs only).
- [x] Project list is paginated server-side (`page`, `page_size`, `total`).
- [x] Highlighting uses word boundaries, so substrings no longer produce false
      matches.
- [x] Email is read-only in Settings, matching the backend schema.

### P1 - Analysis quality and honesty
- [x] **Quote verification.** Section quotes are normalised and must appear in
      the source text; fabricated quotes are dropped and a `confirmed` section
      is downgraded to `unclear`.
- [x] No invented dates: every detected date comes from a regex match in the
      request; unknowns remain `<To be confirmed>`.
- [x] Role extraction is restricted to an explicit allowlist; stakeholder
      names are not guessed. A missing decision-maker is `unclear`, not
      invented.
- [x] `answered_by` is validated (`client`, `ai_suggestion`, `user`).
- [x] No auto-finalize. The status stays `clarifying` until the owner clicks
      **Finalize Brief**.
- [x] Re-analysis preserves answered questions and user-added questions, and
      only replaces unresolved AI questions. Question text is deduplicated.
- [x] `Clarification.source` records provenance (`ai` vs `user`);
      `Brief.section_statuses` records Confirmed/Unclear/Missing per section.
- [x] AI-suggested answers are labelled in the UI
      ("AI suggested · confirmed by client") and in exports
      (`[AI suggested - confirmed by client]`).
- [x] Exported section headings carry inline `[Unclear]` / `[Missing]` tags and
      a status summary block, so a reader cannot mistake an incomplete brief
      for a complete one.
- [x] Deliverables carry an item-level `source_quote` shown in the checklist.

### P2 - Workflow completeness
- [x] **Public magic-link portal** at `/public/:token`: no account, no JWT,
      separate `public.py` router.
- [x] The former "Questions" and "Client Q&A" tabs are one unified question
      list with answered/unanswered states and provenance badges.
- [x] Checklist ticks persist in `Brief.checklist` via
      `PATCH /projects/{id}/brief/checklist`; the UI is controlled and
      debounced. Progress survives reloads and brief regeneration.
- [x] Item-level traceability for deliverables (see P1).
- [x] Questions are sorted by priority; the first 5 are shown with a
      **"Show all N questions"** control.

### P3 - Deployment and operational hardening
- [x] Production refuses to boot without a strong `SECRET_KEY`.
- [x] Upload size capped (10 MB) and extensions allowlisted.
- [x] Uvicorn runs with `--proxy-headers`; CORS is an explicit allowlist.
- [x] `postgres://` and `postgresql://` URLs are normalised to the `asyncpg`
      driver.
- [x] Hyphen-safe project titles, error states and empty states.
- [x] Tests run against `aiosqlite` with isolated fixtures.
- [x] PDFs with no extractable text emit a visible warning instead of a silent
      empty export; uploaded source files are deleted with their project
      (guarded to the uploads directory).
- [x] Dashboard cards use server-side account-wide stats
      (`GET /projects/stats`), not just the current page.
- [x] `AUDIT_LOG_ENABLED`, audit retention/purge on startup, password policy,
      rate limits and the public rate-limit bucket are driven by settings.
- [x] Reproducible Alembic migration chain `001 -> 002` covering the portal,
      traceability, checklist and audit tables. `init_db()` remains as a
      defensive startup path; the migration can also build a fresh database.

### P4 - Evaluation
- [x] A hand-labelled gold set of **26** briefs across software, design,
      marketing, content, event, research, consulting and construction.
- [x] An evaluation harness and CLI (`--mode fallback|llm|both`) measuring
      explicit-item recall, quote-found rate and questions per brief.
- [x] The same harness runs as a regression gate in pytest.
- [x] Results are reported below with methodology and limitations.

---

## 3. Evaluation (P4)

Command (inside the backend container):

```bash
python scripts/run_eval.py --mode fallback
```

The machine-readable gold set and full run output are
[`backend/eval/gold_set.json`](../backend/eval/gold_set.json) and
[`docs/ROUND2_EVAL.md`](ROUND2_EVAL.md).

Result on the 26-sample gold set:

| Metric | Result |
|--------|--------|
| Overall explicit-item recall | **100.0%** (157/157 expected items) |
| Dates | 100.0% (26/26) |
| Budgets | 100.0% (25/25) |
| Roles | 100.0% (26/26) |
| Deliverables | 100.0% (80/80) |
| Quote-found rate | **100.0%** (216/216 non-empty quotes appear verbatim in the source) |
| Questions per brief | min 3, max 4, average 3.04 |

**Method.** Each gold sample has expected dates, budgets, roles and deliverables
labelled from the text. A match is a normalised substring match against the
analysis output (timeline/budget/stakeholder sections, deliverables and scope).
Quote-found is stricter: every non-empty section or deliverable `source_quote`
must appear verbatim (whitespace-insensitive) in the source request.

**Limitations (important).** This is a small, synthetic, fallback-only
evaluation. The labels target the fields the rule-based analyzer explicitly
supports (currency amounts, regex-recognisable dates, allowlisted roles and
sentence-level deliverable verbs/nouns). It is **not** a claim of general
natural-language understanding, and it does not measure the OpenAI path, which
was not runnable for this submission. The value of the harness is
reproducibility and a regression gate; a real evaluation needs independently
written client requests and inter-annotator agreement.

---

## 4. Technical / implementation details

### Stack
| Layer | Choice |
|-------|--------|
| Frontend | React 18 + TypeScript + Vite + Tailwind CSS |
| State | React Context (Auth, Projects) |
| Backend | FastAPI + Pydantic v2 |
| DB | PostgreSQL 15 + SQLAlchemy 2.0 async (`asyncpg`); SQLite (`aiosqlite`) in tests |
| Auth | JWT (HS256) + bcrypt |
| AI | OpenAI `gpt-4o-mini` code path + deterministic rule-based fallback |
| Deploy | Docker Compose locally; Render blueprint for public hosting |

### Architecture diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT (Browser)                               │
│  ┌──────────────────────────┐         ┌────────────────────────────────┐   │
│  │  Owner App (React SPA)   │         │  Client Portal (/public/:token)│   │
│  │  • Dashboard / Projects  │         │  • Read questions              │   │
│  │  • Create / Analyze      │         │  • Submit answers              │   │
│  │  • Edit Brief / Checklist│         │  • No auth required            │   │
│  │  • Export (PDF/DOCX/MD)  │         └──────────────┬─────────────────┘   │
│  └──────────────┬───────────┘                        │                     │
│                 │ HTTPS / relative /api/v1           │ HTTPS               │
└─────────────────┼────────────────────────────────────┼─────────────────────┘
                  │                                    │
        ┌─────────┴─────────┐              ┌───────────┴───────────┐
        │   NGINX (Frontend) │              │   NGINX (Frontend)    │
        │   • Serves SPA     │              │   • Serves Portal SPA │
        │   • /api/v1/* →    │              │   • /public/* →       │
        │     Backend        │              │     Backend           │
        │   • /public/* →    │              │   • X-Robots-Tag:     │
        │     Backend +      │              │     noindex, nofollow │
        │     noindex header │              │   • robots.txt Disallow│
        └─────────┬─────────┘              └───────────┬───────────┘
                  │                                    │
                  │         ┌──────────────────────────┘
                  │         │
                  ▼         ▼
        ┌─────────────────────────────────────────────────────────────┐
        │                    FASTAPI BACKEND (uvicorn)                │
        │  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐  │
        │  │  Auth Routes │  │ Project Rtes │  │   Public Routes  │  │
        │  │  • register  │  │  • CRUD      │  │  • GET /public/  │  │
        │  │  • login     │  │  • analyze   │  │    {token}       │  │
        │  │  • JWT       │  │  • share     │  │  • PATCH /public/│  │
        │  │  • rate lim  │  │  • checklist │  │    {token}/q/{id}│  │
        │  └──────┬───────┘  │  • stats     │  │  • rate lim      │  │
        │         │         │  • export    │  │  • audit log     │  │
        │         │         └──────┬───────┘  └────────┬─────────┘  │
        │         │                │                   │            │
        │         ▼                ▼                   ▼            │
        │  ┌─────────────────────────────────────────────────────┐  │
        │  │              SERVICES LAYER                         │  │
        │  │  • AuthService       • ProjectService               │  │
        │  │  • AIAnalyzer        • AuditService                 │  │
        │  │  • FileProcessor     • EvalHarness                  │  │
        │  └──────────────────────┬──────────────────────────────┘  │
        │                         │                                 │
        │         ┌───────────────┼───────────────┐                 │
        │         ▼               ▼               ▼                 │
        │  ┌────────────┐  ┌────────────┐  ┌──────────────┐        │
        │  │ PostgreSQL │  │  Uploads   │  │  OpenAI API  │        │
        │  │  (asyncpg) │  │  (local/   │  │  (optional;  │        │
        │  │  users,    │  │   volume)  │  │   gpt-4o-    │        │
        │  │  projects, │  │  source    │  │   mini)      │        │
        │  │  briefs,   │  │  files     │  │  AI_MODE=    │        │
        │  │  clarif.,  │  │            │  │  fallback    │        │
        │  │  audits    │  │            │  │              │        │
        │  └────────────┘  └────────────┘  └──────────────┘        │
        └─────────────────────────────────────────────────────────────┘
```

**Key flows**
1. **Owner flow:** SPA → `/api/v1/projects` → `analyze` (AIAnalyzer) → `share` (creates token) → `export`
2. **Client flow:** `/public/:token` (no auth) → `/api/v1/public/{token}` → answer question → audited
3. **Re-analysis:** Preserves answered/user questions; replaces only unresolved AI questions
4. **Checklist:** Debounced `PATCH /brief/checklist` → `Brief.checklist` JSON → survives regeneration

### Notable implementation decisions
- **Grounded analysis.** The analyzer forbids inventing facts, requires
  `<To be confirmed>` for unknowns, and verifies every stored quote against the
  source. The fallback emits only contiguous source sentences as section quotes
  (it previously joined extracted tokens with commas, which was not a real
  quote; that is fixed).
- **Graceful degradation.** OpenAI failures (quota, bad key, model access) are
  caught and turned into a rule-based analysis with a user-visible explanation,
  instead of a 500 error. `AI_MODE=fallback` skips the failed call entirely.
- **Idempotent schema upgrades.** Startup `init_db()` runs `create_all()` then
  `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` for columns added after the first
  release. Alembic `001 -> 002` is a reproducible alternative for a fresh
  database; existing `init_db()` databases can be baselined with
  `alembic stamp 001` and then upgraded.
- **Provenance-aware clarifications.** `Clarification.source` (`ai` / `user`)
  plus resolved-state checks make re-analysis safe.
- **Public/private split.** Magic-link routes live in `api/routes/public.py`
  and never require a JWT. Tokens use `secrets.token_urlsafe(32)` (43 chars),
  expire after 30 days, can be rotated, and can be revoked. Invalid, revoked and
  expired tokens all return the same `404` detail. Public answers are scoped to
  the token's project, capped at 5,000 characters, rate-limited and audited with
  the project id.
- **No-index portal.** API responses under `/api/v1/public` send
  `X-Robots-Tag: noindex, nofollow`; the SPA route sets a `noindex` meta tag;
  nginx adds the header for `/public/`; `robots.txt` disallows `/public/`.
- **Security hardening.** Production refuses to boot without a strong
  `SECRET_KEY`; uploads are size-capped and extension-allowlisted; CORS is an
  explicit allowlist; responses set CSP, HSTS (prod), X-Frame-Options,
  X-Content-Type-Options, Referrer-Policy and Permissions-Policy. Rate limits,
  password policy and audit retention come from settings.
- **Reverse-proxy aware.** Uvicorn runs with `--proxy-headers`, and the
  frontend calls the API through relative `/api/v1`.

### Data model (key tables)
- `users` - account, role, hashed password.
- `projects` - source request, type, status, `analysis_data` JSON,
  `share_token`, expiry, client fields.
- `briefs` - versioned structured brief, JSON sections, `section_statuses`,
  `checklist`, `is_final`.
- `clarifications` - question, category, priority, `source`, answer,
  `answered_by`, `is_resolved`.
- `audit_logs` - append-only record of sensitive actions, with a configurable
  retention purge.

### Data lifecycle (reconciling the Round 1 plan)
The Round 1 plan said "no data stored". The shipped app **does** store project
text, briefs, questions, answers and audit events in PostgreSQL so the workflow
can persist. The owner can delete a project, which also deletes its uploaded
source file. Audit rows are purged after the configured retention period.
Client text is **not** sent to OpenAI in the demo (`AI_MODE=fallback`); if the
LLM path is enabled, the request text is sent to OpenAI under its API terms.
There is no automated GDPR export/erasure workflow yet (see limitations).

### Tests
- Backend pytest: **23 passed** in Docker (`python -m pytest -q`), including
  the gold-set evaluation gate.
- `npx tsc --noEmit` passes with **0 TypeScript errors**; `npm run build`
  succeeds (Vite warns that the main chunk is ~502 kB, not an error).
- `scripts/smoke_round2.py` exercises the live API end-to-end: health,
  admin self-registration blocked, register, login, account-wide stats, create,
  analyze, brief creation, share, public read (minimal payload), public answer,
  checklist persistence, re-analysis preserving answers, revoke behaving like
  an unknown token, and delete.

---

## 5. Changes vs the original (Round 1) plan

| Original plan | What we actually built / changed | Why |
|---------------|----------------------------------|-----|
| Live AI analysis only | OpenAI code path **plus** deterministic rule-based fallback; demo runs fallback | The available key had no credits; the demo must still work |
| `gpt-4-turbo`, temp 0.3 | `gpt-4o-mini`, temp 0.2 | Cheaper/faster; better JSON adherence |
| Separate "Questions" and "Client Q&A" tabs | One unified question list | Two lists drifted out of sync |
| Client portal "coming in Round 2" | Real magic-link portal with expiry, rotation, revocation, scoping and noindex | Judges must be able to test without accounts; the portal must be safe to expose |
| Auto-finalize when all questions answered | Explicit "Finalize Brief" action | Auto-finalizing hid unanswered edits and felt destructive |
| Checklist stored in component state | Persisted in `Brief.checklist` with a server endpoint | Ticks were lost on reload and across devices |
| "No data stored" | Project text, briefs, Q&A and audit events persist in PostgreSQL; owner deletion and audit retention are implemented | The workflow requires persistence; the plan claim was wrong and is corrected here |
| "Immutable" audit trail, Prometheus/Grafana, CI, GDPR purge | Accurate scope: append-only DB audit log, no monitoring stack, no CI workflow, no automated GDPR purge | Removed unbuilt claims rather than pretend |
| Unverified market/survey figures (e.g. "agency survey n=147", "pilot interviews 12") in Round 1 | Not repeated as measured facts; Round 2 reports only the reproducible 26-sample evaluation | Honesty: those figures were planning assumptions, not a controlled study |
| References: Quattrocchi 2026 volume/issue, Talha, Bell, Ullrich, Böttcher | Verified and corrected: Quattrocchi vol. 52 no. 5 (May 2026); Talha 37(8) e70041; Bell 29(6) 1039-1058; Ullrich RE 2025 pp. 257-266; Böttcher RE 2026 pp. 566-570 | The earlier metadata and one "interview simulation" description were inaccurate |

---

## 6. Team member contributions

| Member | Role | Key contributions (Round 2) |
|--------|------|-----------------------------|
| Guhan | Full-stack lead | Backend architecture (FastAPI, SQLAlchemy, Alembic), auth & audit systems, AI analyzer (rule-based fallback + OpenAI path), evaluation harness, Docker/Render deployment, portal hardening, migration consolidation, test suite expansion |
| *(Solo project)* | — | All design, implementation, documentation, and submission materials completed by the single team member |

> The project is a solo entry; the table above reflects the single contributor's work across all areas.

---

## 7. User testing & structured feedback

**Structured evaluation (automated, reproducible):**
- **Gold set:** 26 hand-labelled briefs covering 8 project types (software, design, marketing, content, event, research, consulting, construction).
- **Harness:** `backend/app/services/eval_harness.py` measures explicit-item recall (dates, budgets, roles, deliverables), quote-found rate, and questions-per-brief.
- **Results (fallback mode):** 100% overall recall (157/157), 100% quote-found (216/216), 3–4 questions per brief (avg 3.04).
- **Gate:** `backend/tests/test_eval_gold_set.py` runs the harness in CI/local test suite; failures block merges.

**Live smoke test:** `scripts/smoke_round2.py` exercises the full API flow end-to-end (register → analyze → share → public answer → checklist persist → re-analysis → revoke → delete); all 24 checks pass against the running stack.

**Real user testing:** Not yet conducted. The evaluation above is a synthetic, fallback-only regression baseline. Round 3 will include independent client requests with inter-annotator agreement.

---

## 8. Known limitations (stated honestly)

- The demo URL is a **temporary Cloudflare quick tunnel**; it dies if the
  machine or process stops. The Render blueprint is the path to a permanent
  link, but creating the Render account/services is an operator step.
- Render's **free PostgreSQL expires after 30 days** (14-day grace), and free
  web services sleep after 15 minutes. Use a paid database or an external
  Postgres such as Neon for a long judging window; uploaded files are lost on
  Render redeploys because the filesystem is ephemeral.
- The **OpenAI path is not demonstrated**; only the rule-based fallback was
  runnable. The prompt hardening (few-shot examples, injection defence,
  untrusted-data delimiters) is code-level and not empirically evaluated here.
- The gold set is small and synthetic and targets the fallback's supported
  fields. **100% recall is not evidence of general NLU quality.**
- Audit logs are append-only rows in PostgreSQL, **not cryptographically
  tamper-proof**, and the retention purge is time-based.
- No email delivery: "Share with client" produces a copyable link/template.
- No CI workflow, no metrics/tracing stack, no automated backups, no real-time
  multi-user collaboration, no Jira/Linear sync.
- Public portal tokens are bearer links: anyone with the URL can answer
  questions until the owner revokes or rotates the token.

---

## 9. Three major Round 3 improvements

1. **Memory-aware, zero-credit elicitation.**
   Learn from a team's past projects which questions actually changed a brief,
   rank them, and reuse confirmed answers. Add a small local model / embedding
   index (e.g. quantised open-weights model) so analysis works offline with no
   API credits, and evaluate it on independently written, real client requests
   with inter-annotator agreement.

2. **Real-time collaboration and task sync.**
   Server-side brief editing with optimistic concurrency and conflict handling,
   presence/comment threads (WebSocket/SSE), and one-click two-way sync of a
   finalized brief into Jira/Linear/Notion so the checklist becomes tracked
   work.

3. **Production hardening, observability and compliance.**
   One-click infrastructure-as-code with HTTPS, automated backups and durable
   object storage for uploads; OpenTelemetry metrics/traces; a real CI/CD
   pipeline (`tsc`, pytest, dependency/container scanning); and a documented
   data lifecycle with automated export/erasure, role-based admin controls and
   verifiable audit retention.

---

## 10. How to run locally

```bash
git clone https://github.com/Guhan05/BriefReady.git
cd BriefReady
cp .env.example .env        # optional: add OPENAI_API_KEY; default is fallback
docker compose up -d --build
# Frontend: http://localhost:3000
# API:      http://localhost:8000  (docs at /docs when DEBUG=true)
```

Seed the demo project and print a no-sign-in portal link:

```bash
docker compose exec backend python scripts/seed_demo.py
```

Backend tests and evaluation:

```bash
docker compose exec backend python -m pytest -q
docker compose exec backend python scripts/run_eval.py --mode fallback
```
