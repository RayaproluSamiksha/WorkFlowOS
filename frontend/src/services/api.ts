import type { ActivityEvent, CreateActivityEvent, JsonValue } from '../types/activity';
import type { WorkflowCandidate, WorkflowStep, WorkflowUnderstanding } from '../types/workflow';
import type { GeneratedWorkflow } from '../../../backend/src/types/generatedWorkflow';
import type { WorkflowExecution } from '../../../backend/src/types/execution';
export interface HealthResponse { status: 'ok'; service: 'workflowos-backend'; }
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function isJson(value: unknown): value is JsonValue {
  return value === null || typeof value === 'string' || typeof value === 'boolean'
    || (typeof value === 'number' && Number.isFinite(value))
    || (Array.isArray(value) ? value.every(isJson) : isRecord(value) && Object.values(value).every(isJson));
}
function isActivity(value: unknown): value is ActivityEvent {
  return isRecord(value) && ['id', 'app', 'action', 'timestamp', 'sessionId'].every(key => typeof value[key] === 'string')
    && isRecord(value.metadata) && Object.values(value.metadata).every(isJson);
}
function isStep(value: unknown): value is WorkflowStep {
  return isRecord(value) && typeof value.app === 'string' && typeof value.action === 'string' && typeof value.normalizedAction === 'string';
}
function isStrings(value: unknown): value is string[] { return Array.isArray(value) && value.every(item => typeof item === 'string'); }
function isWorkflow(value: unknown): value is WorkflowCandidate {
  return isRecord(value)
    && ['id', 'name', 'description', 'firstDetectedAt', 'lastDetectedAt', 'firstOccurredAt', 'lastOccurredAt', 'detectionReason'].every(key => typeof value[key] === 'string')
    && Array.isArray(value.sequence) && value.sequence.every(isStep)
    && isStrings(value.apps) && isStrings(value.sessionIds)
    && typeof value.occurrenceCount === 'number' && Number.isInteger(value.occurrenceCount) && value.occurrenceCount >= 2
    && typeof value.confidence === 'number' && value.confidence >= 0 && value.confidence <= 1
    && (value.understanding === undefined || isUnderstanding(value.understanding))
    && ['detected', 'awaiting_approval', 'approved', 'rejected'].some(status => status === value.status);
}

// All network access stays here. VITE_ variables are public configuration, never secrets.
async function request(endpoint: string, method: 'GET' | 'POST' = 'GET', body?: CreateActivityEvent, signal?: AbortSignal): Promise<unknown> {
  const baseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
  if (!baseUrl) throw new Error('Set VITE_API_BASE_URL in frontend/.env and restart Vite.');
  let response: Response;
  try {
    response = await fetch(baseUrl.replace(/\/$/, '') + endpoint, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(5000)]) : AbortSignal.timeout(5000),
    });
  } catch (error) {
    if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) throw new Error('Request timed out or was cancelled. Check the backend and retry.');
    throw new Error('Unable to reach the backend. Check that it is running.');
  }
  let data: unknown;
  try { data = await response.json(); } catch { throw new Error('The backend returned an invalid JSON response.'); }
  if (!response.ok) throw new Error(isRecord(data) && typeof data.error === 'string' ? data.error : 'Request failed (HTTP ' + response.status + ').');
  return data;
}

export async function getHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const data = await request('/api/health', 'GET', undefined, signal);
  if (!isRecord(data) || data.status !== 'ok' || data.service !== 'workflowos-backend') throw new Error('The backend returned an unexpected health response.');
  return { status: data.status, service: data.service };
}
export async function getActivity(): Promise<ActivityEvent[]> {
  const data = await request('/api/activity');
  if (!Array.isArray(data) || !data.every(isActivity)) throw new Error('The backend returned an invalid activity list.');
  return data;
}
export async function createActivity(event: CreateActivityEvent): Promise<ActivityEvent> {
  const data = await request('/api/activity', 'POST', event);
  if (!isActivity(data)) throw new Error('The backend returned an invalid activity event.');
  return data;
}
export async function generateDemoWorkflow(): Promise<ActivityEvent[]> {
  const data = await request('/api/activity/demo-workflow', 'POST');
  if (!Array.isArray(data) || !data.every(isActivity)) throw new Error('The backend returned an invalid demo activity list.');
  return data;
}
export async function getDetectedWorkflows(): Promise<WorkflowCandidate[]> {
  const data = await request('/api/workflows/detected');
  if (!Array.isArray(data) || !data.every(isWorkflow)) throw new Error('The backend returned an invalid workflow list.');
  return data;
}
export async function detectWorkflows(): Promise<WorkflowCandidate[]> {
  const data = await request('/api/workflows/detect', 'POST');
  if (!Array.isArray(data) || !data.every(isWorkflow)) throw new Error('The backend returned an invalid workflow list.');
  return data;
}

function isUnderstanding(value: unknown): value is WorkflowUnderstanding {
  return isRecord(value) && (value.source === 'ai' || value.source === 'fallback')
    && ['intent', 'summary', 'reasoning'].every(key => typeof value[key] === 'string' && (value[key] as string).trim().length > 0 && (value[key] as string).length <= 2000)
    && typeof value.generatedAt === 'string' && Number.isFinite(Date.parse(value.generatedAt))
    && typeof value.confidence === 'number' && Number.isFinite(value.confidence) && value.confidence >= 0 && value.confidence <= 1
    && isStrings(value.confidenceFactors) && value.confidenceFactors.length > 0 && value.confidenceFactors.length <= 5
    && value.confidenceFactors.every(factor => factor.trim().length > 0 && factor.length <= 500)
    && (value.notice === undefined || typeof value.notice === 'string');
}
export async function understandWorkflow(id: string): Promise<WorkflowUnderstanding> {
  const data = await request('/api/workflows/' + encodeURIComponent(id) + '/understand', 'POST');
  if (!isUnderstanding(data)) throw new Error('The backend returned an invalid workflow interpretation. Please retry.');
  return data;
}
function isGeneratedWorkflow(value: unknown): value is GeneratedWorkflow {
  if (!isRecord(value)) return false;

  return typeof value.id === 'string'
    && typeof value.candidateId === 'string'
    && typeof value.name === 'string'
    && typeof value.description === 'string'
    && typeof value.trigger === 'string'
    && Array.isArray(value.steps)
    && value.steps.every(step =>
      isRecord(step)
      && typeof step.app === 'string'
      && typeof step.action === 'string'
      && typeof step.description === 'string'
    )
    && Array.isArray(value.conditions)
    && value.conditions.every(condition => typeof condition === 'string')
    && value.source === 'deterministic'
    && typeof value.generatedAt === 'string'
    && typeof value.status === 'string'
    && ['draft', 'awaiting_approval', 'approved', 'rejected'].includes(value.status)
    && typeof value.version === 'number';
}

export async function generateWorkflow(id: string): Promise<GeneratedWorkflow> {
  const data = await request(
    '/api/workflows/' + encodeURIComponent(id) + '/generate',
    'POST'
  );

  if (!isGeneratedWorkflow(data)) {
    throw new Error('The backend returned an invalid generated workflow.');
  }

  return data;
}

export async function approveWorkflow(id: string): Promise<GeneratedWorkflow> {
  const data = await request(
    '/api/workflows/generated/' + encodeURIComponent(id) + '/approve',
    'POST'
  );

  if (!isGeneratedWorkflow(data)) {
    throw new Error('The backend returned an invalid approved workflow.');
  }

  return data;
}

export async function rejectWorkflow(id: string): Promise<GeneratedWorkflow> {
  const data = await request(
    '/api/workflows/generated/' + encodeURIComponent(id) + '/reject',
    'POST'
  );

  if (!isGeneratedWorkflow(data)) {
    throw new Error('The backend returned an invalid rejected workflow.');
  }

  return data;
}
export async function executeWorkflow(id: string): Promise<WorkflowExecution> {
  const data = await request(
    '/api/workflows/generated/' + encodeURIComponent(id) + '/execute',
    'POST'
  );

  if (!isWorkflowExecution(data)) {
    throw new Error('The backend returned an invalid workflow execution.');
  }

  return data;
}