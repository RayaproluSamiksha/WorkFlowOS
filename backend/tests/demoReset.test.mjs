import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { createApp } from '../src/app.ts';
import { fallbackInterpretation } from '../src/services/workflowFallback.ts';

let pendingProvider;
const provider = { interpret: async input => {
  if (pendingProvider) await pendingProvider();
  return JSON.stringify(fallbackInterpretation(input));
} };
const server = createApp(provider).listen(0, 'localhost');
await once(server, 'listening');
after(() => new Promise(resolve => server.close(resolve)));
const base = 'http://localhost:' + server.address().port;
const post = path => fetch(base + path, { method: 'POST' });
const get = async path => (await fetch(base + path)).json();
const paths = ['/api/activity', '/api/workflows/detected', '/api/workflows/generated', '/api/workflows/executions'];
const snapshot = () => Promise.all(paths.map(get));
async function seed() {
  await post('/api/activity/demo-workflow');
  const [candidate] = await (await post('/api/workflows/detect')).json();
  const workflow = await (await post('/api/workflows/' + candidate.id + '/generate')).json();
  return { candidate, workflow };
}

test('running execution blocks reset without clearing any store; stopped run can be reset', async () => {
  const { workflow } = await seed();
  await post('/api/workflows/generated/' + workflow.id + '/approve');
  const run = await (await post('/api/workflows/generated/' + workflow.id + '/execute')).json();
  assert.equal((await post('/api/demo/reset')).status, 409);
  const retained = await snapshot();
  assert.ok(retained.every(items => items.length > 0));
  assert.equal(retained[2][0].status, 'approved');
  assert.equal(retained[3][0].id, run.id);
  let status = 'running';
  for (let i = 0; i < 100 && status === 'running'; i++) {
    await delay(75);
    status = (await get('/api/workflows/executions/' + run.id)).status;
  }
  assert.equal(status, 'completed');
  assert.equal((await post('/api/demo/reset')).status, 200);
  assert.deepEqual(await snapshot(), [[], [], [], []]);
});

test('reset clears manual activity and understanding, is repeatable, and restores approval requirement', async () => {
  const { candidate, workflow } = await seed();
  await post('/api/workflows/' + candidate.id + '/understand');
  await post('/api/workflows/generated/' + workflow.id + '/approve');
  await fetch(base + '/api/activity', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ app: 'Editor', action: 'SAVE', timestamp: new Date().toISOString(), sessionId: 'manual' }) });
  for (let i = 0; i < 2; i++) {
    const response = await post('/api/demo/reset');
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'reset' });
    assert.deepEqual(await snapshot(), [[], [], [], []]);
  }
  const fresh = await seed();
  assert.equal(fresh.workflow.id, workflow.id);
  assert.equal(fresh.workflow.status, 'awaiting_approval');
  assert.equal(fresh.candidate.understanding, undefined);
  assert.equal((await post('/api/workflows/generated/' + workflow.id + '/execute')).status, 409);
});

test('production reset is forbidden and preserves all state', async () => {
  const before = await snapshot();
  const previous = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = 'production';
    assert.equal((await post('/api/demo/reset')).status, 403);
    assert.deepEqual(await snapshot(), before);
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
});

test('understanding started before reset cannot attach to an identical recreated candidate', async () => {
  await post('/api/demo/reset');
  const { candidate } = await seed();
  let entered;
  let release;
  const started = new Promise(resolve => { entered = resolve; });
  const gate = new Promise(resolve => { release = resolve; });
  pendingProvider = () => { entered(); return gate; };
  const responsePromise = post('/api/workflows/' + candidate.id + '/understand');
  try {
    await started;
    assert.equal((await post('/api/demo/reset')).status, 200);
    const fresh = await seed();
    assert.equal(fresh.candidate.id, candidate.id);
    assert.equal(fresh.candidate.occurrenceCount, candidate.occurrenceCount);
    release();
    assert.equal((await responsePromise).status, 409);
    assert.equal((await get('/api/workflows/detected'))[0].understanding, undefined);
  } finally { release(); pendingProvider = undefined; }
  assert.equal((await post('/api/workflows/' + candidate.id + '/understand')).status, 200);
  assert.equal((await get('/api/workflows/detected'))[0].understanding.source, 'ai');
});
