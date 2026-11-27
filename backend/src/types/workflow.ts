import type { WorkflowUnderstanding } from './understanding.ts';
export type WorkflowStatus = 'detected' | 'awaiting_approval' | 'approved' | 'rejected';

export interface WorkflowStep {
  app: string;
  action: string;
  normalizedAction: string;
}

export interface WorkflowCandidate {
  understanding?: WorkflowUnderstanding;
  id: string;
  name: string;
  description: string;
  sequence: WorkflowStep[];
  occurrenceCount: number;
  confidence: number;
  apps: string[];
  firstDetectedAt: string;
  lastDetectedAt: string;
  firstOccurredAt: string;
  lastOccurredAt: string;
  sessionIds: string[];
  status: WorkflowStatus;
  detectionReason: string;
}
