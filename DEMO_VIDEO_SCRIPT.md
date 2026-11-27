# WorkFlowOS — 4 minute 45 second demo video

Presenter: RAYAPROLU SAMIKSHA | Registration: 1CR24AI103

## Before recording

Start both servers. Configure Groq privately and verify an actual AI interpretation before promising a live AI demonstration. Never show .env, keys, terminal environment dumps, or account credentials. If Groq is unavailable, use the alternate narration below. Use a wide browser, readable zoom, and hide unrelated tabs. Prepare one successful run for the opening. After the opening, Reset Demo before recording the full flow. Do not claim that mocked tests verify live Groq access.

| Time | Show on screen | Exact narration |
|---|---|---|
| 0:00–0:20 | Completed five-step execution and history. Start with the working output, not slides. | “This is WorkFlowOS processing a customer-request workflow: open an email, download an attachment, find and update a customer, then notify the team. All five actions completed in our controlled local simulation. No external Gmail, CRM, or Slack account was changed.” |
| 0:20–0:40 | Reset Demo, confirmation, empty dashboard. | “I’m Rayaprolu Samiksha. People repeat the same work across applications. WorkFlowOS identifies that repetition and proposes a workflow for review. I’ll reset the demo so you can see the complete input-to-output process.” |
| 0:40–1:10 | Generate Demo Workflow, then Activity Monitor. Briefly point to app/action/session columns. | “The input is fifteen explicitly generated activity events: three sessions of the same five-step task. These are labeled demo events. This MVP accepts submitted activity; it does not secretly monitor the operating system.” |
| 1:10–1:35 | Run Detection; show five-step candidate, three repetitions and discovery reason. | “The detector groups events by session and looks for consecutive sequences of three to five actions repeated at least twice. It finds this Gmail-to-CRM-to-Slack pattern. Detection is deterministic, and these repetition counts explain why the workflow was suggested.” |
| 1:35–2:05 | Understand Workflow; show source label, intent, reasoning and confidence. | “The understanding layer sends the action sequence and repetition evidence to Groq and validates the structured response. Here the likely intent is processing incoming customer requests. The AI explains a detected pattern; it does not approve or execute it. Confidence is a heuristic assessment.” |
| 2:05–2:35 | Generate Workflow; show trigger, generated steps, safety condition, Approve and Reject buttons. | “Generation turns the pattern into a reviewable workflow. The proposed trigger is a customer-request email, but this demo starts manually. I can inspect every step and reject it. The safety condition says to stop if the customer cannot be found. Execution is not available until approval.” |
| 2:35–3:00 | Approve Workflow, then Execute Workflow. Keep progress panel visible throughout the short run. | “I approve this workflow, then explicitly execute it. The backend enforces approval and records real progress through simulated actions. Approval itself does not start execution. Each completed step is reflected in the dashboard.” |
| 3:00–3:30 | Enable Simulate CRM Customer Not Found; Execute; show stopped state. | “Now I’ll demonstrate a controlled failure. The Gmail steps complete, but customer lookup fails. The workflow requests intervention and does not update the customer or send the notification. This is an intentional safety stop.” |
| 3:30–3:50 | Retry after intervention; successful completion. | “After the simulated intervention, I explicitly retry. This is a fresh attempt that reruns the steps with the customer available. The previous stopped attempt remains in history.” |
| 3:50–4:15 | Analytics/history: 3 runs, 2 successes, 1 intervention, 67%, 4 minutes. | “History shows both outcomes. Two of three attempts completed, giving a sixty-seven percent success rate. Four minutes saved is a clearly labeled demo estimate, based on two minutes per successful run; it is not measured productivity.” |
| 4:15–4:45 | README architecture diagram, then return to dashboard. Do not open .env. | “The implementation uses React and TypeScript, an Express backend, in-memory stores, deterministic detection and generation, and optional Groq understanding through native fetch. It has approval enforcement, failure handling, retry, and a safe demo reset. External integrations, persistence, and adaptive learning are future work. WorkFlowOS doesn’t ask people to learn automation. It learns how people work.” |

## Alternate AI narration if fallback is visible

Replace the 1:35–2:05 narration with: “Groq is supported, but this run is using the clearly labeled deterministic fallback because AI is unavailable or not configured. The explanation is grounded in the same recorded sequence. The demo remains usable without a key. I am not claiming this output came from a live AI call.”

Do not label fallback output as Groq output. If the submission requires a live AI demonstration, privately resolve configuration and record the AI interpretation successfully before submission. Keep the actual recording within 4–5 minutes; rehearse scrolling and narration so the short execution progress is visible.
