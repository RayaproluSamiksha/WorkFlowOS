import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import ts from 'typescript';

let status = 200; let payload; let received;
const server = createServer((request, response) => { received = { url: request.url, method: request.method }; response.writeHead(status, { 'Content-Type': 'application/json' }); response.end(JSON.stringify(payload)); });
server.listen(0, 'localhost'); await once(server, 'listening');
after(() => new Promise(resolve => server.close(resolve)));
const source = (await readFile('src/services/api.ts', 'utf8')).replaceAll('import.meta.env.VITE_API_BASE_URL', JSON.stringify('http://localhost:' + server.address().port));
const javascript = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const api = await import('data:text/javascript;base64,' + Buffer.from(javascript).toString('base64'));
const interpretation = { source: 'ai', intent: 'Process incoming customer requests', summary: 'A recurring task.', reasoning: 'Repeated sequence.', confidence: 0.8, confidenceFactors: ['Three repetitions.'], generatedAt: '2026-09-26T12:00:00.000Z' };
for (const source of ['ai', 'fallback']) test('understand API returns readable ' + source + ' interpretation', async () => {
  payload = { ...interpretation, source }; status = 200;
  assert.deepEqual(await api.understandWorkflow('workflow-test'), payload);
  assert.deepEqual(received, { url: '/api/workflows/workflow-test/understand', method: 'POST' });
});
test('understand API encodes IDs', async () => {
  payload = interpretation; await api.understandWorkflow('a/b'); assert.equal(received.url, '/api/workflows/a%2Fb/understand');
});
test('invalid interpretation source, confidence and fields are rejected', async () => {
  for (const bad of [{}, { ...interpretation, source: 'unknown' }, { ...interpretation, confidence: 2 }, { ...interpretation, confidenceFactors: [] }, { ...interpretation, generatedAt: 'bad' }, { ...interpretation, intent: '' }]) {
    payload = bad; await assert.rejects(api.understandWorkflow('id'), /invalid workflow interpretation/);
  }
});
test('understanding errors offer a readable retry message', async () => {
  status = 503; payload = { error: 'Unable to understand this workflow. Please retry.' };
  await assert.rejects(api.understandWorkflow('id'), /Please retry/);
});
