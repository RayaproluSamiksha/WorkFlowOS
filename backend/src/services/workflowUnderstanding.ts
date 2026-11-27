import type { WorkflowCandidate } from '../types/workflow.ts';
import type { UnderstandingInput, UnderstandingProvider, WorkflowUnderstanding } from '../types/understanding.ts';
import { fallbackInterpretation } from './workflowFallback.ts';
import { validateInterpretation } from './understandingValidation.ts';
import { configuredProvider } from './understandingProvider.ts';

export const PROVIDER_TIMEOUT_MS = 3500;
export function understandingInput(candidate: WorkflowCandidate): UnderstandingInput {
  return {
    sequence: candidate.sequence.map(({ app, action }) => ({ app, action })),
    occurrenceCount: candidate.occurrenceCount, sessionCount: candidate.sessionIds.length,
    detectionConfidence: candidate.confidence,
  };
}
export async function understandCandidate(candidate: WorkflowCandidate, provider: UnderstandingProvider | undefined = configuredProvider(), timeoutMs = PROVIDER_TIMEOUT_MS): Promise<WorkflowUnderstanding> {
  const input = understandingInput(candidate);
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    if (provider) {
      const timeout = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => { controller.abort(); reject(new Error('Provider timeout.')); }, timeoutMs);
      });
      const raw = await Promise.race([provider.interpret(structuredClone(input), controller.signal), timeout]);
      return { ...validateInterpretation(raw, input), source: 'ai', generatedAt: new Date().toISOString() };
    }
  } catch {
    // Never log or serialize provider errors, credentials, or response bodies.
  } finally { if (timer) clearTimeout(timer); }
  return {
    ...fallbackInterpretation(input), source: 'fallback', generatedAt: new Date().toISOString(),
    notice: provider ? 'AI understanding was unavailable or invalid. A deterministic fallback is shown; you can retry.' : 'AI is disabled or not configured. A deterministic fallback is shown.',
  };
}
