import test from 'node:test';
import assert from 'node:assert/strict';
import { addActivity, getActivities, MAX_ACTIVITY_EVENTS, ActivityValidationError } from '../src/services/activityStore.ts';

test('store validates, bounds history, and protects stored objects', () => {
  assert.throws(() => addActivity({}), ActivityValidationError);
  const input = { app: 'Test', action: 'CLICK', timestamp: '2026-09-26T10:00:00Z', sessionId: 'store-test', metadata: { nested: { value: 1 } } };
  const event = addActivity(input);
  event.metadata.nested.value = 2; input.metadata.nested.value = 3;
  assert.equal(getActivities()[0].metadata.nested.value, 1);
  const returned = getActivities(); returned[0].app = 'changed';
  assert.equal(getActivities()[0].app, 'Test');
  for (let i = 0; i < MAX_ACTIVITY_EVENTS; i++) addActivity(input);
  assert.equal(getActivities().length, MAX_ACTIVITY_EVENTS);
  assert.ok(!getActivities().some(item => item.id === event.id));
});
