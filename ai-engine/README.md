# AI understanding boundary

The runtime is in backend/src/services/workflowUnderstanding.ts and understandingProvider.ts. Groq and Gemini adapters use native fetch, grounded validation and deterministic fallback. Detection is separate. No separate package/process is required. See [AI guide](../docs/ai-workflow-understanding.md).
