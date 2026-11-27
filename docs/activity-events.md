# Phase 2: Activity events

An ActivityEvent represents one explicitly submitted action. WorkFlowOS does not monitor the operating system.

## Contract

POST /api/activity requires Content-Type: application/json and a JSON object:

~~~json
{
  "app": "Gmail",
  "action": "OPEN_EMAIL",
  "timestamp": "2026-09-26T10:00:00Z",
  "sessionId": "demo-session-1",
  "metadata": { "emailType": "customer_request" }
}
~~~

app, action, and sessionId are required non-empty strings, trimmed on storage, with a 200-character limit each. timestamp must be a real UTC ISO timestamp with seconds and optionally exactly three millisecond digits. The backend normalizes it to ISO milliseconds. metadata is optional and must be a JSON object; its default is {}. The server generates a UUID id; a supplied id is ignored. Other unrecognized fields are ignored.

POST returns HTTP 201 and the created event, including id and metadata. GET /api/activity returns a JSON array, newest received first (not sorted by client timestamp). A maximum of 100 events is retained in process memory; restarting the backend clears them. There is no database, persistence, deduplication, or historical seeding.

Validation errors return HTTP 400 with { error, details }; malformed JSON returns HTTP 400 with { error }. Non-JSON requests return 415. Requests above 32 KB return 413. Unexpected server failures return 500.

## Code organization

backend/src/types/activity.ts defines the backend contract. frontend/src/types/activity.ts mirrors it to keep the two projects independent; update both when changing the contract. backend/src/routes/activity.ts owns the routes, validation, and bounded store. server.ts handles HTTP setup and JSON errors. No dependencies were added.

frontend/src/services/api.ts exports getActivity and createActivity using VITE_API_BASE_URL. ActivityMonitor.tsx shows app, action, local time, session, and expandable metadata. It loads on mount, polls every five seconds, and supports manual refresh. Requests time out after five seconds. Failed refreshes preserve previous events with an error message.

Generate Test Event submits a current-time Gmail OPEN_EMAIL event tagged metadata.source=demo-button. The session ID stays stable while that monitor is mounted. Test events are real API submissions, not captured Gmail actions. The created event is displayed immediately and the list is refreshed from the server.

## Verification commands

Run the backend first (backend directory):
~~~powershell
npm run dev
~~~

In another terminal, from backend:
~~~powershell
node node_modules/typescript/bin/tsc
node --test tests/activity.test.mjs
~~~

From frontend:
~~~powershell
node node_modules/typescript/bin/tsc --noEmit
npm run build --cache ../.npm-cache
node --test tests/api.test.mjs
npm run dev
~~~

The tests create explicitly labeled test events in the temporary store. They cover health compatibility, POST/GET round-trip, required fields, invalid dates and metadata, malformed JSON, content type, payload limits, server-generated IDs, CORS, and the actual frontend API service.

Browser check: open http://localhost:5173, click Generate Test Event, verify a Gmail / OPEN_EMAIL row appears, and expand View metadata to see source=demo-button. Automated browser interaction could not be performed in this environment because no browser provider was available.
