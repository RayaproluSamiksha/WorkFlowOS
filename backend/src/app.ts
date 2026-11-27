import express from 'express';
import cors from 'cors';
import type { ErrorRequestHandler } from 'express';
import { activityRouter } from './routes/activity.ts';
import { demoRouter } from './routes/demo.ts';
import type { UnderstandingProvider } from './types/understanding.ts';
import { createWorkflowsRouter } from './routes/workflows.ts';

export const handleError: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
  const type = typeof error === 'object' && error !== null && 'type' in error ? error.type : undefined;
  if (type === 'entity.too.large') {
    response.status(413).json({ error: 'Request body exceeds 32 KB.' });
    return;
  }
  if (type === 'entity.parse.failed') {
    response.status(400).json({ error: 'Malformed JSON body.' });
    return;
  }
  console.error('Unhandled request failure.');
  response.status(500).json({ error: 'Internal server error.' });
};

// Kept separate from listen() so API tests can use an ephemeral local port.
export function createApp(provider?: UnderstandingProvider) {
  const app = express();
  app.use(cors({ origin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173' }));
  app.use(express.json({ limit: '32kb' }));
  app.use('/api/activity', activityRouter);
  app.use('/api/demo', demoRouter);
  app.use('/api/workflows', createWorkflowsRouter(provider));
  app.get('/api/health', (_request, response) => {
    response.json({ status: 'ok', service: 'workflowos-backend' });
  });
  app.use(handleError);
  return app;
}
