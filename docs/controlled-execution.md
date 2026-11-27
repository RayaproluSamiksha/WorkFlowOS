# Phase 6 — Controlled execution

All actions are simulated locally. No email is opened, file downloaded, CRM record changed, or Slack message sent in an external service. Data is in memory and resets on backend restart.

## Walkthrough

1. Start the backend and frontend using the root README.
2. Generate Demo Workflow, then Run Detection.
3. Understand Workflow (fallback works without an AI key).
4. Generate Workflow and review its trigger, steps, and safety condition.
5. Approve Workflow, then Execute Workflow. Approval alone never executes.
6. Watch each step progress. Open Demo Analytics & Execution History for saved results.
7. Enable Simulate CRM Customer Not Found and execute again. Both Gmail steps complete, CRM lookup fails, and later steps are not run.
8. Retry after intervention starts a new run with a simulated available customer. It reruns all steps and preserves the interrupted attempt.

## API

- `POST /api/workflows/generated/:id/execute`: approved workflows only (otherwise 409). Optional JSON body: `{ "simulateCustomerNotFound": true }`. Returns 202 with a running execution. A second concurrent run of the same workflow returns 409.
- `GET /api/workflows/executions`: execution history, oldest first.
- `GET /api/workflows/executions/:id`: current progress or final result, 404 for unknown IDs.

The frontend polls stored execution progress; it does not animate invented completion. Failed lookup yields `waiting_for_user`, failed lookup step, and pending later steps displayed as Not run. No automatic retry takes place. Read failures retry polling, never execution.

Analytics count actual demo attempts. Success rate is completed / (completed + failed + waiting_for_user); running attempts are excluded. Estimated time saved is an explicitly simulated 2 minutes per successful attempt, not measured productivity. Retried attempts count separately.

## Verification

In both backend and frontend folders run `npx tsc --noEmit`, `node --test tests/*.test.mjs`, and `npm run build`.
