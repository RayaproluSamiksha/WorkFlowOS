import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { createApp } from '../src/app.ts';
import { getExecution } from '../src/services/executionStore.ts';

const server = createApp().listen(0, 'localhost');
await once(server, 'listening');
after(() => new Promise(resolve => server.close(resolve)));
const base = 'http://localhost:' + server.address().port + '/api/workflows';
const post = (path, body) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) });
async function finish(id) {
  for (let i = 0; i < 100; i++) {
    const run = await (await fetch(base + '/executions/' + id)).json();
    if (run.status !== 'running') return run;
    await delay(75);
  }
  assert.fail('Execution did not finish');
}

test('approval gate, live progress, intervention, retry, and history', async () => {
  assert.equal((await post('/generated/missing/execute')).status, 404);
  assert.equal((await fetch(base + '/executions/missing')).status, 404);
  await fetch(base.replace('/workflows', '/activity/demo-workflow'), { method: 'POST' });
  const [candidate] = await (await post('/detect')).json();
  const workflow = await (await post('/' + candidate.id + '/generate')).json();
  assert.equal(workflow.name, 'Process Incoming Customer Requests');
  assert.equal(workflow.status, 'awaiting_approval');
  const path = '/generated/' + workflow.id;
  assert.equal((await post(path + '/execute')).status, 409);
  assert.deepEqual(await (await fetch(base + '/executions')).json(), []);
  assert.equal((await post(path + '/approve')).status, 200);
  for (const body of [{ simulateCustomerNotFound: 'true' }, { unexpected: true }, []]) {
    assert.equal((await post(path + '/execute', body)).status, 400);
  }
  const response = await post(path + '/execute', { simulateCustomerNotFound: true });
  assert.equal(response.status, 202);
  const initial = await response.json();
  assert.equal(initial.status, 'running');
  assert.equal(initial.steps[0].status, 'running');
  assert.equal((await post(path + '/execute')).status, 409);
  const stopped = await finish(initial.id);
  assert.equal(stopped.status, 'waiting_for_user');
  assert.deepEqual(stopped.steps.map(step => step.status), ['completed', 'completed', 'failed', 'pending', 'pending']);
  assert.equal(stopped.interventionRequired, 'Customer not found. User intervention required.');
  const clone = getExecution(stopped.id);
  clone.steps[0].status = 'failed';
  assert.equal(getExecution(stopped.id).steps[0].status, 'completed');
  const retry = await (await post(path + '/execute', { simulateCustomerNotFound: false })).json();
  assert.notEqual(retry.id, stopped.id);
  const completed = await finish(retry.id);
  assert.equal(completed.status, 'completed');
  assert.ok(completed.completedAt);
  assert.ok(completed.steps.every(step => step.status === 'completed'));
  const history = await (await fetch(base + '/executions')).json();
  assert.deepEqual(history.map(run => run.status), ['waiting_for_user', 'completed']);
  assert.deepEqual(history[0], stopped);
});
