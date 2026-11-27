import type { WorkflowStep } from './workflow.ts';

export type GeneratedWorkflowStatus = 'draft' | 'awaiting_approval' | 'approved' | 'rejected';

export interface GeneratedWorkflowStep {
  app: string;
  action: string;
  description: string;
}

export interface GeneratedWorkflow {
  id: string;
  candidateId: string;
  name: string;
  description: string;
  trigger: string;
  steps: GeneratedWorkflowStep[];
  conditions: string[];
  source: 'deterministic';
  generatedAt: string;
  status: GeneratedWorkflowStatus;
  version: number;
}
