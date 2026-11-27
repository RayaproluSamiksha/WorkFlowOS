import { Router } from 'express';
import { ActivityValidationError, addActivity, getActivities } from '../services/activityStore.ts';
import { generateDemoWorkflow } from '../services/demoWorkflow.ts';

export const activityRouter = Router();
activityRouter.get('/', (_request, response) => { response.json(getActivities()); });
activityRouter.post('/demo-workflow', (_request, response) => {
  if (process.env.NODE_ENV === 'production') {
    response.status(403).json({ error: 'Demo data generation is disabled in production.' });
    return;
  }
  response.status(201).json(generateDemoWorkflow());
});
activityRouter.post('/', (request, response, next) => {
  if (!request.is('application/json')) {
    response.status(415).json({ error: 'Content-Type must be application/json.' });
    return;
  }
  try {
    response.status(201).json(addActivity(request.body));
  } catch (error) {
    if (error instanceof ActivityValidationError) {
      response.status(400).json({ error: error.message, ...(error.details ? { details: error.details } : {}) });
    } else next(error);
  }
});
