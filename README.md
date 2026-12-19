# BriefReady X

BriefReady X turns unstructured client requests into editable, evidence-linked project briefs. It helps product and engineering teams separate what a client explicitly asked for from unclear decisions, missing details, assumptions, and contradictory instructions before they commit to scope.

**Live product:** [brief-ready-x.vercel.app](https://brief-ready-x.vercel.app/)

## Problem and users

Client requests often sound complete while leaving out decisions that affect architecture, cost, security, and delivery. BriefReady X is for software agencies, product teams, developers, and client-facing project leads who need to clarify those decisions and record an agreed scope.

## Features

- Analyze pasted client text or supported TXT, PDF, and DOCX uploads.
- Extract atomic requirements and classify each as **Confirmed**, **Unclear**, **Missing**, **Assumption**, or **Contradictory**.
- Verify source quotations and offsets against the original request; unsupported quotations are marked for review and cannot support a confirmed finding.
- Flag vague language, undecided wording, missing domain decisions, and direct contradictions. Human edits remain available.
- Review a completeness score, risks, dependencies, questions, deliverables, and an editable project brief.
- Create expiring or revocable client links. Clients can answer questions and approve requirements without signing in; answers and approvals update the brief and decision history.
- Generate, preview, edit, and explicitly send clarification email through configured SMTP. The app reports SMTP acceptance, not final inbox delivery. If SMTP is unconfigured, sending is reported as not sent and a mailto fallback is provided.
- Generate an AI project blueprint and development roadmap with phases, tasks, priorities, dependencies, milestones, technical suggestions, effort, and feasibility notes. Edit and save it, regenerate it after scope changes, and export PDF, Markdown, or JSON.
- Export approved requirements as Jira or Linear CSV, or GitHub issue JSON. These are importable files; the app does not create issues in the external services.
- Use project templates, What-If scope impact previews, version comparisons, workspace notifications, and account settings.

## Three Round 2 improvements

1. **Requirement refinement and verification:** extraction, source evidence validation, classifications, deterministic ambiguity/missing-decision checks, and editable results.
2. **Client collaboration and email:** generated clarification drafts, editable subject/body, preview, explicit send action, SMTP delivery status, send history, share-link collaboration, and answer-driven brief updates.
3. **Project blueprint and roadmap:** AI blueprint generation with a deterministic, requirement-grounded fallback, persistence, editing, regeneration, and export. Stated budgets and deadlines are surfaced as constraints; the app does not claim cost fit or promise a deadline without supporting data.

Implementation and remaining limitations are tracked in [docs/ROUND_3_AUDIT.md](docs/ROUND_3_AUDIT.md) and [docs/ROUND_3_SUBMISSION.md](docs/ROUND_3_SUBMISSION.md).

## Technology and architecture

| Area | Technology |
| --- | --- |
| Frontend | Next.js 14 App Router, React 18, TypeScript, Tailwind CSS, Zustand, TanStack Query |
| Backend | Python, FastAPI, Pydantic v2, SlowAPI |
| AI | Groq (when configured) with Google Gemini fallback; both are backend-only |
| Persistence | Supabase PostgreSQL in production, SQLite for local development |
| Files and exports | PyMuPDF, python-docx, ReportLab, JSON/CSV/Markdown exporters |
| Deployment | Vercel frontend/service configuration in `vercel.json`; optional separate Render API in `render.yaml` |

The frontend calls the FastAPI REST API. The API validates input, runs the analysis and blueprint services, enforces project ownership, and persists project data. PostgreSQL migrations live under `supabase/migrations/`. The backend uses the Supabase service role key, so authorization checks in the API remain essential; never expose that key in the browser.

### Main workflow

1. Start from the demo or create a project and submit the client’s original request.
2. Review evidence-linked classifications, missing decisions, risks, and questions.
3. Edit results or share an expiring clarification link with the client.
4. Preview and approve a clarification email before SMTP dispatch, or share the link directly.
5. Incorporate client answers, review decision history and scope changes, and edit the project brief.
6. Generate and refine a project blueprint, then export the brief or approved issues.

## Repository map

```text
backend/
  app/core/                 Settings, auth, input safety, rate limits
  app/db/repository.py      SQLite/Supabase persistence and access checks
  app/routers/              FastAPI endpoints
  app/schemas/              Request and response models
  app/services/             Analysis, AI, collaboration, blueprint, export services
  tests/                    Backend unit and integration tests
frontend/
  src/app/                  Next.js routes
  src/components/           UI, workspace, layout, and landing components
  src/lib/                  API client and browser session management
  src/__tests__/             Vitest/Testing Library flows
supabase/migrations/        Ordered PostgreSQL schema migrations
docs/                       Round 3 audit and submission evidence
```

## Prerequisites

- Node.js 20 or later and npm.
- Python 3.11 or later (the checked-in backend has also been exercised with Python 3.14).
- Optional for live AI: a Groq API key, a Gemini API key, or both.
- Optional for durable production storage: a Supabase project and its backend service role key.
- Optional for actual outbound email: an SMTP provider account. For Gmail, use a Google App Password rather than the normal account password.

## Local development

### 1. Configure and start the backend

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `backend/.env`. For a local-only run, you can leave AI, Supabase, and SMTP credentials empty. SQLite will be used; analysis requires a configured AI provider, while the demo and deterministic blueprint fallback remain available.

```powershell
uvicorn app.main:app --reload --port 8000
```

API health and interactive documentation are at `http://localhost:8000/api/health` and `http://localhost:8000/docs`.

### 2. Configure and start the frontend

In another terminal:

```powershell
cd frontend
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Keep `NEXT_PUBLIC_API_URL=http://localhost:8000` in `frontend/.env.local` for split-port development. Open `http://localhost:3000`.

For macOS/Linux, activate the venv with `source .venv/bin/activate`; copy example files with `cp`.

## Environment variables

Backend variables belong in `backend/.env` locally or in the backend hosting service’s secret manager. Frontend variables belong in `frontend/.env.local` locally or Vercel’s environment settings.

| Variable | Required | Purpose |
| --- | --- | --- |
| `GROQ_API_KEY` | One AI key recommended | Groq structured generation; used first when configured. |
| `GROQ_MODEL` | No | Groq model name; defaults to `openai/gpt-oss-120b`. |
| `GEMINI_API_KEY` | One AI key recommended | Gemini fallback or primary when Groq is absent. |
| `GEMINI_MODEL` | No | Gemini model name; defaults to `gemini-3.6-flash`. |
| `SESSION_SECRET` | **Required in production** | Unique secret, at least 32 characters, for signed sessions, access tokens, and OTP hashes. Generate with `python -c "import secrets; print(secrets.token_urlsafe(48))"`. |
| `SUPABASE_URL` | Production storage | Supabase project URL. |
| `SUPABASE_SERVICE_ROLE_KEY` | Production storage | Backend-only privileged key. Never use a `NEXT_PUBLIC_` prefix. |
| `SUPABASE_ANON_KEY` | Optional backend | Supabase public key for token verification fallback. |
| `LOCAL_DB_PATH` | No | SQLite path; defaults to `data/briefready.db`. Use a persistent disk if using SQLite in a hosted service. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Optional | Server-side SMTP settings. Port 587 uses STARTTLS; port 465 uses implicit TLS for collaboration and account emails. |
| `SMTP_FROM` | Optional | From address; defaults to `noreply@briefready.app`. Configure a sender allowed by your provider. |
| `ALLOWED_ORIGINS` | Production | Comma-separated browser origins allowed by FastAPI CORS. |
| `MAX_UPLOAD_SIZE` | No | Upload size in bytes; defaults to 10 MiB. |
| `MAX_REQUEST_CHARS` | No | Client request text limit; defaults to 80,000 characters. |
| `RATE_LIMIT_PER_MINUTE` | No | General configured rate-limit value; individual expensive endpoints also set route-specific limits. |
| `ENVIRONMENT` | No | Use `production` in production; production startup rejects the built-in development signing secret. |
| `NEXT_PUBLIC_API_URL` | Split frontend/backend only | Backend origin, e.g. `http://localhost:8000` locally or your Render API URL. Leave unset for same-origin Vercel service routing. |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional | Browser Supabase Auth client configuration. These are public values; never put a service role key here. |

See [backend/.env.example](backend/.env.example), [frontend/.env.example](frontend/.env.example), and the root [.env.example](.env.example) for templates. No real credentials should be committed.

## Database setup

For production, create a Supabase project and apply every SQL file in order:

1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_native_auth_verification.sql`
3. `supabase/migrations/003_client_links_decision_history.sql`
4. `supabase/migrations/004_account_profile_settings.sql`
5. `supabase/migrations/005_requirement_assumption_classification.sql`
6. `supabase/migrations/006_email_send_idempotency.sql`

Apply them with Supabase CLI (`supabase db push`) or the Supabase SQL editor. Back up production data before applying migrations. The application does not run production migrations automatically. SQLite tables are initialized and compatibility-upgraded by the repository on startup.

## Testing, linting, and builds

```powershell
cd backend
.venv\Scripts\python.exe -m pytest -q
```

```powershell
cd frontend
npm test -- --reporter=dot
npm run lint
node_modules\.bin\tsc.cmd --noEmit
npm run build
```

Vitest uses Vitest, jsdom, and Testing Library. Pytest covers evidence validation, missing-decision and ScopeShield heuristics, auth, collaboration email delivery with a fake SMTP transport, persistence, and exports. Integration tests use FastAPI TestClient and loopback sockets; Windows sandboxed runners may need permission for local loopback.

## Deployment

### Vercel frontend with a separate Render API

1. Deploy `backend/` from the repository on Render using `render.yaml` (or set the Render root directory to `backend`).
2. Set production backend variables in Render. Configure a unique `SESSION_SECRET`, Supabase variables, at least one AI provider key, and the exact Vercel origin in `ALLOWED_ORIGINS`. Configure SMTP variables if real direct email sending is needed.
3. Apply Supabase migrations 001–006 before routing production traffic.
4. Deploy `frontend/` to Vercel. Set `NEXT_PUBLIC_API_URL` to the Render API origin. Set Supabase public variables only if using browser Supabase Auth.
5. Confirm `/api/health`, sign-in, analysis, database persistence, and email delivery status from the deployed application.

### Vercel service routing

The root `vercel.json` also defines frontend and FastAPI services with a same-origin `/api/*` rewrite. Use a Vercel project configuration that supports this multi-service file, set `BACKEND_INTERNAL_URL` through its service binding, and add backend secrets to the API service. Do not set a public service role key or SMTP password in frontend variables. Do not combine this route with `NEXT_PUBLIC_API_URL` unless you intentionally want the browser to call a separate API host.

The repository is configured for deployment; this README update and local code changes do not deploy or update the live Vercel site.

## Security and reliability notes

- AI, SMTP, and Supabase service credentials are read by the backend; frontend source does not include them.
- Client text, chat history, attachment text, and client answers are untrusted input. Analysis, assistant, blueprint, follow-up, and impact prompts delimit that content; exact source evidence is checked deterministically.
- API routes validate request sizes and schemas, enforce project access in the repository, and apply rate limits to analysis, auth, email, public clarification, blueprint, and impact operations.
- Email sends require an explicit send request, are rate-limited, and use persistent idempotency keys to avoid dispatching a retried request twice. SMTP acceptance is not a guarantee of inbox delivery.
- Share-link tokens are stored as hashes, expire, and can be revoked. The public response omits internal email history.
- Passwords use salted PBKDF2-HMAC-SHA256 hashes. Native auth access tokens are stored in browser local storage; protect sessions and use HTTPS in production.

## Known limitations

- Live analysis and AI-generated collaboration/blueprint content require provider credentials. Without an AI key, analysis returns a clear configuration error rather than fabricated analysis.
- The deterministic blueprint fallback is a planning aid, not a quote. It calculates engineering effort, but cannot verify local labor cost, vendor pricing, staffing availability, or external approval lead times. Timeline and budget flags do not constitute a delivery commitment.
- SMTP reports that the provider accepted the message. It does not receive inbox/bounce confirmations, and the app does not parse replies arriving in the client’s email inbox. Client answers entered through the secure clarification portal are processed into the brief.
- SQLite is suitable for local development; it is not a shared durable database across ephemeral/serverless instances. Use Supabase/PostgreSQL for production multi-instance deployments.
- Jira, Linear, and GitHub integrations export import-ready files; OAuth-based direct issue creation is not implemented.
- End-to-end browser automation against the production Vercel site is not part of the local automated suite.

## Troubleshooting

- **“No AI provider key is configured”**: add `GROQ_API_KEY` or `GEMINI_API_KEY` to the backend environment, then restart the API.
- **Email says “not sent”**: set valid SMTP host, port, username, and password on the backend, verify the provider allows the sender, and retry. For Gmail use an App Password. Do not mark the message as sent unless the API reports `sent: true`.
- **Frontend API errors locally**: confirm FastAPI is listening on port 8000 and `NEXT_PUBLIC_API_URL=http://localhost:8000` is set in `.env.local`.
- **Supabase schema errors**: apply all numbered migrations in order, including migrations 005 and 006.
- **Production fails at startup**: set a random `SESSION_SECRET` of at least 32 characters; production refuses the built-in development value.
- **A client link no longer opens**: check its expiry and revocation state, then issue a new link from the project collaboration controls.
