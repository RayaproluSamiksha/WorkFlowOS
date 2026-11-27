import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import { createApp, handleError } from '../src/app.ts';

// Fresh process-local stores and an ephemeral server keep API tests isolated.
const app = createApp();
const server = app.listen(0, 'localhost');
await once(server, 'listening');
const base = 'http://localhost:' + server.address().port;
after(() => new Promise(resolve => server.close(resolve)));
const post = path => fetch(base + path, { method: 'POST' });

test('K: empty snapshot and empty detection are HTTP 200 arrays', async () => {
  for (const response of [await fetch(base + '/api/workflows/detected'), await post('/api/workflows/detect')]) {
    assert.equal(response.status, 200); assert.deepEqual(await response.json(), []);
  }
});
test('K: demo creates actual activity; detection returns expected maximal pattern', async () => {
  assert.deepEqual(await (await fetch(base + '/api/activity')).json(), []);
  const response = await post('/api/activity/demo-workflow');
  assert.equal(response.status, 201);
  const events = await response.json();
  assert.equal(events.length, 15); assert.equal(new Set(events.map(e => e.sessionId)).size, 3);
  assert.ok(events.every(event => event.metadata.demo === true && event.metadata.source === 'demo-workflow'));
  const stored = await (await fetch(base + '/api/activity')).json();
  assert.deepEqual(new Set(stored.map(e => e.id)), new Set(events.map(e => e.id)));
  assert.deepEqual(await (await fetch(base + '/api/workflows/detected')).json(), []);
  const detectedResponse = await post('/api/workflows/detect');
  assert.equal(detectedResponse.status, 200);
  const candidates = await detectedResponse.json();
  assert.equal(candidates.length, 1);
  const candidate = candidates[0];
  assert.deepEqual(candidate.sequence.map(step => step.normalizedAction), ['Gmail:OPEN_EMAIL', 'Gmail:DOWNLOAD_ATTACHMENT', 'CRM:FIND_CUSTOMER', 'CRM:UPDATE_CUSTOMER', 'Slack:SEND_MESSAGE']);
  assert.equal(candidate.occurrenceCount, 3); assert.equal(candidate.sessionIds.length, 3); assert.equal(candidate.status, 'awaiting_approval');
  assert.equal(candidate.confidence, 0.8);
  assert.deepEqual(await (await fetch(base + '/api/workflows/detected')).json(), candidates);
  const repeated = await (await post('/api/workflows/detect')).json();
  assert.equal(repeated.length, 1); assert.equal(repeated[0].id, candidate.id); assert.equal(repeated[0].firstDetectedAt, candidate.firstDetectedAt);
  assert.ok(repeated[0].lastDetectedAt >= candidate.lastDetectedAt);
});
test('new demo batches use new sessions and add evidence instead of duplicate candidates', async () => {
  const events = await (await post('/api/activity/demo-workflow')).json();
  assert.equal(new Set(events.map(e => e.sessionId)).size, 3);
  const candidates = await (await post('/api/workflows/detect')).json();
  assert.equal(candidates.length, 1); assert.equal(candidates[0].occurrenceCount, 6); assert.equal(candidates[0].sessionIds.length, 6);
});
test('malformed JSON returns a clean error; demo is disabled in production', async () => {
  const malformed = await fetch(base + '/api/workflows/detect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' });
  assert.equal(malformed.status, 400); assert.deepEqual(await malformed.json(), { error: 'Malformed JSON body.' });
  const previous = process.env.NODE_ENV;
  try { process.env.NODE_ENV = 'production'; const response = await post('/api/activity/demo-workflow'); assert.equal(response.status, 403); }
  finally { if (previous === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = previous; }
});

test('internal failures expose no stack trace or private error message', async () => {
  const brokenApp = express();
  brokenApp.get('/', () => { throw new Error('private-internal-detail'); });
  brokenApp.use(handleError);
  const brokenServer = brokenApp.listen(0, 'localhost');
  await once(brokenServer, 'listening');
  try {
    const response = await fetch('http://localhost:' + brokenServer.address().port);
    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), { error: 'Internal server error.' });
  } finally { await new Promise(resolve => brokenServer.close(resolve)); }
});
