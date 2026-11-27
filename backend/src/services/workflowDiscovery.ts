import { createHash } from 'node:crypto';
import type { WorkflowCandidate, WorkflowStep } from '../types/workflow.ts';
import { compareText, groupSessions, sequenceSignature } from './activityNormalization.ts';
import { nameWorkflow, scoreWorkflow } from './workflowPresentation.ts';

export const MIN_SEQUENCE_LENGTH = 3;
export const MAX_SEQUENCE_LENGTH = 5;
export const MIN_OCCURRENCES = 2;

interface Occurrence {
  sessionId: string;
  start: number;
  end: number;
  startTime: number;
  endTime: number;
  startTimestamp: string;
  endTimestamp: string;
}
interface Pattern {
  signature: string;
  sequence: WorkflowStep[];
  occurrences: Occurrence[];
}

function isFullyExplained(short: Pattern, long: Pattern): boolean {
  if (long.sequence.length <= short.sequence.length || long.occurrences.length !== short.occurrences.length) return false;
  return short.occurrences.every(occurrence => long.occurrences.some(parent => {
    if (parent.sessionId !== occurrence.sessionId || parent.start > occurrence.start || parent.end < occurrence.end) return false;
    const offset = occurrence.start - parent.start;
    return sequenceSignature(long.sequence.slice(offset, offset + short.sequence.length)) === short.signature;
  }));
}

// Pure discovery: the caller supplies detection time, so tests can use a fixed clock.
export function discoverWorkflows(events: readonly unknown[], detectedAt: string): WorkflowCandidate[] {
  const patterns = new Map<string, Pattern>();
  const sessions = groupSessions(events);
  for (const [sessionId, session] of sessions) {
    for (let length = MIN_SEQUENCE_LENGTH; length <= MAX_SEQUENCE_LENGTH; length++) {
      const lastAcceptedEnd = new Map<string, number>();
      for (let start = 0; start + length <= session.length; start++) {
        const window = session.slice(start, start + length);
        const sequence = window.map(({ app, action, normalizedAction }) => ({ app, action, normalizedAction }));
        const signature = sequenceSignature(sequence);
        // A sliding overlap must not count one run as multiple repetitions.
        if (start <= (lastAcceptedEnd.get(signature) ?? -1)) continue;
        lastAcceptedEnd.set(signature, start + length - 1);
        const pattern = patterns.get(signature) ?? { signature, sequence, occurrences: [] };
        const first = window[0];
        const last = window[window.length - 1];
        pattern.occurrences.push({ sessionId, start, end: start + length - 1, startTime: first.time, endTime: last.time, startTimestamp: first.timestamp, endTimestamp: last.timestamp });
        patterns.set(signature, pattern);
      }
    }
  }
  const repeated = [...patterns.values()].filter(pattern => pattern.occurrences.length >= MIN_OCCURRENCES);
  const meaningful = repeated.filter(pattern => !repeated.some(longer => isFullyExplained(pattern, longer)));
  return meaningful.map(pattern => {
    const { sequence, occurrences, signature } = pattern;
    const apps = [...new Set(sequence.map(step => step.app))];
    const sessionIds = [...new Set(occurrences.map(occurrence => occurrence.sessionId))].sort(compareText);
    const first = [...occurrences].sort((a, b) => a.startTime - b.startTime || compareText(a.startTimestamp, b.startTimestamp))[0];
    const last = [...occurrences].sort((a, b) => b.endTime - a.endTime || compareText(a.endTimestamp, b.endTimestamp))[0];
    return {
      id: 'workflow-' + createHash('sha256').update(signature).digest('hex'),
      name: nameWorkflow(sequence),
      description: 'Repeated consecutive sequence detected across ' + apps.join(', ') + '.',
      sequence,
      occurrenceCount: occurrences.length,
      confidence: scoreWorkflow(occurrences.length, sessionIds.length, sequence.length),
      apps,
      firstDetectedAt: detectedAt,
      lastDetectedAt: detectedAt,
      firstOccurredAt: first.startTimestamp,
      lastOccurredAt: last.endTimestamp,
      sessionIds,
      status: 'awaiting_approval' as const,
      detectionReason: 'This sequence occurred ' + occurrences.length + ' times across ' + sessionIds.length + ' session(s), involving ' + apps.join(', ') + '.',
    };
  }).sort((a, b) => b.confidence - a.confidence || b.sequence.length - a.sequence.length || compareText(a.id, b.id));
}
