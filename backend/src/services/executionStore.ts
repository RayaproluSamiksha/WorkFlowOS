import type { WorkflowExecution } from '../types/execution.ts';

const executions: WorkflowExecution[] = [];
export function clearExecutions(): void { executions.length = 0; }

export function getExecutions(): WorkflowExecution[] {
  return structuredClone(executions);
}

export function getExecution(id: string): WorkflowExecution | undefined {
  const execution = executions.find(item => item.id === id);
  return execution ? structuredClone(execution) : undefined;
}

export function createExecution(execution: WorkflowExecution): WorkflowExecution {
  executions.push(structuredClone(execution));
  return structuredClone(execution);
}

export function updateExecution(
  id: string,
  updates: Partial<WorkflowExecution>
): WorkflowExecution | undefined {
  const execution = executions.find(item => item.id === id);

  if (!execution) {
    return undefined;
  }

  Object.assign(execution, structuredClone(updates));
  return structuredClone(execution);
}
