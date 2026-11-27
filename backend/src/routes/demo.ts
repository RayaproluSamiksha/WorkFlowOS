import { Router } from 'express';
import { clearActivities } from '../services/activityStore.ts';
import { clearDetectedWorkflows } from '../services/workflowStore.ts';
import { clearGeneratedWorkflows } from '../services/generatedWorkflowStore.ts';
import { clearExecutions, getExecutions } from '../services/executionStore.ts';

export const demoRouter = Router();
demoRouter.post('/reset', (_request, response) => {
  if (process.env.NODE_ENV === 'production') {
    return response.status(403).json({ error: 'Demo reset is disabled in production.' });
  }
  if (getExecutions().some(execution => execution.status === 'running')) {
    return response.status(409).json({ error: 'An execution is running. Wait for it to stop before resetting the demo.' });
  }
  // No awaits: the guard and all four clears run together in this process.
  clearActivities();
  clearDetectedWorkflows();
  clearGeneratedWorkflows();
  clearExecutions();
  return response.json({ status: 'reset' });
});
