# BriefReady X — Clarity Before Complexity

**BriefReady X** is an AI-powered Project Brief Intelligence and Validation Platform built for the **TryHackingMe Hackathon Round 2**. It converts vague, incomplete, ambiguous, and contradictory client requests into structured, evidence-backed, editable, and exportable project briefs.

---

## Core Workflow

1. **Public Entry (No Sign-In Required):** Judges can click **Try Live Demo** on the landing page to explore a session-specific copy of the curated *NovaCart E-Commerce* analysis, or click **Start From Scratch** to paste a custom request or upload a `.pdf`, `.docx`, or `.txt` specification.
2. **9-Stage Multi-Stage AI Intelligence Engine:**
   - **Stage 1:** Atomic Requirement Extraction
   - **Stage 2:** Strict Classification (`confirmed`, `unclear`, `missing`, `contradictory`)
   - **Stage 3:** Deterministic Evidence Validation (verifies exact quotations against the original text and flags unverified claims)
   - **Stage 4:** Contradiction Detection (pairs conflicting statements side-by-side without auto-guessing)
   - **Stage 5:** Categorized Deliverable Generation (`explicitly_requested` vs `ai_suggested`)
   - **Stage 6:** Prioritized Client Questions
   - **Stage 7:** Risk & Dependency Analysis (`React Flow` graph + Scope Creep Radar)
   - **Stage 8:** Brief Assembly & Rule-Based Completeness Scoring
   - **Stage 9:** Strict Pydantic v2 Validation & Retry
3. **Human Editing & Copilot:** Edit requirements inline, resolve decisions, edit the full 12-section brief in **TipTap**, consult the **BriefReady Assistant** (using the configured AI provider with explicit action-confirmation previews), compare versions, and export to **PDF, DOCX, Markdown, JSON, TXT, or Clipboard**.

---

## Architecture

- **Frontend (`frontend/`):** Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Radix UI, Framer Motion, Lucide React, Recharts, React Flow (`@xyflow/react`), TipTap, Zustand, TanStack Query.
- **Backend (`backend/`):** Python, FastAPI, Pydantic v2, Groq or Google Gemini (`google-genai`), PyMuPDF, `python-docx`, ReportLab, SlowAPI rate limiting.
- **Database (`supabase/migrations/001_initial_schema.sql`):** Supabase PostgreSQL with 14 normalized UUID tables and Row Level Security (plus automatic zero-config SQLite local persistence when Supabase keys are not supplied).

---

## Local Development Setup

### 1. Backend (FastAPI on Port 8000)

```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
# Add GROQ_API_KEY or GEMINI_API_KEY in backend/.env. Groq is preferred when configured.
uvicorn app.main:app --reload --port 8000
```

Swagger API documentation is available at `http://localhost:8000/docs`.

### 2. Frontend (Next.js on Port 3000)

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

### 3. Supabase Database Setup (Optional for Local, Recommended for Production)

1. Create a Supabase project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and run `supabase/migrations/001_initial_schema.sql`, then `002_native_auth_verification.sql`.
3. Add `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_ANON_KEY` to `backend/.env` and `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` to `frontend/.env.local`.

---

## Running Tests

### Backend Tests (`pytest`)
```bash
cd backend
.venv\Scripts\python -m pytest -v
```

### Frontend Tests (`vitest`)
```bash
cd frontend
npm test
```

---

## Production Deployment (Vercel + Render + Supabase)

### Backend on Render
1. Connect your GitHub repository to Render and use `render.yaml` (or create a Web Service rooted at `backend`).
2. Set environment variables: `GROQ_API_KEY` or `GEMINI_API_KEY`, a strong unique `SESSION_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`, `ALLOWED_ORIGINS` (your Vercel URL), `MAX_UPLOAD_SIZE=10485760`.
3. Health check endpoint: `/api/health`.

### Frontend on Vercel
1. Import the GitHub repository in Vercel and set **Root Directory** to `frontend`.
2. Set environment variables:
   - `NEXT_PUBLIC_API_URL=https://your-render-service.onrender.com`
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. Deploy.
