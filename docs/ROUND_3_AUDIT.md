# Round 3 engineering audit

## Scope

Reviewed the existing repository rather than replacing its architecture. The product is a Next.js 14 client, FastAPI backend, Pydantic analysis contracts, a multi-stage Groq/Gemini pipeline, a repository layer supporting Supabase/PostgreSQL and SQLite, and ordered Supabase SQL migrations. Vercel service routing is described in `vercel.json`; a separate Render backend is described in `render.yaml`.

## Existing functionality found

- Analysis pipeline extracts requirements, validates source quotes and offsets, audits classifications, adds domain-specific missing decisions, detects contradictions, calculates completeness, and creates risks, dependencies, deliverables, questions, and brief sections.
- Workspace supports requirement edits, clarification links, client answers and approvals, decision history, version snapshots, issue exports, templates, impact previews, and persisted blueprints.
- Collaboration composes AI-assisted email drafts with a deterministic textual fallback, sends through SMTP when configured, and records delivery metadata.
- Blueprint generation uses AI when configured and a deterministic fallback otherwise; the result is saved in project data and can be edited and exported.
- Unit, API, and frontend tests already existed before this review.

## Issues reproduced and addressed

| Finding | Effect | Change |
| --- | --- | --- |
| Supabase requirements constraint omitted `assumption`, although the application schema and analyzer emit it. | A valid assumption classification could fail on PostgreSQL persistence. | Added migration 005 to align the database constraint. |
| Payment detection matched `payment` but not plural `payments`. | The supplied “online payments” sample could miss the payment-gateway decision. | Added plural matching and a Round 3 sample regression. |
| The deterministic undecided-language guard missed “may also need”. | Optional scope such as delivery tracking could be over-confirmed. | Expanded the guard and tested source-evidenced `Unclear` output. |
| The fallback roadmap's three minimum milestone durations could add up to 3.5 weeks even when the task estimate was shorter. | Roadmap schedule contradicted its own effort estimate. | Normalize milestone totals against task hours/team size; flag a deadline mismatch rather than force-fit it. |
| Budget/deadline context was not consistently reflected in roadmap readiness. | The generated plan could look ready despite unverified cost or an aggressive schedule. | Add explicit feasibility notes, budget assumptions, and conditional readiness when cost/deadline fit is unknown. |
| Email retries had no persistent idempotency key. | Double submissions or network retries could send duplicates. | Added a DB-backed idempotency record, resend-rate limit, and client request key reuse. |
| Caller text could include a forged untrusted-data end marker; blueprint, impact, collaboration, and assistant prompts did not consistently delimit all client data. | Prompt-injection content could escape delimiters or be interpreted as model instructions. | Escape wrapper markers and bracket untrusted data in the affected AI prompts. |
| Production could start with the built-in development signing secret. | Signed sessions and account tokens would be predictable if deployment configuration was incomplete. | Production startup now requires a unique `SESSION_SECRET` of at least 32 characters. |
| Account OTP delivery used a separate SMTP implementation that did not handle implicit TLS on port 465. | Account verification/reset mail could fail with providers configured for port 465. | Reuse the shared SMTP sender, including its TLS mode handling. |

## Security review summary

- Project access is checked in the repository for authenticated owners and signed anonymous sessions. Public clarification requires an expiring, revocable token; stored share tokens are hashes.
- AI/SMTP/Supabase service credentials are backend settings. `NEXT_PUBLIC_*` variables are limited to browser-safe API/Supabase public configuration.
- FastAPI validates schemas and uploads; expensive analysis, email, blueprint, impact, auth, and public client endpoints have route-level rate limits.
- The email idempotency table contains delivery metadata and response data needed for retry replay; it does not contain SMTP credentials or email body text.
- Client request text, chat history, attachments, client answers, and what-if proposals are treated as untrusted prompt data. Prompts delimit these inputs; deterministic quote validation remains authoritative for evidence links.
- Native auth uses salted PBKDF2-HMAC-SHA256 and seven-day bearer tokens stored in browser local storage. Use HTTPS and a strong production secret. Moving tokens to HttpOnly cookies and adding account-session revocation are not implemented.
- Supabase service role access bypasses database RLS by design; the backend repository is the authorization boundary. Production must apply the migrations and keep the service role key secret.

## Verification status

Verification was run locally; there was no production deployment or live third-party inbox delivery during this review.

- Exact Round 3 e-commerce sample regression covers optional delivery tracking, payment provider gaps, `₹40,000`, 15 days, and budget/timeline ScopeShield signals.
- Blueprint regression verifies a schedule longer than the 15-day target is flagged, budget fit remains unverified, and roadmap milestone totals match the shown schedule.
- Existing email integration test uses a fake SMTP transport and checks a duplicate request does not dispatch a second message.
- The full backend suite results and frontend build/test results are listed in the Round 3 submission summary after final execution.

## Known product boundaries

- SMTP acceptance is observable; inbox delivery, bounce processing, and replies arriving outside the client portal are not.
- Jira/Linear/GitHub are importable exports rather than OAuth-connected remote issue creation.
- Blueprint costs are not a quote. Labor rates, vendor costs, staffing, and approval lead times are not inferred as facts.
- SQLite is for local development; production multi-instance persistence should use Supabase/PostgreSQL.
- A production browser walkthrough and an actual email to a user-controlled address require deployment credentials and an approved recipient, so neither is claimed as completed here.
