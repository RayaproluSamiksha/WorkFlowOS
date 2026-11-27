import test from 'node:test';
import assert from 'node:assert/strict';
import { discoverWorkflows, MIN_OCCURRENCES, MIN_SEQUENCE_LENGTH, MAX_SEQUENCE_LENGTH } from '../src/services/workflowDiscovery.ts';
import { normalizeActivity, groupSessions, sequenceSignature } from '../src/services/activityNormalization.ts';
import { scoreWorkflow, nameWorkflow } from '../src/services/workflowPresentation.ts';

const clock = '2026-09-26T12:00:00.000Z';
const actions = ['OPEN_EMAIL', 'DOWNLOAD_ATTACHMENT', 'FIND_CUSTOMER', 'UPDATE_CUSTOMER', 'SEND_MESSAGE'];
const apps = ['Gmail', 'Gmail', 'CRM', 'CRM', 'Slack'];
function occurrence(sessionId, length = 5, offset = 0, prefix = '') {
  return actions.slice(0, length).map((action, index) => ({ id: sessionId + '-' + offset + '-' + index, app: prefix + apps[index], action, timestamp: new Date(Date.parse(clock) + (offset + index) * 1000).toISOString(), sessionId, metadata: {} }));
}
const discover = events => discoverWorkflows(events, clock);

test('configuration is explicit', () => {
  assert.equal(MIN_OCCURRENCES, 2); assert.equal(MIN_SEQUENCE_LENGTH, 3); assert.equal(MAX_SEQUENCE_LENGTH, 5);
});
test('A: empty events produce no candidates', () => assert.deepEqual(discover([]), []));
test('B: a single sequence is not repeated', () => assert.deepEqual(discover(occurrence('one')), []));
for (const length of [3, 4, 5]) {
  test('C/H: repeated ' + length + '-action sequence produces one maximal candidate', () => {
    const result = discover([...occurrence('one', length), ...occurrence('two', length, 10)]);
    assert.equal(result.length, 1); assert.equal(result[0].sequence.length, length); assert.equal(result[0].occurrenceCount, 2);
    assert.equal(result[0].status, 'awaiting_approval');
  });
}
test('D/E: three repeats in three sessions have correct evidence', () => {
  const result = discover([...occurrence('a'), ...occurrence('b', 5, 10), ...occurrence('c', 5, 20)]);
  assert.equal(result.length, 1);
  const candidate = result[0];
  assert.equal(candidate.occurrenceCount, 3); assert.deepEqual(candidate.sessionIds, ['a', 'b', 'c']);
  assert.deepEqual(candidate.apps, ['Gmail', 'CRM', 'Slack']); assert.equal(candidate.confidence, 0.8);
  assert.equal(candidate.name, 'Gmail → CRM → Slack Workflow');
  assert.equal(candidate.firstDetectedAt, clock); assert.equal(candidate.lastDetectedAt, clock);
  assert.equal(candidate.firstOccurredAt, occurrence('a')[0].timestamp);
  assert.equal(candidate.lastOccurredAt, occurrence('c', 5, 20)[4].timestamp);
  assert.match(candidate.detectionReason, /3 times across 3 session/);
});
test('F: unrelated repeated sequences remain separate', () => {
  const result = discover([...occurrence('a', 3), ...occurrence('b', 3), ...occurrence('c', 3, 0, 'Other-'), ...occurrence('d', 3, 0, 'Other-')]);
  assert.equal(result.length, 2); assert.notEqual(result[0].id, result[1].id);
});
test('G: shuffled insertion order has no effect; input timestamps are untouched', () => {
  const events = [...occurrence('a'), ...occurrence('b', 5, 10)];
  const before = structuredClone(events);
  assert.deepEqual(discover([...events].reverse()), discover(events)); assert.deepEqual(events, before);
});
test('I: fewer than three consecutive actions per session cannot match', () => {
  assert.deepEqual(discover([...occurrence('a', 2), ...occurrence('b', 2), ...occurrence('c', 2)]), []);
});
test('J: repeated runs use stable IDs and do not duplicate fragments', () => {
  const events = [...occurrence('a'), ...occurrence('b'), ...occurrence('c')];
  const result = discover(events);
  assert.equal(new Set(result.map(item => item.id)).size, result.length); assert.equal(result.length, 1);
  assert.equal(discoverWorkflows(events, '2026-09-27T12:00:00.000Z')[0].id, result[0].id);
});
test('normalization ignores metadata identity and preserves timestamp spelling', () => {
  const event = { ...occurrence('a', 3)[0], timestamp: '2026-09-26T12:00:00Z', app: ' Gmail ' };
  assert.equal(normalizeActivity(event).normalizedAction, 'Gmail:OPEN_EMAIL');
  assert.equal(normalizeActivity(event).timestamp, event.timestamp);
  const events = [...occurrence('a', 3), ...occurrence('b', 3).map(event => ({ ...event, metadata: { changed: true } }))];
  assert.equal(discover(events)[0].occurrenceCount, 2);
});
test('malformed events are ignored safely', () => {
  assert.deepEqual(discover([null, {}, 'bad', { ...occurrence('a')[0], timestamp: '2026-02-30T12:00:00Z' }]), []);
  assert.equal(discover([...occurrence('a', 3), null, ...occurrence('b', 3)]).length, 1);
});
test('same timestamp ties use IDs and never insertion order', () => {
  const events = [...occurrence('a', 3), ...occurrence('b', 3)].map(event => ({ ...event, timestamp: clock }));
  assert.deepEqual(discover(events), discover([...events].reverse()));
  assert.equal(groupSessions(events).get('a')[0].id, 'a-0-0');
});
test('consecutive noise is not skipped; no cross-session joins', () => {
  const events = ['a', 'b'].flatMap(session => {
    const steps = occurrence(session);
    return [...steps, { ...steps[0], id: session + '-noise', app: session + '-Browser', action: 'OPEN_TAB', timestamp: new Date(Date.parse(clock) + 1500).toISOString() }];
  });
  assert.ok(discover(events).every(candidate => candidate.sequence.length === 3));
  assert.ok(discover(events).every(candidate => !candidate.sequence.some(step => step.action === 'OPEN_EMAIL')));
});
test('non-overlapping occurrences count within a single session', () => {
  const result = discover([...occurrence('same', 3), ...occurrence('same', 3, 10)]);
  assert.equal(result.length, 1); assert.equal(result[0].occurrenceCount, 2); assert.equal(result[0].sessionIds.length, 1);
  const oneRun = Array.from({ length: 5 }, (_, index) => ({ ...occurrence('same', 3)[0], id: String(index), timestamp: new Date(Date.parse(clock) + index * 1000).toISOString() }));
  assert.deepEqual(discover(oneRun), []);
});
test('shorter pattern with extra independent evidence is retained', () => {
  const result = discover([...occurrence('a'), ...occurrence('b'), ...occurrence('c', 3)]);
  assert.equal(result.length, 2);
  assert.equal(result.find(candidate => candidate.sequence.length === 3).occurrenceCount, 3);
});
test('signatures cannot collide on delimiters and naming has no fixed app list', () => {
  assert.notEqual(sequenceSignature([{ app: 'A:B', action: 'C' }]), sequenceSignature([{ app: 'A', action: 'B:C' }]));
  assert.equal(nameWorkflow([{ app: 'Editor' }, { app: 'Editor' }, { app: 'Terminal' }, { app: 'Editor' }]), 'Editor → Terminal → Editor Workflow');
});
test('score is rounded, bounded, and grows with evidence', () => {
  assert.equal(scoreWorkflow(3, 3, 5), 0.8); assert.equal(scoreWorkflow(99, 99, 99), 1);
  assert.ok(scoreWorkflow(2, 1, 3) < scoreWorkflow(3, 1, 3));
  assert.ok(scoreWorkflow(2, 1, 3) < scoreWorkflow(2, 2, 3));
  assert.ok(scoreWorkflow(2, 1, 3) < scoreWorkflow(2, 1, 4));
  assert.equal(scoreWorkflow(2, 1, 3), 0.42);
});
