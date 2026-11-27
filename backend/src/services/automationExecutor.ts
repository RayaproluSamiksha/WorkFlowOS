import type {
  ExecutionStep,
  WorkflowExecution
} from '../types/execution.ts';

import type { GeneratedWorkflow } from '../types/generatedWorkflow.ts';
import { randomUUID } from 'node:crypto';
import { createExecution, updateExecution } from './executionStore.ts';

function createSteps(workflow: GeneratedWorkflow): ExecutionStep[] {
  return workflow.steps.map((step, index) => ({
    step: index + 1,
    app: step.app,
    action: step.action,
    description: step.description,
    status: 'pending'
  }));
}

export function executeWorkflow(
  workflow: GeneratedWorkflow,
  simulateCustomerNotFound = false
): WorkflowExecution {
  if (workflow.status !== 'approved') throw new Error('Workflow must be approved before execution.');
  const execution: WorkflowExecution = {
    id: `execution-${randomUUID()}`,
    workflowId: workflow.id,
    startedAt: new Date().toISOString(),
    status: 'running',
    steps: createSteps(workflow)
  };
  createExecution(execution);
  void runSteps(execution, simulateCustomerNotFound);
  return structuredClone(execution);
}

async function runSteps(execution: WorkflowExecution, simulateCustomerNotFound: boolean) {
  try {
  for (const step of execution.steps) {
    step.status = 'running';
    updateExecution(execution.id, execution);

    await new Promise(resolve => setTimeout(resolve, 700));

    if (simulateCustomerNotFound && step.app.toUpperCase() === 'CRM' && step.action.toUpperCase() === 'FIND_CUSTOMER') {
      step.status = 'failed';
      step.message = 'Customer not found. User intervention required.';
      execution.status = 'waiting_for_user';
      execution.interventionRequired = step.message;
      execution.completedAt = new Date().toISOString();
      updateExecution(execution.id, execution);
      return;
    }
    step.status = 'completed';
    step.message = `${step.app} action simulated successfully in the local demo.`;
    updateExecution(execution.id, execution);
  }

  execution.status = 'completed';
  execution.completedAt = new Date().toISOString();

  } catch {
    execution.status = 'failed';
    execution.completedAt = new Date().toISOString();
    const step = execution.steps.find(item => item.status === 'running');
    if (step) { step.status = 'failed'; step.message = 'Demo execution failed. Later steps were not run.'; }
  }
  updateExecution(execution.id, execution);
}
