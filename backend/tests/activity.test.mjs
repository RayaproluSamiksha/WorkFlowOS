import test from 'node:test';
import assert from 'node:assert/strict';
const base = process.env.TEST_API_URL ?? 'http://localhost:3001';
const sample = { app: 'Gmail', action: 'OPEN_EMAIL', timestamp: new Date().toISOString(), sessionId: 'api-test-' + Date.now(), metadata: { source: 'automated-api-test', emailType: 'customer_request' } };
const post = (body) => fetch(base + '/api/activity', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
test('health endpoint stays compatible', async () => {
  const response = await fetch(base + '/api/health');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok', service: 'workflowos-backend' });
});
test('create event and read it back', async () => {
  const response = await post(sample);
  assert.equal(response.status, 201);
  const event = await response.json();
  assert.match(event.id, /^[0-9a-f-]{36}$/);
  assert.deepEqual(event, { ...sample, id: event.id });
  const listResponse = await fetch(base + '/api/activity', { headers: { Origin: 'http://localhost:5173' } });
  assert.equal(listResponse.status, 200);
  assert.equal(listResponse.headers.get('access-control-allow-origin'), 'http://localhost:5173');
  const events = await listResponse.json();
  assert.ok(events.some(item => item.id === event.id));
  assert.ok(events.length <= 100);
});
test('reject missing, empty, and incorrect fields', async () => {
  for (const key of ['app', 'action', 'timestamp', 'sessionId']) {
    for (const value of [undefined, '', '  ', 42, null]) {
      const response = await post({ ...sample, [key]: value });
      assert.equal(response.status, 400, key + ': ' + value);
      assert.equal((await response.json()).error, 'Invalid activity event.');
    }
  }
  for (const timestamp of ['2026-02-30T10:00:00Z', 'yesterday']) assert.equal((await post({ ...sample, timestamp })).status, 400);
  for (const metadata of [null, [], 'bad']) assert.equal((await post({ ...sample, metadata })).status, 400);
});
test('optional metadata defaults to object and supplied IDs are not trusted', async () => {
  const response = await post({ ...sample, metadata: undefined, id: 'client-id' });
  assert.equal(response.status, 201);
  const event = await response.json();
  assert.deepEqual(event.metadata, {});
  assert.notEqual(event.id, 'client-id');
});
test('malformed JSON, media type, and payload limit produce errors', async () => {
  const malformed = await fetch(base + '/api/activity', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' });
  assert.equal(malformed.status, 400);
  assert.equal((await malformed.json()).error, 'Malformed JSON body.');
  const wrongType = await fetch(base + '/api/activity', { method: 'POST', body: 'text' });
  assert.equal(wrongType.status, 415);
  assert.equal((await post({ ...sample, metadata: { huge: 'x'.repeat(33000) } })).status, 413);
});
