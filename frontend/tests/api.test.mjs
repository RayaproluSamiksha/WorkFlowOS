import test, { after } from 'node:test';
import { once } from 'node:events';
import { createApp } from '../../backend/src/app.ts';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
import { setTimeout as delay } from 'node:timers/promises';

// Exercise the real frontend service against a fresh local backend; no external server or key required.
process.env.AI_PROVIDER = 'fallback';
delete process.env.GEMINI_API_KEY;
const server = createApp().listen(0, 'localhost');
await once(server, 'listening');
after(() => new Promise(resolve => server.close(resolve)));
const base = 'http://localhost:' + server.address().port;
const source = (await readFile('src/services/api.ts', 'utf8')).replaceAll('import.meta.env.VITE_API_BASE_URL', JSON.stringify(base));
const javascript = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const api = await import('data:text/javascript;base64,' + Buffer.from(javascript).toString('base64'));
test('frontend service posts an explicit demo event and retrieves it', async () => {
  const event = await api.createActivity({ app: 'Gmail', action: 'OPEN_EMAIL', timestamp: new Date().toISOString(), sessionId: 'frontend-service-test', metadata: { source: 'frontend-service-test' } });
  const events = await api.getActivity();
  assert.deepEqual(events.find(item => item.id === event.id), event);
});

test('frontend demo and discovery APIs use the same raw activity', async () => {
  const demo = await api.generateDemoWorkflow();
  assert.equal(demo.length, 15);
  const activity = await api.getActivity();
  assert.ok(demo.every(event => activity.some(stored => stored.id === event.id)));
  const candidates = await api.detectWorkflows();
  const candidate = candidates.find(item => item.sequence.map(step => step.normalizedAction).join('|') === 'Gmail:OPEN_EMAIL|Gmail:DOWNLOAD_ATTACHMENT|CRM:FIND_CUSTOMER|CRM:UPDATE_CUSTOMER|Slack:SEND_MESSAGE');
  assert.ok(candidate);
  assert.ok(candidate.occurrenceCount >= 3);
  assert.equal(candidate.status, 'awaiting_approval');
  assert.deepEqual(await api.getDetectedWorkflows(), candidates);
});

test('frontend understands the discovered demo without an API key and retrieves stored fallback', async () => {
  const candidate = (await api.detectWorkflows()).find(item => item.sequence.length === 5);
  assert.ok(candidate);
  const result = await api.understandWorkflow(candidate.id);
  assert.equal(result.source, 'fallback');
  assert.equal(result.intent, 'Process incoming customer requests');
  const stored = (await api.getDetectedWorkflows()).find(item => item.id === candidate.id);
  assert.equal(stored.status, 'awaiting_approval');
  assert.deepEqual(stored.understanding, result);
});

test('frontend execution API validates live progress and stored intervention', async () => {
  const candidate = (await api.getDetectedWorkflows()).find(item => item.sequence.length === 5);
  const workflow = await api.generateWorkflow(candidate.id);
  await assert.rejects(api.executeWorkflow(workflow.id), /must be approved/);
  await api.approveWorkflow(workflow.id);
  assert.equal((await api.getGeneratedWorkflows())[0].status, 'approved');
  const started = await api.executeWorkflow(workflow.id, true);
  assert.equal(started.status, 'running');
  let run = started;
  for (let i = 0; i < 60 && run.status === 'running'; i++) { await delay(100); run = await api.getExecution(started.id); }
  assert.equal(run.status, 'waiting_for_user');
  assert.deepEqual(run.steps.map(step => step.status), ['completed', 'completed', 'failed', 'pending', 'pending']);
  assert.deepEqual(await api.getExecutions(), [run]);
});

test('frontend reset API clears all demo data and fresh generation requires approval', async () => {
  await api.resetDemo();
  assert.deepEqual(await api.getActivity(), []);
  assert.deepEqual(await api.getDetectedWorkflows(), []);
  assert.deepEqual(await api.getGeneratedWorkflows(), []);
  assert.deepEqual(await api.getExecutions(), []);
  await api.resetDemo();
  await api.generateDemoWorkflow();
  const [candidate] = await api.detectWorkflows();
  const workflow = await api.generateWorkflow(candidate.id);
  assert.equal(workflow.status, 'awaiting_approval');
  await assert.rejects(api.executeWorkflow(workflow.id), /must be approved/);
});

test('frontend reset surfaces backend refusal and retains existing data', async () => {
  const previous = process.env.NODE_ENV;
  const before = await api.getGeneratedWorkflows();
  try {
    process.env.NODE_ENV = 'production';
    await assert.rejects(api.resetDemo(), /disabled in production/);
    assert.deepEqual(await api.getGeneratedWorkflows(), before);
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
});
