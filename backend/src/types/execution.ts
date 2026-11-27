export type ExecutionStatus =
  | 'running'
  | 'completed'
  | 'failed'
  | 'waiting_for_user';

export interface ExecutionStep {
  step: number;
  app: string;
  action: string;
  description: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  message?: string;
}

export interface WorkflowExecution {
  id: string;
  workflowId: string;
  startedAt: string;
  completedAt?: string;
  status: ExecutionStatus;
  steps: ExecutionStep[];
  interventionRequired?: string;
}