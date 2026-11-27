# Phase 4: AI workflow understanding

WorkFlowOS notices a repeated pattern; understanding explains the task it may represent. Understanding operates only on an existing, deterministically detected candidate. It cannot create activity, approve candidates, or execute anything.

## Architecture

Explicit activity collection → deterministic repetition detection → workflow understanding.
Workflow generation, approval, and controlled simulated execution are implemented in the backend. Adaptive learning remains future work.

- The existing activity store and detector are unchanged.
- POST /api/workflows/:id/understand looks up a candidate and calls workflowUnderstanding.ts.
- UnderstandingProvider is a small interface; the Gemini and Groq adapters use native fetch, with no new dependencies.
- workflowFallback.ts provides a deterministic, evidence-based interpretation.
- understandingValidation.ts checks JSON shape, lengths, numeric bounds, and grounding.
- The optional understanding field lives on the in-memory candidate. GET /api/workflows/detected includes it. Restarting clears it. Re-running detection keeps it only when relevant evidence is unchanged.
- In-flight results are rejected with 409 if the candidate disappears or its evidence changes. No independent unbounded interpretation store is introduced.

## API

POST /api/workflows/:id/understand accepts no body, or an empty JSON object. It does not accept candidate content, instructions, or approval changes. IDs must match workflow- followed by 64 lowercase hexadecimal characters.

200 returns intent, summary, reasoning, confidence (0–1), confidenceFactors, source (ai or fallback), generatedAt, and an optional safe notice. Every POST retries understanding; semantic fallback fields are deterministic for the same evidence, while generatedAt reflects the new call.

400: invalid ID, malformed JSON, body fields or query parameters.
404: stored candidate is missing.
409: evidence changed during understanding; refresh and retry.
413: request exceeds the existing 32 KB limit.
415: a nonempty request body has an unsupported content type.
503: unexpected understanding failure; retry is safe.

Provider failure normally returns HTTP 200 with an explicitly labeled fallback and a safe notice, not a failed HTTP response. The original candidate fields and approval status are preserved.

## Provider configuration

Set backend/.env only, using backend/.env.example:

~~~dotenv
AI_PROVIDER=fallback
GEMINI_API_KEY=
AI_MODEL=
~~~

No key is needed for the demo. To enable Gemini, set AI_PROVIDER=gemini, GEMINI_API_KEY to your private key, and AI_MODEL to a model available to your account that supports structured JSON. Restart the backend. Unknown providers, missing configuration, and invalid model identifiers select fallback. Never put keys in VITE_ variables or source control.

The adapter uses the Gemini generateContent REST API with responseMimeType and responseJsonSchema. See [Google's structured-output documentation](https://ai.google.dev/gemini-api/docs/generate-content/structured-output?hl=en). No paid provider call is required by tests.

To use Groq instead, configure backend/.env privately:

~~~dotenv
AI_PROVIDER=groq
GROQ_API_KEY=your_private_key
AI_MODEL=openai/gpt-oss-20b
~~~

`your_private_key` is a placeholder, not a usable credential. Restart the backend after changing .env; the existing Node --env-file=.env option loads it. Do not use VITE_ variables for credentials. AI_PROVIDER=fallback remains the no-key option. Groq reads GROQ_API_KEY; Gemini continues to read GEMINI_API_KEY.

Groq uses POST https://api.groq.com/openai/v1/chat/completions with Bearer authentication, system/user messages, and response_format.type=json_schema with strict=true and the existing interpretation schema. Namespaced model IDs containing / are accepted for Groq. The recommended model supports strict structured output; account/model availability still requires live verification. See [Groq structured outputs](https://console.groq.com/docs/structured-outputs).

The existing local interpretation validation, 3.5-second timeout, AbortSignal, and deterministic fallback also apply to Groq. Missing configuration, HTTP errors, refusals, incomplete responses, invalid JSON, and invalid interpretations fall back safely. Groq adapter tests use mocked fetch only and send no real API requests.

## Input minimization and grounded output

Only ordered app/action labels, occurrence count, session count, and discovery confidence are sent. Event metadata, email contents, customer IDs, session IDs, candidate IDs, and timestamps are omitted.

For this MVP the AI selects between evidence-derived intent options, selects supported confidence factors, and assesses confidence. Summary and reasoning are constrained to evidence-derived strings. The same constraints are enforced locally after parsing. This intentionally limits creative prose: schema validation alone would not prevent invented apps, actions, or claims of successful execution. Candidate labels are treated as untrusted data in the prompt and rendered as escaped text in React. Labels themselves are sent to the provider; do not put private message content in app/action labels.

Confidence is an explainable heuristic assessment, not a calibrated probability. Fallback confidence is discovery confidence capped at 0.85 for the recognized full pattern or 0.60 for unknown patterns. Repetition is evidence of recurrence, not proof of user intent or external success.

## Example

The stored sequence Gmail:OPEN_EMAIL → Gmail:DOWNLOAD_ATTACHMENT → CRM:FIND_CUSTOMER → CRM:UPDATE_CUSTOMER → Slack:SEND_MESSAGE repeated three times across three sessions yields:

~~~json
{
  "source": "fallback",
  "intent": "Process incoming customer requests",
  "summary": "This pattern appears to process customer requests: open an email in Gmail, download its attachment, find and update a customer in CRM, then send a message in Slack. The business purpose is inferred, not confirmed.",
  "reasoning": "The deterministic detector found this consecutive sequence 3 times across 3 session(s), suggesting a recurring task. This interpretation does not confirm any external outcome.",
  "confidence": 0.8,
  "confidenceFactors": [
    "3 observed repetitions across 3 session(s).",
    "5 consecutive recorded actions support the sequence.",
    "The exact email, customer-record, and messaging sequence supports a customer-request hypothesis.",
    "Intent is inferred from action labels; no message contents or outcomes were inspected."
  ],
  "generatedAt": "2026-09-26T12:00:00.000Z",
  "notice": "AI is disabled or not configured. A deterministic fallback is shown."
}
~~~

Other sequences get literal descriptions of their own steps and a conservative intent; they never inherit the Gmail/CRM/Slack description.

## Reliability and safety

Provider calls have a 3.5-second deadline and an abort signal, leaving room within the existing frontend five-second timeout. Throws, HTTP errors, refusals, truncated output, invalid JSON, invalid shape, or unsupported prose all select fallback. Raw provider errors, headers, responses, keys, and stack traces are not logged or returned. A previous interpretation remains visible if a subsequent request fails; the UI provides retry and labels AI and fallback sources separately. Concurrent requests do not change approval status; the last completed interpretation for unchanged evidence is stored.

## Demo and verification

1. Start backend and frontend as described in the root README, leaving AI_PROVIDER=fallback.
2. Generate Demo Workflow; inspect the 15 explicitly simulated activity events.
3. Run Detection; inspect the five-step Gmail → CRM → Slack candidate.
4. Select Understand Workflow; see Deterministic fallback, intent, summary, reasoning, confidence, and factors. Approval remains Awaiting approval.
5. Retry understanding to demonstrate deterministic content.

From backend/: node node_modules/typescript/bin/tsc --noEmit and node --test tests/*.test.mjs.
From frontend/: node node_modules/typescript/bin/tsc --noEmit, node --test tests/*.test.mjs, and npm run build.
Frontend integration tests start a fresh ephemeral backend with AI_PROVIDER=fallback and no API key, so they need neither a running dev server nor an API key. Backend tests also use ephemeral servers and stub providers.

## Scope and limitations

No real Gmail, CRM, Slack, Playwright, OS monitoring, database, RAG, embeddings, or multi-agent orchestration. Workflow generation, approval, and simulated execution are implemented separately from AI understanding. In-memory evidence disappears on restart. Actual provider quality and account/model availability require a separately configured live key. Authentication and production deployment controls remain outside this local hackathon MVP.