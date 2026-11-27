import type { WorkflowStep } from '../types/workflow.ts';
import { isRecord, validateActivity } from './activityValidation.ts';

export interface NormalizedActivity extends WorkflowStep {
  id: string;
  sessionId: string;
  timestamp: string;
  time: number;
}

export function normalizeActivity(input: unknown): NormalizedActivity | null {
  if (!isRecord(input) || typeof input.id !== 'string' || !input.id.trim()) return null;
  const parsed = validateActivity(input);
  if (!parsed.ok) return null;
  const { app, action, timestamp, sessionId } = parsed.value;
  return { id: input.id, app, action, normalizedAction: app + ':' + action, timestamp, time: Date.parse(timestamp), sessionId };
}

// JSON tuples avoid delimiter collisions even if app/action contains ':' or arrows.
export function sequenceSignature(sequence: readonly WorkflowStep[]): string {
  return JSON.stringify(sequence.map(step => [step.app, step.action]));
}

export function groupSessions(events: readonly unknown[]): Map<string, NormalizedActivity[]> {
  const sessions = new Map<string, NormalizedActivity[]>();
  for (const event of events) {
    const normalized = normalizeActivity(event);
    if (!normalized) continue;
    const session = sessions.get(normalized.sessionId) ?? [];
    session.push(normalized);
    sessions.set(normalized.sessionId, session);
  }
  for (const session of sessions.values()) {
    session.sort((a, b) => a.time - b.time || compareText(a.id, b.id));
  }
  return sessions;
}

export function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
