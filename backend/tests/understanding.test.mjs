import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/app.ts';
import { understandCandidate, understandingInput } from '../src/services/workflowUnderstanding.ts';
import { fallbackInterpretation } from '../src/services/workflowFallback.ts';
import { configuredProvider } from '../src/services/understandingProvider.ts';
import { interpretationSchema, validateInterpretation } from '../src/services/understandingValidation.ts';
import { getDetectedWorkflows, saveUnderstanding, runDetection } from '../src/services/workflowStore.ts';
import { generateDemoWorkflow } from '../src/services/demoWorkflow.ts';

let mode = 'valid';
const provider = { async interpret(input) {
  if (mode === 'failure') throw new Error('private-secret-key Authorization stack C:/private');
  if (mode === 'invalid') return '{broken';
  return JSON.stringify(fallbackInterpretation(input));
} };
const server = createApp(provider).listen(0, 'localhost');
await once(server, 'listening');
after(() => new Promise(resolve => server.close(resolve)));
const base = 'http://localhost:' + server.address().port;
const post = (path, body) => fetch(base + path, { method: 'POST', ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body }) });
await post('/api/activity/demo-workflow');
const candidate = (await (await post('/api/workflows/detect')).json())[0];
const path = '/api/workflows/' + candidate.id + '/understand';
const input = understandingInput(candidate);

test('valid stored candidate yields validated AI interpretation and retains approval status and activity', async () => {
  const activity = await (await fetch(base + '/api/activity')).json();
  const response = await post(path);
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.source, 'ai'); assert.equal(result.intent, 'Process incoming customer requests');
  assert.ok(Number.isFinite(Date.parse(result.generatedAt)));
  const stored = (await (await fetch(base + '/api/workflows/detected')).json())[0];
  assert.deepEqual(stored, { ...candidate, understanding: result });
  assert.deepEqual(await (await fetch(base + '/api/activity')).json(), activity);
});
test('missing candidate returns 404', async () => {
  assert.equal((await post('/api/workflows/workflow-' + '0'.repeat(64) + '/understand')).status, 404);
});
test('malformed ID, body, JSON and extra query fields are rejected', async () => {
  assert.equal((await post('/api/workflows/bad/understand')).status, 400);
  for (const body of ['{', '[]', '{"status":"approved"}', '{"sequence":[]}']) assert.equal((await post(path, body)).status, 400);
  assert.equal((await post(path + '?prompt=override')).status, 400);
  assert.equal((await fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: 'override' })).status, 415);
});
for (const failure of ['invalid', 'failure']) test(failure + ' provider output is safe fallback and server stays healthy', async () => {
  mode = failure;
  try {
    const response = await post(path); assert.equal(response.status, 200);
    const result = await response.json(); assert.equal(result.source, 'fallback'); assert.match(result.notice, /retry/);
    assert.doesNotMatch(JSON.stringify(result), /private-secret|Authorization|stack|private/);
    assert.equal((await fetch(base + '/api/health')).status, 200);
    assert.equal(getDetectedWorkflows()[0].status, 'awaiting_approval');
  } finally { mode = 'valid'; }
});
test('response validation rejects shape, bounds, extra fields and invented actions', () => {
  const valid = fallbackInterpretation(input);
  for (const value of [null, [], {}, { ...valid, confidence: -0.1 }, { ...valid, confidence: 1.1 }, { ...valid, confidence: NaN }, { ...valid, intent: '' }, { ...valid, confidenceFactors: [] }, { ...valid, secret: 'x' }, { ...valid, summary: 'Send payment in Banking' }, { ...valid, reasoning: 'Executed successfully' }, { ...valid, confidenceFactors: ['private error'] }]) {
    assert.throws(() => validateInterpretation(value, input));
  }
  assert.deepEqual(validateInterpretation(JSON.stringify(valid), input), valid);
});
test('disabled, missing and malformed provider config select fallback', () => {
  for (const env of [{}, { AI_PROVIDER: 'fallback' }, { AI_PROVIDER: 'gemini' }, { AI_PROVIDER: 'unknown', GEMINI_API_KEY: 'secret', AI_MODEL: 'model' }, { AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'secret', AI_MODEL: '../invalid' }]) assert.equal(configuredProvider(env), undefined);
});
test('fallback is deterministic, conservative for unknown patterns, and never mutates candidate', async () => {
  const before = structuredClone(candidate);
  const unavailable = { interpret: async () => { throw new Error('offline'); } };
  const a = await understandCandidate(candidate, unavailable); const b = await understandCandidate(candidate, unavailable);
  assert.deepEqual({ ...a, generatedAt: '' }, { ...b, generatedAt: '' });
  assert.equal(a.source, 'fallback'); assert.deepEqual(candidate, before);
  const unknown = fallbackInterpretation({ ...input, sequence: [{ app: 'Editor', action: 'SAVE_FILE' }] });
  assert.match(unknown.summary, /Editor: save file/); assert.doesNotMatch(unknown.summary, /Gmail|CRM|Slack/);
});
test('timeout bounds even an uncooperative provider and aborts it', async () => {
  let signal;
  const result = await understandCandidate(candidate, { interpret: (_input, received) => { signal = received; return new Promise(() => {}); } }, 10);
  assert.equal(result.source, 'fallback'); assert.equal(signal.aborted, true);
});
test('provider receives only necessary evidence and cannot mutate candidate', async () => {
  await understandCandidate(candidate, { async interpret(data) {
    assert.deepEqual(Object.keys(data).sort(), ['detectionConfidence', 'occurrenceCount', 'sequence', 'sessionCount']);
    assert.deepEqual(Object.keys(data.sequence[0]).sort(), ['action', 'app']);
    data.sequence[0].app = 'Invented'; throw new Error('failed');
  } });
  assert.equal(candidate.sequence[0].app, 'Gmail');
});
test('Gemini adapter sends constrained JSON with header-only key and validates response envelope', async () => {
  const env = { AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'test-only-key', AI_MODEL: 'test-model' };
  let calls = 0;
  const adapter = configuredProvider(env, async (url, options) => {
    calls++; assert.ok(url.endsWith('/test-model:generateContent')); assert.ok(!url.includes(env.GEMINI_API_KEY));
    assert.equal(options.headers['x-goog-api-key'], env.GEMINI_API_KEY);
    const body = JSON.parse(options.body); assert.deepEqual(JSON.parse(body.contents[0].parts[0].text), input);
    assert.equal(body.generationConfig.responseMimeType, 'application/json');
    assert.equal(body.generationConfig.responseJsonSchema.additionalProperties, false);
    return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(fallbackInterpretation(input)) }] } }] });
  });
  assert.equal((await understandCandidate(candidate, adapter)).source, 'ai'); assert.equal(calls, 1);
  for (const response of [new Response('private', { status: 401 }), Response.json({}), new Response('invalid json'), Response.json({ candidates: [{ finishReason: 'MAX_TOKENS' }] })]) {
    assert.equal((await understandCandidate(candidate, configuredProvider(env, async () => response))).source, 'fallback');
  }
});
test('redetection retains unchanged understanding and invalidates changed evidence', async () => {
  const interpretation = await understandCandidate(candidate, provider);
  assert.equal(saveUnderstanding(candidate, interpretation), true);
  assert.deepEqual(runDetection()[0].understanding, interpretation);
  generateDemoWorkflow();
  assert.equal(runDetection()[0].understanding, undefined);
  assert.equal(saveUnderstanding(candidate, interpretation), false);
});

const groqEnv = { AI_PROVIDER: 'groq', GROQ_API_KEY: 'test-only-groq-key', AI_MODEL: 'openai/gpt-oss-20b' };
const groqResponse = content => Response.json({ choices: [{ finish_reason: 'stop', message: { content } }] });

test('Groq accepts namespaced model and sends structured JSON with header-only credentials', async () => {
  let calls = 0;
  const env = { ...groqEnv, get GEMINI_API_KEY() { throw new Error('Groq must not read Gemini credentials'); } };
  const adapter = configuredProvider(env, async (url, options) => {
    calls++;
    assert.equal(url, 'https://api.groq.com/openai/v1/chat/completions');
    assert.equal(options.method, 'POST');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.Authorization, 'Bearer ' + groqEnv.GROQ_API_KEY);
    assert.equal(options.headers['Content-Type'], 'application/json');
    assert.ok(options.signal instanceof AbortSignal);
    assert.equal(options.signal.aborted, false);
    assert.ok(!options.body.includes(groqEnv.GROQ_API_KEY));
    const body = JSON.parse(options.body);
    assert.equal(body.model, groqEnv.AI_MODEL);
    assert.equal(body.messages[0].role, 'system');
    assert.match(body.messages[0].content, /Never claim execution, approval/);
    assert.deepEqual(body.messages[1], { role: 'user', content: JSON.stringify(input) });
    assert.deepEqual(body.response_format, { type: 'json_schema', json_schema: { name: 'workflow_understanding', strict: true, schema: interpretationSchema(input) } });
    return groqResponse(JSON.stringify(fallbackInterpretation(input)));
  });
  assert.ok(adapter);
  const result = await understandCandidate(candidate, adapter);
  assert.equal(result.source, 'ai');
  assert.equal(result.summary, fallbackInterpretation(input).summary);
  assert.equal(calls, 1);
});

test('Groq missing key, missing model and malformed models disable the adapter without fetching', () => {
  const transport = () => { assert.fail('Misconfigured provider must not fetch'); };
  for (const env of [
    { ...groqEnv, GROQ_API_KEY: undefined }, { ...groqEnv, GROQ_API_KEY: ' ' },
    { ...groqEnv, AI_MODEL: undefined }, { ...groqEnv, AI_MODEL: ' ' },
    { ...groqEnv, AI_MODEL: '../invalid' }, { ...groqEnv, AI_MODEL: 'openai//model' },
  ]) assert.equal(configuredProvider(env, transport), undefined);
});

test('Groq HTTP and network failures retain deterministic fallback without exposing errors', async () => {
  for (const transport of [
    async () => new Response('private provider body', { status: 401 }),
    async () => new Response('private provider body', { status: 429 }),
    async () => { throw new Error(groqEnv.GROQ_API_KEY); },
  ]) {
    const result = await understandCandidate(candidate, configuredProvider(groqEnv, transport));
    assert.equal(result.source, 'fallback');
    assert.equal(result.summary, fallbackInterpretation(input).summary);
    assert.ok(!JSON.stringify(result).includes(groqEnv.GROQ_API_KEY));
    assert.doesNotMatch(JSON.stringify(result), /private provider body/);
  }
});

test('Groq malformed envelopes, refusals, invalid JSON and invalid interpretations fall back', async () => {
  const valid = fallbackInterpretation(input);
  for (const response of [
    new Response('invalid outer JSON'), Response.json({}),
    Response.json({ choices: [{ finish_reason: 'length', message: { content: JSON.stringify(valid) } }] }),
    Response.json({ choices: [{ finish_reason: 'stop', message: { refusal: 'refused', content: JSON.stringify(valid) } }] }),
    groqResponse(null), groqResponse({}), groqResponse(''), groqResponse('{broken'),
    groqResponse('{}'), groqResponse(JSON.stringify({ ...valid, confidence: 2 })),
    groqResponse(JSON.stringify({ ...valid, summary: 'Invented outcome' })),
    groqResponse('x'.repeat(12001)), groqResponse(groqEnv.GROQ_API_KEY),
  ]) {
    const result = await understandCandidate(candidate, configuredProvider(groqEnv, async () => response));
    assert.equal(result.source, 'fallback');
    assert.ok(!JSON.stringify(result).includes(groqEnv.GROQ_API_KEY));
  }
});

test('Groq receives abort on understanding timeout and falls back', async () => {
  let signal;
  const adapter = configuredProvider(groqEnv, (_url, options) => {
    signal = options.signal;
    return new Promise(() => {});
  });
  const result = await understandCandidate(candidate, adapter, 10);
  assert.equal(result.source, 'fallback');
  assert.equal(signal.aborted, true);
});

test('fallback and Gemini never read Groq credentials', () => {
  const secretGuard = { get GROQ_API_KEY() { throw new Error('Unexpected Groq credential access'); } };
  Object.defineProperty(secretGuard, 'GROQ_API_KEY', { enumerable: true, get() { throw new Error('Unexpected Groq credential access'); } });
  secretGuard.AI_PROVIDER = 'fallback';
  assert.equal(configuredProvider(secretGuard), undefined);
  secretGuard.AI_PROVIDER = 'gemini';
  secretGuard.GEMINI_API_KEY = 'test-only-key';
  secretGuard.AI_MODEL = 'test-model';
  assert.ok(configuredProvider(secretGuard));
});
