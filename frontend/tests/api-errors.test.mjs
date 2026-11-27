import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import ts from 'typescript';

let status = 200;
let responseBody = '[]';
const server = createServer((_request, response) => {
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(responseBody);
});
server.listen(0, 'localhost');
await once(server, 'listening');
after(() => new Promise(resolve => server.close(resolve)));
const base = 'http://localhost:' + server.address().port;
const source = (await readFile('src/services/api.ts', 'utf8')).replaceAll('import.meta.env.VITE_API_BASE_URL', JSON.stringify(base));
const javascript = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const api = await import('data:text/javascript;base64,' + Buffer.from(javascript).toString('base64'));

test('empty discovery lists are accepted', async () => {
  assert.deepEqual(await api.getDetectedWorkflows(), []);
  assert.deepEqual(await api.detectWorkflows(), []);
});
test('server errors surface useful messages', async () => {
  status = 403; responseBody = JSON.stringify({ error: 'Demo data generation is disabled in production.' });
  await assert.rejects(api.generateDemoWorkflow(), /disabled in production/);
});
test('invalid JSON and malformed candidate payloads are rejected', async () => {
  status = 200; responseBody = '<html>broken</html>';
  await assert.rejects(api.getDetectedWorkflows(), /invalid JSON/);
  responseBody = '[{"name":"Missing required fields"}]';
  await assert.rejects(api.detectWorkflows(), /invalid workflow list/);
});
test('unavailable backend produces a readable error', async () => {
  await new Promise(resolve => server.close(resolve));
  await assert.rejects(api.getDetectedWorkflows(), /Unable to reach the backend/);
});
