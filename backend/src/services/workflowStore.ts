import type { WorkflowUnderstanding } from '../types/understanding.ts';
import { understandingInput } from './workflowUnderstanding.ts';
import type { WorkflowCandidate } from '../types/workflow.ts';
import { getActivities } from './activityStore.ts';
import { discoverWorkflows } from './workflowDiscovery.ts';

let candidates: WorkflowCandidate[] = [];
let resetGeneration = 0;
export function getResetGeneration(): number { return resetGeneration; }
export function clearDetectedWorkflows(): void {
  candidates.length = 0;
  resetGeneration++;
}
export function getDetectedWorkflows(): WorkflowCandidate[] { return structuredClone(candidates); }
export function runDetection(): WorkflowCandidate[] {
  const previous = new Map(candidates.map(candidate => [candidate.id, candidate]));
  const next = discoverWorkflows(getActivities(), new Date().toISOString());
  candidates = next.map(candidate => ({ ...candidate, firstDetectedAt: previous.get(candidate.id)?.firstDetectedAt ?? candidate.firstDetectedAt }));
  candidates = candidates.map(candidate => {
    const old = previous.get(candidate.id);
    return old?.understanding && JSON.stringify(understandingInput(old)) === JSON.stringify(understandingInput(candidate))
      ? { ...candidate, understanding: old.understanding } : candidate;
  });
  return getDetectedWorkflows();
}

export function saveUnderstanding(snapshot: WorkflowCandidate, understanding: WorkflowUnderstanding): boolean {
  const current = candidates.find(candidate => candidate.id === snapshot.id);
  if (!current || JSON.stringify(understandingInput(current)) !== JSON.stringify(understandingInput(snapshot))) return false;
  current.understanding = structuredClone(understanding);
  return true;
}
