import type { WorkflowStep } from '../types/workflow.ts';

export function nameWorkflow(sequence: readonly WorkflowStep[]): string {
  // Preserve app transitions while collapsing adjacent steps in the same app.
  const path = sequence.map(step => step.app).filter((app, index, apps) => index === 0 || app !== apps[index - 1]);
  return path.join(' → ') + ' Workflow';
}

export function scoreWorkflow(occurrences: number, sessions: number, length: number): number {
  const score = 0.5 * Math.min(occurrences / 5, 1)
    + 0.3 * Math.min(sessions / 3, 1)
    + 0.2 * Math.min(length / 5, 1);
  return Math.round(Math.max(0, Math.min(score, 1)) * 100) / 100;
}
