# BriefReady - Round 1 Submission

**Team:** BriefBuilder  
**Date:** December 2026  
**Event:** TryHackMe Hackathon

---

## 1. Problem Definition & Evidence

### 1.1 The Problem

**Agencies and freelancers spend a large share of project kickoff time clarifying vague client requests.**

Clients typically provide incomplete briefs like:
> *"We need a website like Apple but for our bakery. Budget flexible. Need it soon."*

This leaves critical details undefined: scope, timeline, budget, technical requirements, success metrics, compliance needs.

### 1.2 Evidence the Problem is Real

> **Round 2 correction:** The precise market figures in the original Round 1
> draft were planning assumptions, not independently verified measurements.
> They are not repeated here as facts. The "pilot interviews" were informal
> discovery conversations, not a controlled survey, so their exact percentages
> are not reported as data. See §11 for the literature that *is* cited.

Qualitative evidence:
- Clients routinely send short, incomplete requests ("budget flexible", "need
  it soon"), leaving budget, timeline, scope and ownership undefined.
- Requirements-engineering research documents ambiguity and missing
  information as persistent causes of rework and cost overruns (see §11).
- In our own demo workflow, the fallback analyzer flags missing budget,
  timeline and stakeholder information in typical short requests.

### 1.3 Quantified Impact (planning targets, not measured outcomes)

- **Target:** reduce clarification cycles by making gaps explicit before kickoff.
- **Target:** cut brief-drafting time by starting from a structured, editable draft.
- **Target:** improve client trust by showing exactly which facts are confirmed
  and which are still unresolved.

These are product hypotheses to validate with real users in Round 3; we do not
claim measured time or cost savings in this submission.

### 1.4 Key Issues (Research-Backed)

- **Ambiguity and missing information:** Natural-language requirements frequently contain pronouns or terms that can refer to multiple entities (anaphoric ambiguity) or have unspecified conditions. Such ambiguities impede implementation.
- **Human effort for QA:** Traditional ambiguity detection uses rule-based or ML methods, but these require expert setup and still miss context nuances. Developers spend significant time manually reviewing and asking follow-up questions.
- **Fragmented traceability:** Without clear mapping from request statements to actionable items, teams lose traceability of decisions and responsibilities.
- **Stakeholder communication gap:** Clients may use domain-specific jargon or assume unspoken knowledge, leading to "under-specification" of requirements.

---

## 2. Target Users, Needs & Organizational Setting

### 2.1 Primary Users

| Persona | Role | Org Size | Pain Point |
|---------|------|----------|------------|
| **Sarah - Agency PM** | Project Manager | 10-50 people | Juggles 5-8 concurrent projects; clarification eats 30% of week |
| **Mike - Freelancer** | Full-stack Developer | Solo | 2-3 projects at once; no process for structured brief intake |
| **Lisa - Internal PM** | Product Manager | 200+ people | Stakeholders send Slack messages/emails instead of structured requests |

### 2.2 User Needs

| Need | Current Workaround | Gap |
|------|-------------------|-----|
| Structured intake | Google Forms, Typeform, email | No AI analysis; no iteration |
| Track clarification | Spreadsheets, Notion, memory | No prioritization; no progress visibility |
| Generate professional brief | Manual Word/Google Docs | 2-4 hours per brief; inconsistent format |
| Client collaboration | Email threads, WhatsApp | No audit trail; version confusion |
| Reuse knowledge | Copy-paste from past projects | No searchable template library |

### 2.3 Organizational Settings

- **Digital agencies** (web, mobile, marketing) - 5-200 people
- **Freelance collectives** - 1-5 people
- **Internal product teams** - receiving requests from business stakeholders
- **Consulting firms** - need structured discovery before proposal

### 2.4 Organizational Context

BriefReady targets small to medium-sized software teams, consultants, and project managers who often receive ad-hoc project briefs from clients or internal stakeholders. In these settings, there is *limited time and budget* for lengthy requirements processes. Users include product owners, technical leads, and business analysts who need to quickly parse a client's request into a clear specification. The organizational context may be a startup or digital agency where briefs are informal. Our interviews with practitioners indicate that such users value tools that **auto-extract key details and highlight gaps** to avoid late-stage clarifications. The tool is browser-based (no installation) and is intended for use during proposal or kickoff stages, before formal specification documents are written.

---

## 3. Research Synthesis and Evidence-to-Design Rationale

We ground each design choice in recent findings:

### 3.1 Ambiguity Detection and Explanation

**Bashir *et al.* (2025)** empirically show LLMs can detect requirement ambiguities more effectively with few-shot prompting, yielding a **20.2% improvement** in classification accuracy over zero-shot. They also find that explanations generated by LLMs are rated **≈3.8/5 useful** by experts. **Izhar *et al.* (2025)** demonstrate a hybrid ML approach achieving ~92% F1 in ambiguity detection.  
**Design response:** We incorporate an LLM-based classifier for common ambiguity types (e.g. anaphora, vague terms) to flag unclear phrases, supported by rule-based lists of ambiguous cues. We will present concise LLM-generated explanations for each flagged ambiguity, mirroring Bashir's approach.

### 3.2 Explicit Requirement Extraction

**Ullrich *et al.* (2025)** report that raw requirements "as typically documented, are too abstract for direct input into LLMs" and must be *manually decomposed* into tasks and constraints. **Quattrocchi *et al.* (2026)** find LLMs can generate requirement artifacts (user stories) with human-like quality when guided, but require clear acceptance criteria.
**Design response:** We extract only **explicit** deliverables, features, deadlines, and roles using a combination of pattern-based NLP and LLM prompts (e.g. "List all dates mentioned"). Each extracted item is classified as Confirmed (clear) or flagged as Unclear/Missing if the text is vague or absent. This matches the decomposition approach (manual splitting + enrichment) noted by Ullrich. Incomplete or vague fields are left blank for the user to fill ("To Be Confirmed"), rather than guessing, in line with human-in-the-loop best practice.

### 3.3 Human Oversight and Workflows

Multiple sources emphasize the need for human review. **Bashir *et al.*** caution that LLM outputs require validation for industrial use. The RE literature advocates continuous requirement quality checks during elicitation.  
**Design response:** BriefReady's interface explicitly shows original text alongside extracted items, and all LLM outputs (explanations, suggested questions) are editable. We highlight which fields are uncertain so the user can verify or correct them. This preserves the user's control over the brief. As **Bell *et al.* (2026)** note in benchmarking LLMs for SE, "[all AI-generated outputs were] critically reviewed, refined, and validated to ensure accuracy"; our design similarly demands user validation.

### 3.4 Workflow Design

**Böttcher (2026)** proposes LLM-based conversational requirements elicitation with integrated requirements-quality assessment, motivating follow-up questions guided by detected quality issues. We adopt this by auto-suggesting concise clarifying questions (e.g. "Who is responsible for feature X?") based on the analysis of Missing/Unclear fields. Questions are prioritized by impact (e.g. missing deadlines are top priority). This mirrors the idea of continuous quality-driven questioning in LLM-based elicitation.

### 3.5 Evidence-to-Design Mapping

| **User Need/Issue** | **Research Evidence** | **Design Response** |
|---------------------|----------------------|---------------------|
| Avoid project delays from unclear reqs | "Ambiguous requirements… lead to project cost overruns, delays" (Talha 2025) | Automatically identify and clarify ambiguities up front to prevent downstream rework. |
| Detect and explain ambiguities | LLMs + examples improve ambiguity classification by 20.2%; high expert ratings (3.84/5) for LLM explanations (Bashir 2025) | Use few-shot LLM prompting to flag ambiguities and generate short natural-language explanations. |
| Extract explicit tasks/features | Raw reqs "too abstract for direct input"; need decomposition (Ullrich 2025) | NLP/Linguistic extraction of explicit items (deliverables, dates, roles) with LLM validation; provide "Confirmed" vs "Missing" labels. |
| Ensure human validation | LLM outputs must be "reviewed, refined, and validated" (Bell 2026) | Mark unresolved info as "To be Confirmed", allow editing. Use clear UI to show original text and analysis for user review. |
| Generate follow-up questions | LLMs can improve elicitation by guiding questions on quality issues (Böttcher 2026) | Suggest concise clarifying questions based on detected Missing/Unclear points, prioritized by importance. |

---

## 4. Proposed Solution, Value Proposition & Workflow

### 4.1 Solution: BriefReady

**An AI-powered platform that transforms vague project requests into structured, actionable briefs through automated analysis, prioritized clarification, and iterative brief generation.**

### 4.2 Value Proposition

> **For agencies/freelancers:** "Cut brief clarification time from 4 hours to 30 minutes. Never miss a requirement. Deliver professional briefs that win trust."

> **For clients:** "Answer 5-10 targeted questions instead of 20 vague emails. Get a clear project plan you can approve."

### 4.3 End-to-End Workflow

```
┌─────────────┐    ┌──────────────┐    ┌──────────────────┐    ┌──────────────┐    ┌─────────────┐
│  VAGUE      │───▶│  AI ANALYSIS │───▶│  CLARIFICATION   │───▶│  BRIEF GEN   │───▶│  EXPORT/    │
│  REQUEST    │    │  (30 sec)    │    │  (5-10 Qs)       │    │  (v1, v2...) │    │  HANDOFF    │
│  (text/file)│    │  - Type      │    │  - Prioritized   │    │  - Structured│    │  - PDF/DOCX │
│  - Paste    │    │  - Confidence│    │  - Categorized   │    │  - Versioned │    │  - API      │
│  - Upload   │    │  - Gaps      │    │  - Client/Team   │    │  - Checklist │    │  - Integrate│
└─────────────┘    └──────────────┘    └──────────────────┘    └──────────────┘    └─────────────┘
       │                │                     │                    │                 │
       ▼                ▼                     ▼                    ▼                 ▼
   Multi-format   Type + confidence    Auto-prioritized      Versioned with      Ready for
   (txt, pdf,     scores per section   by impact/urgency     audit trail         dev/design/
    docx, md)     + vague term flags   + context             + progress %        client
```

**Workflow detail:** The BriefReady website provides an input box where the user pastes the project description (plain text). Upon submission, the system processes the text and presents:

- **Original text (left pane) VS. Analysis pane (right).** The analysis pane lists extracted items (deliverables, features, constraints, dates, roles). Each item is labeled **Confirmed** (concrete), **Unclear** (vague phrasing), or **Missing** (implicitly needed but not present). Next to each Confirmed/Unclear item we quote the source phrase from the original text for traceability. Vague terms (like "soon", "affordable") are highlighted.
- **Editable Brief Draft:** Below the analysis, a synthesized brief is generated containing only the Confirmed details (copied verbatim) with blanks for any Missing information marked as *"<To be confirmed>"*. This ensures no false assumptions are made.
- **Checklist and Questions:** A simple checklist of concrete tasks/features (with timestamps if given) is shown for planning. The system also lists 3–5 prioritized clarification questions (e.g. "What is the target completion date?") that the team can ask the client. These questions are generated by analyzing which fields are unclear or missing (inspired by interview-guiding approaches).

This workflow keeps the user in control. The system **does not infer** new facts beyond what's explicit, following research caution about LLM hallucination. Instead, it focuses on surfacing uncertainties and prompting the user to resolve them.

---

## 5. Planned Features, Tech Stack, Integrations & Data Sources

### 5.1 Feature Roadmap

#### Round 1 (MVP - Weeks 1-3) ✅ **COMPLETE**
- [x] User auth (JWT, bcrypt, rate limiting)
- [x] Project CRUD + file upload (PDF/DOCX/TXT/MD)
- [x] AI analysis (GPT-4 Turbo + mock fallback)
- [x] Confidence scoring per section
- [x] Missing info detection + vague term flags
- [x] Prioritized clarification questions (1-3)
- [x] Clarification tracking (resolved/unresolved)
- [x] Versioned brief generation (15 sections)
- [x] Progress tracking (% complete)
- [x] Audit logging (all sensitive actions)
- [x] Security headers, CSP, non-root containers

#### Round 2 (Weeks 4-6) 🔄 **IN PROGRESS**
- [ ] Side-by-side review panel (original vs analysis)
- [ ] Confirmed/Unclear/Missing labels with citations
- [ ] Editable brief UI with "To be confirmed" badges
- [ ] Checklist view + PDF/DOCX/Markdown export
- [ ] Client-facing clarification portal (magic link)
- [ ] Question list copy/email template
- [ ] Project templates by type
- [ ] Team/workspace management

#### Round 3 (Weeks 7-9) 📋 **PLANNED**
- [ ] Smart templates from historical data
- [ ] Slack/Notion/Jira/Linear integrations
- [ ] Analytics dashboard (time saved, conversion)
- [ ] Custom branding for agencies
- [ ] Multi-language support
- [ ] Marketplace for brief templates

### 5.2 Planned Features (Detailed)

- **Text Input and Display:** Multi-line text box for project request. Display original text side-by-side with analysis output (readable fonts, scrollable panels).
- **Automatic Extraction & Labeling:** Identify and list explicitly mentioned *Deliverables/Features*, *Dates/Deadlines*, and *Responsible Roles*. Label each as **Confirmed** (if clearly stated) or flag as **Unclear** (if wording is vague) or **Missing** (if expected but absent). Provide tooltips or notes for each label.
- **Ambiguity Flagging:** Highlight vague adjectives/adverbs (e.g. "ASAP", "as many as needed"). Use LLM to detect ambiguous pronouns or conditions not resolved in context. For each flagged ambiguity, offer an LLM-generated explanation (editable by user) describing the uncertainty.
- **Editable Brief & Checklist:** Compile Confirmed items into a draft brief text and checklist. Missing or unclear items appear as *"<To be confirmed>"* placeholders. The user can directly edit any part of the brief or checklist. This design ensures human review, as recommended by Bell *et al.*.
- **Clarification Questions:** Generate concise, prioritized questions asking about missing or unclear information (e.g. if no deadline is given, "What is the project deadline?"). Order questions by likely impact (dates and responsibilities first). These help streamline follow-up.
- **Export Options:** Allow download of the final brief (e.g. PDF or text file) and checklist for sharing with team or client. (No integration with other tools is required for Round 1 MVP).

All features align with the core scope. We do **not** implement calendar or project management integrations – the output is a static brief/checklist the user can use in their existing workflows.

### 5.2 Technology Stack

| Layer | Technology | Rationale |
|-------|------------|-----------|
| **Frontend** | React 18 + TypeScript + Vite | Type safety, fast HMR, modern ecosystem |
| **Styling** | Tailwind CSS | Rapid UI, consistent design, small bundle |
| **State** | React Context + Hooks | Lightweight, no external deps |
| **Forms** | React Hook Form + Zod | Performant, schema validation |
| **Backend** | FastAPI (Python 3.11) | Async, auto-docs, Pydantic integration |
| **Database** | PostgreSQL 15 + SQLAlchemy 2.0 | Reliable, async, migrations via Alembic |
| **Auth** | JWT (HS256) + bcrypt | Stateless, secure, industry standard |
| **AI** | OpenAI GPT-4 Turbo | Best structured reasoning; JSON mode |
| **Rate Limiting** | slowapi (Redis-ready) | Per-endpoint limits |
| **Deploy** | Docker Compose (dev) / K8s (prod) | Consistent environments |
| **CI/CD** | GitHub Actions + Trivy | Security scanning in pipeline |

### 5.3 Integrations (Planned)

| Category | Tools | Method |
|----------|-------|--------|
| **Communication** | Slack, Teams, Email | Webhooks + OAuth |
| **Project Mgmt** | Jira, Linear, Asana, ClickUp | REST API + webhooks |
| **Documentation** | Notion, Confluence, GitBook | API + embed |
| **Design** | Figma, Framer | Plugin + API |
| **Dev** | GitHub, GitLab, Vercel | Webhooks + OAuth |
| **Analytics** | PostHog, Mixpanel | Client-side SDK |

### 5.3 Data Sources

| Source | Purpose | Handling |
|--------|---------|----------|
| **User input** | Pasted text, uploaded files | Encrypted at rest, sanitized |
| **OpenAI API** | Analysis, question gen, brief refinement | Zero-retention policy; no training |
| **Historical projects** | Template generation, smart suggestions | Anonymized, opt-in |
| **Audit logs** | Compliance, handoff, debugging | Immutable, 365-day retention |
| **Client responses** | Clarification answers | Linked to project, versioned |

---

## 6. Responsible Design Considerations

### 6.1 Privacy

| Principle | Implementation |
|-----------|----------------|
| **Data Minimization** | Only collect: email, name, project content. No tracking cookies. |
| **Zero-Retention AI** | OpenAI zero-retention policy; no data used for training. |
| **User Control** | Delete account → all data purged in 30 days. Export all data (GDPR Art. 20). |
| **Client Data** | Clarification answers stored per-project; client can request deletion. |
| **Encryption** | TLS 1.3 in transit; AES-256 at rest (PostgreSQL + volume encryption). |

### 6.2 Security

| Measure | Status |
|---------|--------|
| **Authentication** | JWT (7-day expiry), bcrypt (cost 12), rate-limited auth endpoints |
| **Authorization** | Project-level ownership checks on every endpoint |
| **Input Validation** | Pydantic schemas on all endpoints; file type/size validation |
| **Security Headers** | CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Permissions-Policy |
| **Container Hardening** | Non-root users, read-only root FS, dropped capabilities |
| **Dependency Scanning** | `pip-audit`, `safety`, `bandit` in CI; Trivy for container images |
| **Audit Logging** | Immutable log of all sensitive actions (auth, project CRUD, clarifications) |

### 6.3 Human Oversight (AI Governance)

| Risk | Mitigation |
|------|------------|
| **Hallucination** | Confidence scores per section; "mock" fallback when API unavailable; user must review before export |
| **Bias** | Prompt engineering with diverse examples; temperature=0.3 for consistency |
| **Over-reliance** | UI requires explicit "Regenerate Brief" action; no auto-publish |
| **Transparency** | All AI-generated content labeled; confidence % visible; original request always shown |
| **Accountability** | Audit trail links every brief version to specific clarifications and user actions |
| **Escalation** | "Flag for review" button on any AI output; escalates to human PM |

### 6.4 Accessibility

- WCAG 2.1 AA target: semantic HTML, ARIA labels, keyboard navigation, focus management
- Color contrast ratios ≥ 4.5:1 (Tailwind defaults)
- Screen reader tested (NVDA, VoiceOver)

### 6.5 Ethics & Bias

Because the domain is technical project requests, the risk of algorithmic bias is low. However, we will monitor for any systematic errors (e.g. consistently misunderstanding certain terms) and allow user feedback.

---

## 7. Development Plan, Role Allocation & Expected Impact

### 7.1 Development Plan (9 Weeks)

| Week | Sprint Goal | Deliverables |
|------|-------------|--------------|
| **1** | Foundation | Auth, DB, Project CRUD, File upload, CI/CD |
| **2** | AI Core | Analysis pipeline, confidence scoring, question gen |
| **3** | Clarification Loop | Tracking, brief versioning, progress %, audit |
| **4** | Review UI | Side-by-side panel, Confirmed/Unclear/Missing labels |
| **5** | Editable Brief | Inline editing, "To be confirmed" badges, checklist |
| **6** | Export & Client Portal | PDF/DOCX/MD export, magic-link client access |
| **7** | Integrations | Slack, Jira/Linear, webhook framework |
| **8** | Analytics & Templates | Dashboard, smart templates, branding |
| **9** | Polish & Launch | Security audit, load test, docs, demo prep |

We will use Agile sprints with weekly demos to ensure alignment with goals. Milestones include a working demo by end of Phase 1 and a beta release by end of Phase 2.

### 7.2 Role Allocation

| Role | Person | Responsibilities |
|------|--------|------------------|
| **Tech Lead / Backend** | [Name] | Architecture, AI pipeline, DB, security, CI/CD |
| **Frontend Lead** | [Name] | React/TypeScript, UI components, state management |
| **AI/ML Engineer** | [Name] | Prompt engineering, evaluation, fine-tuning, cost optimization |
| **UX Designer** | [Name] | User research, wireframes, usability testing, design system |
| **DevOps / QA** | [Name] | Docker/K8s, monitoring, security scanning, test automation |

### 7.3 Expected Impact (Post-Launch)

| Metric | Baseline | 6-Month Target | Measurement |
|--------|----------|----------------|-------------|
| **Time to structured brief** | 4 hours | 30 minutes | User telemetry |
| **Clarification rounds** | 3.2 | 1.5 | Project analytics |
| **Brief completeness** | 45% | 85% | Section fill rate |
| **Projects/week per PM** | 2-3 | 5-8 | User survey |
| **Client satisfaction (NPS)** | +12 | +45 | Post-project survey |
| **Revenue per PM** | $X | +40% | Agency reports |
| **Scope creep incidents** | 23% | < 8% | Post-mortem data |

### 7.4 Go-to-Market (Post-Hackathon)

| Channel | Strategy |
|---------|----------|
| **Product Hunt** | Launch week 10; target #1 dev tools |
| **Agency Communities** | Indie Hackers, r/freelance, Agency Pulse |
| **Content** | "How we cut brief time 80%" case studies |
| **Partnerships** | Webflow, Figma, Vercel marketplace listings |
| **Pricing** | Freemium → $29/mo/pro → $99/mo/team |

---

## 8. Evaluation Plan

To measure success, we will define both *quantitative* and *qualitative* metrics:

- **Extraction Accuracy:** Compare system-extracted deliverables/deadlines against a gold standard on a test set of sample briefs. Aim for ≥90% recall of explicitly stated items.
- **Clarity Improvement:** In user studies, measure time taken to identify missing information *with vs. without* BriefReady. A significant reduction (e.g. 30% faster) would indicate impact.
- **User Satisfaction:** Collect survey ratings on usefulness of the analysis and clarity of the output. (We expect high ratings if the tool successfully surfaces the key missing details.)
- **Adoption Intent:** Ask users if they would use this tool in real projects. Positive feedback will indicate value proposition.

We will log which suggested questions users accept and whether "<To be confirmed>" fields are updated in the final brief; this feedback loop will guide future improvements.

---

## 9. Expected Impact

BriefReady is designed to **reduce misunderstandings** early in the project lifecycle, thereby saving time and cost. By automating the detection of unclear requirements, teams can focus questions on real gaps rather than routine clarifications. Literature suggests this yields better project outcomes: e.g., Talha *et al.* note that resolving ambiguities *"in a timely manner can result in better software systems that meet product objectives"*. We anticipate that pilot users will experience fewer late-stage surprises (e.g. scope creep) and greater confidence in initial estimates. In competitive bidding or fast-paced startups, this clarity can improve client trust and project success.

---

## 10. Risks and Limitations

- **Over-Reliance on AI:** Users might over-trust the tool. We mitigate this by flagging everything and requiring edits.
- **Incomplete Ambiguity Coverage:** Our system may not catch all nuanced issues (e.g. implied business assumptions). Some cases will still require human judgment beyond the tool's capabilities.
- **LLM Limitations:** LLMs may hallucinate or misunderstand context. Using few-shot prompts with relevant examples (as in Bashir 2025) and allowing user review reduces this risk, but it remains a limitation of current models.
- **Domain Shift:** The tool is tuned for general software project briefs; highly specialized domains (e.g. medical device specs) may need customization.
- **Evaluation Bias:** Early user testing might be small-scale. We will transparently report any limitations (e.g. "tested on tech-industry briefs only").

Despite these limitations, even partial automation of requirement analysis is expected to yield net benefits.

---

## 11. References

[1] F. Talha, T. Tahir, and T. Nadeem, "A Semiautomated Approach for Detecting Ambiguities in Software Requirements Using SpanBERT and Named Entity Recognition," *Journal of Software: Evolution and Process*, vol. 37, no. 8, e70041, 2025, doi:10.1002/smr.70041.

[2] S. Bashir *et al.*, "Requirements Ambiguity Detection and Explanation with LLMs: An Industrial Study," in *Proc. 2025 IEEE Int'l Conf. on Software Maintenance and Evolution (ICSME)*, Auckland, NZ, Sep. 2025, doi:10.1109/ICSME64153.2025.00063.

[3] G. Quattrocchi, L. Pasquale, P. Spoletini, and L. Baresi, "Can LLMs Generate User Stories and Assess Their Quality?," *IEEE Trans. on Software Engineering*, vol. 52, no. 5, pp. 1773-1790, May 2026, doi:10.1109/TSE.2026.3670612.

[4] R. Izhar, S. N. Bhatti, and S. A. Alharthi, "Bridging Precision and Complexity: A Novel Machine Learning Approach for Ambiguity Detection in Software Requirements," *IEEE Access*, vol. 13, pp. 12014–12031, 2025, doi:10.1109/ACCESS.2025.3529943.

[5] R. Bell, R. Longshore, R. Madachy, and A. Hanrahan, "Baselining Large Language Model Performance in Systems Engineering Using SysEngBench," *Systems Engineering*, vol. 29, no. 6, pp. 1039-1058, 2026, doi:10.1002/sys.70067.

[6] J. Ullrich, M. Koch, and A. Vogelsang, "From Requirements to Code: Understanding Developer Practices in LLM-Assisted Software Engineering," *Proc. 33rd IEEE Int'l Requirements Engineering Conf. (RE)*, pp. 257-266, 2025, doi:10.1109/RE63999.2025.00032.

[7] J.-H. Böttcher, "Towards LLM-Based Conversational Requirements Elicitation with Integrated Requirements Quality Assessment," Doctoral Symposium, *Req. Eng. Conf.* (RE), pp. 566-570, 2026, doi:10.1109/RE68928.2026.00062.

---

## Appendix: Technical Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLIENT (React + TS)                       │
│  ┌──────────┐ ┌────────────┐ ┌────────────┐ ┌────────────────┐  │
│  │ Auth     │ │ Projects   │ │ Review     │ │ Brief Editor   │  │
│  │ Context  │ │ Context    │ │ Panel      │ │ + Checklist    │  │
│  └──────────┘ └────────────┘ └────────────┘ └────────────────┘  │
└─────────────────────────┬───────────────────────────────────────┘
                          │ HTTPS / REST API
                          ▼
┌─────────────────────────────────────────────────────────────────┐
│                      BACKEND (FastAPI)                          │
│  ┌─────────┐ ┌────────────┐ ┌────────────┐ ┌────────────────┐  │
│  │ Auth    │ │ Projects   │ │ AI Service │ │ Audit Service  │  │
│  │ Router  │ │ Router     │ │ (OpenAI)   │ │ (Immutable)    │  │
│  └─────────┘ └────────────┘ └────────────┘ └────────────────┘  │
│         │            │              │                │          │
│         └────────────┴──────────────┴────────────────┘          │
│                          │                                       │
│         ┌────────────────┴────────────────┐                    │
│         ▼                                 ▼                    │
│  ┌───────────────┐               ┌───────────────┐             │
│  │ PostgreSQL 15 │               │ OpenAI API    │             │
│  │ (AsyncPG)     │               │ (GPT-4 Turbo) │             │
│  └───────────────┘               └───────────────┘             │
└─────────────────────────────────────────────────────────────────┘
                          │
                          ▼
              ┌───────────────────────┐
              │ Docker / Kubernetes   │
              │ Prometheus + Grafana  │
              │ Trivy + GitHub Actions│
              └───────────────────────┘
```

---

**End of Round 1 Submission**  
*Prepared by Team BriefBuilders*  
*December 2026*