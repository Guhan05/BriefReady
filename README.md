# BriefReady - Project Brief Clarification Platform

> Transform vague project requests into clear, actionable briefs with AI-powered analysis.

## 🎯 Problem Statement

Agencies and freelancers waste countless hours clarifying vague client requests. Clients often provide incomplete briefs like *"We need a website like Apple but for our bakery"* - leaving critical details (scope, timeline, budget, technical requirements) undefined. This leads to scope creep, timeline delays, budget overruns, and frustrated clients.

**BriefReady solves this by:**
1. **Analyzing** vague requests with AI to detect project type, extract known information, and identify gaps
2. **Generating** targeted clarification questions prioritized by importance
3. **Building** structured briefs that evolve as questions are answered
4. **Tracking** progress from vague request → clear brief → project ready

## 👥 Target Users

- **Primary**: Agencies & Freelancers receiving client project requests
- **Secondary**: Internal project managers managing stakeholder requests
- **Future**: Clients who want to write better briefs

## 🚀 Key Features

### Round 1 (MVP) - Core Analysis Engine
- ✅ Project creation from text or file upload (PDF, DOCX, TXT, MD)
- ✅ AI-powered request analysis (project type, confidence, detected sections)
- ✅ Missing information identification with importance scoring
- ✅ Targeted clarification question generation (prioritized)
- ✅ Clarification tracking (unresolved → resolved)
- ✅ Structured brief generation with versioning
- ✅ Progress tracking (completion percentage)
- ✅ User authentication (JWT)

### Round 2 - Collaboration & Polish
- ✅ Client portal (magic link) for answering questions - no sign-in required
- ✅ Single unified question list with answered/unanswered states
- ✅ Brief editing with section status tracking (confirmed / unclear / missing)
- ✅ Export to PDF, DOCX, Markdown, JSON
- ✅ Persistent task checklist derived from deliverables & requirements
- ✅ Per-deliverable source citations (traceability to the client request)
- ✅ Explicit finalize step (no silent auto-finalization)
- 📋 Project templates by type
- 📋 Team/workspace management
- 📋 Email notifications

### Round 3 - Intelligence & Integrations
- 🤖 Smart brief templates from historical data
- 🤖 Auto-suggest answers based on similar projects
- 🔗 Integrations (Slack, Notion, Jira, Linear, Asana)
- 📊 Analytics dashboard (conversion rates, time saved)
- 🎨 Custom branding for agencies
- 🌐 Multi-language support

## 🏗️ Technical Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   Frontend      │     │   Backend       │     │   Database      │
│   (React + TS)  │◄───►│   (FastAPI)     │◄───►│   (PostgreSQL)  │
│   - Vite        │     │   - SQLAlchemy  │     │   - AsyncPG     │
│   - Tailwind    │     │   - Pydantic    │     │   - Alembic     │
│   - Context     │     │   - OpenAI      │     │                 │
└─────────────────┘     └─────────────────┘     └─────────────────┘
                              │
                              ▼
                        ┌─────────────────┐
                        │   AI Services   │
                        │ gpt-4o-mini +   │
                        │ rule-based NLP  │
                        └─────────────────┘
```

### Tech Stack

| Layer | Technology | Reason |
|-------|------------|--------|
| **Frontend** | React 18 + TypeScript | Type safety, ecosystem, performance |
| **Build** | Vite | Fast HMR, optimized builds |
| **Styling** | Tailwind CSS | Rapid UI development, consistent design |
| **State** | React Context | Simple, built-in, no extra runtime |
| **Forms** | React Hook Form + Zod | Performant, schema validation |
| **Backend** | FastAPI | Async, auto-docs, Pydantic integration |
| **Database** | PostgreSQL + SQLAlchemy 2.0 | Reliable, async support, migrations |
| **Auth** | JWT (HS256) + bcrypt | Stateless, secure |
| **AI** | OpenAI `gpt-4o-mini` + rule-based fallback | Cost-effective; degrades gracefully without API credits |
| **Deploy** | Docker + Docker Compose | Consistent environments |

### Most Challenging Technical Aspect

**AI Prompt Engineering for Structured Output**: Getting consistent, well-structured JSON from LLMs for brief analysis requires careful prompt design, few-shot examples, and response validation. We address this with:
- Strict JSON schema in prompts
- Pydantic models for validation
- Source-quote verification (hallucinated quotes are dropped)
- A deterministic rule-based NLP fallback when the LLM is unavailable
- Confidence scoring for each extracted section
- Iterative refinement as clarifications are answered

## 📁 Project Structure

```
BriefReady/
├── backend/
│   ├── app/
│   │   ├── api/routes/        # API endpoints (auth, projects, public)
│   │   ├── core/              # Configuration
│   │   ├── db/                # Database setup
│   │   ├── models/            # SQLAlchemy models
│   │   ├── schemas/           # Pydantic schemas
│   │   ├── services/          # Business logic (AI, files, auth)
│   │   └── main.py            # FastAPI app
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/        # Reusable UI components
│   │   ├── context/           # React context (Auth, Projects)
│   │   ├── hooks/             # Custom hooks
│   │   ├── pages/             # Page components
│   │   ├── services/          # API client
│   │   ├── types/             # TypeScript types
│   │   ├── lib/               # Utilities
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── package.json
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   ├── Dockerfile
│   └── nginx.conf
├── docker-compose.yml
└── README.md
```

## 🚀 Getting Started

### Prerequisites
- Docker & Docker Compose
- OpenAI API key (**optional**; without one the app runs the deterministic rule-based analyzer with `AI_MODE=fallback`)

### Quick Start

```bash
# Clone and navigate
cd BriefReady

# Configure environment
cp .env.example .env
# Optional: add OPENAI_API_KEY and set AI_MODE=auto to use the LLM path

# Start all services
docker-compose up -d

# Access:
# Frontend: http://localhost:3000
# Backend API: http://localhost:8000
# API Docs: http://localhost:8000/docs (only when DEBUG=true)
```

### Development Mode

```bash
# Backend
cd backend
python -m venv venv
source venv/bin/activate  # or venv\Scripts\activate on Windows
pip install -r requirements.txt
cp .env.example .env
# Edit .env
uvicorn app.main:app --reload

# Frontend (in new terminal)
cd frontend
npm install
npm run dev
```

## 📊 API Documentation

Once running, visit:
- **Swagger UI**: http://localhost:8000/docs
- **ReDoc**: http://localhost:8000/redoc

### Key Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/auth/register` | Register new user |
| POST | `/api/v1/auth/login` | Login & get JWT |
| GET | `/api/v1/auth/me` | Get current user |
| POST | `/api/v1/projects` | Create project (with optional file) |
| GET | `/api/v1/projects` | List user's projects |
| GET | `/api/v1/projects/{id}` | Get project with analysis |
| POST | `/api/v1/projects/{id}/analyze` | Run AI analysis |
| POST | `/api/v1/projects/{id}/clarifications` | Add clarification question |
| PATCH | `/api/v1/projects/{id}/clarifications/{cid}` | Answer clarification |
| POST | `/api/v1/projects/{id}/regenerate-brief` | Regenerate brief with answers |
| PATCH | `/api/v1/projects/{id}/brief` | Save brief edits / finalize |
| POST | `/api/v1/projects/{id}/export` | Export brief (pdf/docx/md/json) |
| POST | `/api/v1/projects/{id}/share` | Create/rotate a client magic-link token |
| DELETE | `/api/v1/projects/{id}/share` | Revoke a client magic-link token |
| PATCH | `/api/v1/projects/{id}/brief/checklist` | Persist checklist ticks |
| GET | `/api/v1/projects/stats` | Account-wide dashboard aggregates |
| GET | `/api/v1/public/{token}` | Public questions (no auth) |
| PATCH | `/api/v1/public/{token}/questions/{cid}` | Client answers a question (no auth) |

## 🎨 UI/UX Highlights

- **Clean, professional design** with Tailwind CSS
- **Responsive** - works on desktop, tablet, mobile
- **Accessible** - semantic HTML, ARIA labels, keyboard navigation
- **Dark mode:** not implemented yet (planned for a later round)
- **Progressive disclosure** - complexity hidden until needed
- **Visual confidence indicators** for AI-generated content

## 🔒 Security

### Authentication & Authorization
- **JWT (HS256)** with 7-day expiry, refresh token rotation ready
- **bcrypt** password hashing (cost factor 12)
- **Rate limiting** on auth endpoints (login: 10/min, register: 5/min) and the public portal (`RATE_LIMIT_PUBLIC`, default 30/min)
- **Password policy**: 12+ chars, uppercase, lowercase, number, special char (configurable)

### Client portal
- **Bearer token**: `secrets.token_urlsafe(32)`, 30-day expiry, rotate and revoke endpoints
- **Scoped**: answers can only touch questions belonging to the token's project
- **Uniform 404** for invalid, expired and revoked tokens
- **No-index**: `X-Robots-Tag` on public API responses, a `noindex` meta tag, nginx header and `robots.txt`
- **Audited**: public answers are recorded with the project id; 5,000-character answer cap

### API Security
- **Pydantic validation** on all inputs (prevents injection)
- **SQLAlchemy ORM** (prevents SQL injection)
- **CORS** restricted to configured origins
- **Security headers**: CSP, HSTS, X-Frame-Options, X-Content-Type-Options

### File Upload Security
- **Allowlist**: Only PDF, DOCX, TXT, MD
- **Size limit**: 10MB max
- **Sanitized filenames**: UUID-based storage names
- **Type validation**: Server-side extension + content checking

### Audit Logging
- **Append-only audit log** for sensitive actions (database-backed; not cryptographically immutable)
- **Tracked events**: Auth, project CRUD, clarifications, brief generation
- **Details captured**: User, IP, user-agent, request ID, success/failure
- **Retention**: Configurable (default 365 days)

### Infrastructure Security
- **Non-root containers** (UID 1000/999)
- **Read-only root filesystem** for backend
- **Secrets via environment variables** (never in code)
- **HTTPS enforcement** in production
- **Dependency scanning**: optional manual runs of `pip-audit`, `safety`, `bandit` (no CI workflow is configured)

### Running Security Checks

```bash
# Backend vulnerability scan
cd backend
pip install pip-audit safety bandit
pip-audit -r requirements.txt
safety check -r requirements.txt
bandit -r app/

# Or use the script
python scripts/security_check.py

# Pre-commit hooks
pip install pre-commit
pre-commit install
pre-commit run --all-files
```

### Security Headers Applied

| Header | Value |
|--------|-------|
| Content-Security-Policy | Restrictive policy allowing self + required CDNs |
| Strict-Transport-Security | max-age=31536000; includeSubDomains (prod only) |
| X-Content-Type-Options | nosniff |
| X-Frame-Options | DENY |
| X-XSS-Protection | 1; mode=block |
| Referrer-Policy | strict-origin-when-cross-origin |
| Permissions-Policy | geolocation=(), microphone=(), camera=() |

## 🔮 Future Scope

1. **Marketplace**: Share/sell brief templates
2. **AI Brief Writer**: Full brief generation from minimal input
3. **Client Portal**: White-labeled client-facing interface
4. **Integrations**: Slack, Notion, Jira, Linear, Asana, GitHub
5. **Analytics**: Team performance, client satisfaction, conversion metrics
6. **Multi-tenancy**: Agency sub-accounts with branding
7. **Workflow Automation**: Auto-create tasks in PM tools from briefs

## 🏆 Competition Submission Details

### Team: **BriefBuilders**
- **Members**: [Your Name], [Teammate 1], [Teammate 2]
- **Roles**: Full-stack Developer, AI/ML Engineer, UX Designer

### Development Plan

| Round | Timeline | Deliverables |
|-------|----------|--------------|
| **Round 1** | Weeks 1-3 | Core MVP: Auth, Projects, AI Analysis, Clarifications, Brief Generation |
| **Round 2** | Weeks 4-6 | Collaboration, Client Portal, Export, Traceability, Evaluation (templates deferred) |
| **Round 3** | Weeks 7-9 | Integrations, Analytics, Smart Templates, Marketplace Prep |

### Expected Impact (targets, not measured results)

- **Time savings:** target 60-80% reduction in brief clarification time (to be
  validated with real users).
- **Quality:** target 90%+ client satisfaction on brief clarity (to be
  validated).
- **Revenue:** faster project kickoff could increase billable hours.
- **Scale:** target 3x more concurrent projects per PM.

## 🧪 Testing and evaluation

```bash
# Backend regression suite (in-memory SQLite; 23 tests)
docker compose exec backend python -m pytest -q

# Reproducible analysis evaluation (26 labelled samples)
docker compose exec backend python scripts/run_eval.py --mode fallback

# Live end-to-end API smoke test
docker compose exec backend python scripts/smoke_round2.py

# TypeScript
cd frontend && npx tsc --noEmit
```

The evaluation gold set is `backend/eval/gold_set.json`; the harness is
`backend/app/services/eval_harness.py`. The fallback run currently reports
100% explicit-item recall and 100% quote-found on that small synthetic set.
That is a regression baseline, **not** a claim of general NLU quality (see
`docs/ROUND2_SUBMISSION.md` for the limitations).

## 📄 License

MIT License - feel free to use for learning or commercial projects.

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

**Built with ❤️ for the hackathon by Team BriefBuilders**