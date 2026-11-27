# WorkFlowOS

**AI-assisted workflow discovery and approval-gated local automation demo**

Submission: **RAYAPROLU SAMIKSHA — 1CR24AI103**

> WorkFlowOS doesn't ask people to learn automation. It learns how people work.

## Overview, problem, and solution

People repeat multi-step work across email, customer records, and team communication. Manually designing automation rules can require additional effort and technical knowledge.

WorkFlowOS demonstrates an alternative: collect explicit activity events, detect repeated sequences, explain their likely intent, generate a reviewable workflow, and execute a controlled simulation only after approval.

**Gmail, CRM, and Slack actions are local simulations.** This project does not read an inbox, download real attachments, update an external CRM, or send Slack messages. Optional AI understanding makes a real provider request when correctly configured; that is separate from simulated execution.

## Key features

- Activity collection with validation, session IDs, metadata, and a latest-100-event limit.
- Deterministic discovery of repeated consecutive sequences across sessions.
- Optional Groq or Gemini understanding, with grounded validation and offline deterministic fallback.
- Generated trigger, steps, and safety conditions for review.
- Explicit approval/rejection and backend enforcement before execution.
- Live backend execution progress, simulated customer-not-found failure, and explicit retry.
- Execution history and clearly labeled demo analytics.
- Reset Demo clears local state without restarting the backend; blocked during running execution and in production mode.

## Architecture and data flow

```text
React dashboard -> frontend API service -> Express routes
    -> activity store -> deterministic detector -> candidate store
    -> optional Groq/Gemini interpretation -> grounded validation / fallback
    -> deterministic workflow generation -> explicit approval
    -> local simulated executor -> execution store -> polling dashboard/history
```

The actual runtime consists of two processes: a Vite frontend and an Express backend. All application state is in backend memory. AI understanding does not detect patterns, approve workflows, or execute actions. Generation is deterministic even when understanding comes from AI.

The longer product vision ends in learning from results; adaptive learning and OS-wide monitoring are not implemented.

## Technology stack

React 19, TypeScript, Vite 7, Tailwind CSS 4; Node.js 24+, Express 5, CORS, native fetch, and Node's built-in test runner. No database, provider SDK, or external automation driver is required.

## Project structure

```text
WorkFlowOS/
  README.md
  DEMO_VIDEO_SCRIPT.md
  SUBMISSION_CHECKLIST.md
  backend/
    src/routes/       # Activity, workflow, reset endpoints
    src/services/     # Stores, detection, AI adapters, generation, executor
    src/types/
    tests/
    .env.example
    package.json, package-lock.json, tsconfig.json
  frontend/
    src/components/   # Dashboard panels
    src/services/     # API access and response validation
    src/types/
    tests/
    .env.example
    package.json, package-lock.json, vite.config.ts, tsconfig.json
  docs/               # API and implementation guides
  ai-engine/          # Boundary documentation; runtime code is in backend
  workflow-engine/    # Boundary documentation; runtime code is in backend
  automation/         # Boundary documentation; runtime code is in backend
  demo-apps/          # Reserved; no standalone demo applications
```

## Prerequisites

Node.js 24 or newer and npm; two terminals; a modern browser. Internet access is needed for npm installation and optional provider calls. A Groq account/key is needed only for real Groq understanding. Ports 3001 and 5173 must be available.

## Installation

Extract the ZIP and open a terminal in its `WorkFlowOS` folder:

```powershell
cd backend
npm ci
Copy-Item .env.example .env
cd ../frontend
npm ci
Copy-Item .env.example .env
cd ..
```

Both lockfiles are included. There is no root npm package. Do not overwrite an existing configured .env when updating an existing checkout.

## Environment configuration

Real .env files and credentials are deliberately excluded from the submission.

`backend/.env`:

```dotenv
PORT=3001
FRONTEND_ORIGIN=http://localhost:5173
AI_PROVIDER=groq
GROQ_API_KEY=YOUR_GROQ_API_KEY
AI_MODEL=openai/gpt-oss-20b
```

Replace the placeholder privately. For a no-key/offline demo, set `AI_PROVIDER=fallback`; no provider request will be sent. Existing Gemini support uses `AI_PROVIDER=gemini`, `GEMINI_API_KEY`, and a compatible `AI_MODEL` instead.

`frontend/.env`:

```dotenv
VITE_API_BASE_URL=http://localhost:3001
```

Never place credentials in VITE variables: they are public browser configuration. Restart the relevant server after environment changes. Node loads backend configuration using `--env-file=.env`; dotenv is unnecessary. Keep `NODE_ENV` unset or development for the hackathon demo: production mode disables demo generation and reset.

## Run backend — terminal 1

From the project root:

```powershell
cd backend
npm run dev
```

The API binds to localhost:3001. GET `/api/health` returns status `ok`. For a compiled backend, run `npm run build`, then `npm start` instead of the dev server. Do not start both on the same port.

## Run frontend — terminal 2

```powershell
cd frontend
npm run dev
```

Open http://localhost:5173. Vite uses a strict port. The connection indicator reflects its last check; use Check connection to refresh it. `npm run build` creates the frontend bundle. If using `npm run preview`, adjust backend FRONTEND_ORIGIN to the preview origin and restart the backend.

## Demo walkthrough

1. Select Reset Demo and confirm before a fresh presentation. It clears all activity, candidates, generated workflows/approvals, and execution history. Wait for any running execution to finish first.
2. Select Generate Demo Workflow: 15 synthetic events represent three sessions of the five-step Gmail -> CRM -> Slack pattern.
3. Run Detection. Review repetitions, sessions, action sequence, and detection reason.
4. Select Understand Workflow. Show AI interpretation if a provider call succeeds; otherwise clearly identify deterministic fallback.
5. Generate Workflow. Review the proposed trigger, steps, and stop condition.
6. Approve Workflow. Approval alone does not run anything. Reject Workflow prevents execution of that stored workflow.
7. Execute Workflow. Observe live step states and completed result.
8. Enable Simulate CRM Customer Not Found and execute again. Gmail steps complete; CRM lookup fails; later steps are not run.
9. Select Retry after intervention. This creates a new successful simulated attempt and reruns all steps; it does not resume in the middle.
10. Show history and analytics. A success, intervention, and successful retry yield 3 attempts, 2 successes, 1 intervention, 67% success rate, and 4 estimated minutes saved.

Generate Demo Workflow adds evidence; it does not reset prior approval. Reset Demo is the deliberate way to start over. An approved or rejected generated workflow is reused for the same candidate until reset. Candidate discovery labels are separate from authoritative generated-workflow approval.

## AI / Groq understanding

The Groq adapter uses native fetch to POST `https://api.groq.com/openai/v1/chat/completions`, Bearer authentication, system/user messages, and strict JSON-schema output. `openai/gpt-oss-20b` is the documented example configuration. Provider access and account/model availability require live verification.

Only action labels, sequence, repetition/session counts, and discovery confidence are sent; event metadata and message contents are not sent. Output is validated against evidence-derived choices. Summary/reasoning are constrained, rather than unrestricted AI prose. Confidence is heuristic, not a calibrated probability.

A 3.5-second provider deadline fits within the frontend's five-second request timeout. Missing configuration, HTTP failures, timeouts, refusals, and invalid output produce labeled deterministic fallback. Tests mock provider transport; passing tests do not prove a successful live Groq call. No credentials are included in this submission.

## Workflow detection and generation

The detector groups and orders events by session, normalizes action signatures, and searches consecutive sequences of 3–5 actions appearing at least twice. Overlapping occurrences are not double-counted. Short patterns fully explained by a longer pattern are suppressed. Stable signature-based IDs prevent duplicate candidates.

Generation produces a deterministic workflow. The recognized customer-request sequence is OPEN_EMAIL, DOWNLOAD_ATTACHMENT, FIND_CUSTOMER, UPDATE_CUSTOMER, SEND_MESSAGE. New generated workflows start awaiting_approval. The displayed email trigger is a proposed trigger, not an active inbox listener.

## Approval and execution

The backend rejects execution unless the generated workflow is approved. Only approved panels expose Execute Workflow. Concurrent runs of the same workflow are rejected. POST execution returns a running result; the dashboard polls stored progress. Each action is simulated with a short delay. No external action is performed.

## Failure handling and retry

The optional missing-customer simulation stops at CRM lookup and returns waiting_for_user. Subsequent steps remain unrun. Explicit retry starts a new attempt with an available simulated customer and preserves the stopped attempt. Reset rejects active runs and invalidates late understanding responses from before the reset.

## Analytics

Counts come from stored demo executions. Success rate is completed / (completed + failed + waiting_for_user); running attempts are excluded. Time saved is a simulated assumption of two minutes per completed attempt, not measured productivity. Retries count as separate attempts.

## Testing and production builds

Start the backend first: `backend/tests/activity.test.mjs` uses localhost:3001 by default (or TEST_API_URL) and adds test events. Other API suites use isolated ephemeral servers; AI tests use mocks. Run tests before your final Reset Demo.

From the project root in PowerShell:

```powershell
Push-Location backend
npx.cmd tsc --noEmit
node --test tests/*.test.mjs
npm.cmd run build
Pop-Location
Push-Location frontend
npx.cmd tsc --noEmit
node --test tests/*.test.mjs
npm.cmd run build
Pop-Location
```

On macOS/Linux use npm/npx without `.cmd` and ordinary cd commands. Build outputs and dependencies are excluded from the source archive and reproduced locally.

## Known limitations

- Explicit API/demo activity collection, not passive OS monitoring.
- Gmail/CRM/Slack are simulated, with no external integrations or standalone demo apps.
- In-memory state disappears on restart/reset; no persistence or authentication.
- Local single-process MVP, not a production multi-user deployment.
- No automatic email trigger, adaptive learning, or autonomous approval.
- Provider/model access and latency may cause fallback; real Groq verification must be performed with your own key.
- Retry reruns the whole simulation; time savings are estimates.
- The raw activity table can require scrolling; use a wide browser for presentation.

## Further documentation

See [activity API](docs/activity-events.md), [AI understanding](docs/ai-workflow-understanding.md), [controlled execution](docs/controlled-execution.md), [video script](DEMO_VIDEO_SCRIPT.md), and [submission checklist](SUBMISSION_CHECKLIST.md).
