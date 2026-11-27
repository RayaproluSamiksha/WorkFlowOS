import { Router } from 'express';
import {
  getDetectedWorkflows,
  getResetGeneration,
  runDetection,
  saveUnderstanding
} from '../services/workflowStore.ts';
import { understandCandidate } from '../services/workflowUnderstanding.ts';
import type { UnderstandingProvider } from '../types/understanding.ts';
import {
  approveGeneratedWorkflow,
  generateWorkflow,
  getGeneratedWorkflow,
  getGeneratedWorkflows,
  rejectGeneratedWorkflow
} from '../services/generatedWorkflowStore.ts';
import { executeWorkflow } from '../services/automationExecutor.ts';
import { getExecution, getExecutions } from '../services/executionStore.ts';

export function createWorkflowsRouter(provider?: UnderstandingProvider) {
  const router = Router();

  router.get('/executions', (_request, response) => response.json(getExecutions()));
  router.get('/executions/:id', (request, response) => {
    const execution = getExecution(request.params.id);
    if (!execution) return response.status(404).json({ error: 'Execution not found.' });
    return response.json(execution);
  });

  router.get('/detected', (_request, response) => {
    response.json(getDetectedWorkflows());
  });

  router.post('/detect', (_request, response) => {
    response.json(runDetection());
  });

  router.get('/generated', (_request, response) => {
    response.json(getGeneratedWorkflows());
  });

  router.post('/:id/understand', async (request, response) => {
    if (!/^workflow-[a-f0-9]{64}$/.test(request.params.id)) {
      response.status(400).json({ error: 'Invalid workflow ID.' });
      return;
    }

    if (
      Object.keys(request.query).length ||
      (request.body !== undefined &&
        (request.body === null ||
          typeof request.body !== 'object' ||
          Array.isArray(request.body) ||
          Object.keys(request.body).length))
    ) {
      response.status(400).json({
        error: 'Understanding accepts no input fields; it uses the stored candidate.'
      });
      return;
    }

    if (
      ((request.headers['content-length'] &&
        request.headers['content-length'] !== '0') ||
        request.headers['transfer-encoding']) &&
      !request.is('application/json')
    ) {
      response.status(415).json({
        error: 'Content-Type must be application/json.'
      });
      return;
    }

    const candidate = getDetectedWorkflows().find(
      item => item.id === request.params.id
    );

    if (!candidate) {
      response.status(404).json({
        error: 'Workflow candidate not found. Run detection and retry.'
      });
      return;
    }

    try {
      const generation = getResetGeneration();
      const understanding = await understandCandidate(candidate, provider);

      if (generation !== getResetGeneration() || !saveUnderstanding(candidate, understanding)) {
        response.status(409).json({
          error: 'Workflow evidence changed. Refresh candidates and retry.'
        });
        return;
      }

      response.json(understanding);
    } catch {
      response.status(503).json({
        error: 'Unable to understand this workflow. Please retry.'
      });
    }
  });

  router.post('/:id/generate', (request, response) => {
    if (!/^workflow-[a-f0-9]{64}$/.test(request.params.id)) {
      response.status(400).json({ error: 'Invalid workflow ID.' });
      return;
    }

    const candidate = getDetectedWorkflows().find(
      item => item.id === request.params.id
    );

    if (!candidate) {
      response.status(404).json({
        error: 'Workflow candidate not found. Run detection and retry.'
      });
      return;
    }

    const workflow = generateWorkflow(candidate);
    response.status(201).json(workflow);
  });

  router.post('/generated/:id/approve', (request, response) => {
    const workflow = getGeneratedWorkflow(request.params.id);

    if (!workflow) {
      response.status(404).json({
        error: 'Generated workflow not found.'
      });
      return;
    }

    const approved = approveGeneratedWorkflow(request.params.id);

    if (!approved) {
      response.status(409).json({
        error: 'Workflow cannot be approved in its current state.'
      });
      return;
    }

    response.json(approved);
  });

  router.post('/generated/:id/reject', (request, response) => {
    const workflow = getGeneratedWorkflow(request.params.id);

    if (!workflow) {
      response.status(404).json({
        error: 'Generated workflow not found.'
      });
      return;
    }

    const rejected = rejectGeneratedWorkflow(request.params.id);

    if (!rejected) {
      response.status(409).json({
        error: 'Workflow cannot be rejected in its current state.'
      });
      return;
    }

    response.json(rejected);
  });
  router.post('/generated/:id/execute', async (req, res) => {
    const workflow = getGeneratedWorkflow(req.params.id);

    if (!workflow) {
      return res.status(404).json({
        error: 'Generated workflow not found.'
    });
  }

    if (workflow.status !== 'approved') {
      return res.status(409).json({
        error: 'Workflow must be approved before it can be executed.'
    });
  }

  const body = req.body ?? {};
  if (typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).some(key => key !== 'simulateCustomerNotFound') ||
      (body.simulateCustomerNotFound !== undefined && typeof body.simulateCustomerNotFound !== 'boolean')) {
    return res.status(400).json({ error: 'Only the boolean simulateCustomerNotFound option is accepted.' });
  }
  if (getExecutions().some(item => item.workflowId === workflow.id && item.status === 'running')) {
    return res.status(409).json({ error: 'This workflow is already running. Check execution history.' });
  }
  const execution = executeWorkflow(workflow, body.simulateCustomerNotFound === true);

  return res.status(202).json(execution);
  });

  return router;
}

export const workflowsRouter = createWorkflowsRouter();
