import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const source = (await readFile('src/components/WorkflowUnderstanding.tsx', 'utf8'))
  .replace("from 'react'", 'from ' + JSON.stringify(pathToFileURL(require.resolve('react')).href))
  .replace("import { understandWorkflow } from '../services/api';", 'const understandWorkflow = async () => { throw new Error("Unused during server rendering"); };');
const javascript = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX } }).outputText
  .replace('"react/jsx-runtime"', JSON.stringify(pathToFileURL(require.resolve('react/jsx-runtime')).href));
const { default: Understanding } = await import('data:text/javascript;base64,' + Buffer.from(javascript).toString('base64'));
const result = { intent: 'Process incoming customer requests', summary: 'Recorded sequence.', reasoning: 'Repeated three times.', confidence: 0.8, confidenceFactors: ['Three sessions.'], generatedAt: '2026-09-26T12:00:00Z' };
test('initial panel exposes an Understand Workflow button', () => {
  const html = renderToStaticMarkup(React.createElement(Understanding, { candidate: { id: 'example' } }));
  assert.match(html, /Understand Workflow/); assert.match(html, /aria-live="polite"/);
});
for (const source of ['ai', 'fallback']) test('panel renders ' + source + ' source and evidence clearly', () => {
  const html = renderToStaticMarkup(React.createElement(Understanding, { candidate: { id: 'example', understanding: { ...result, source } } }));
  for (const text of [source === 'ai' ? 'AI interpretation' : 'Deterministic fallback', 'Intent', 'Summary', 'Reasoning', '80%', 'Confidence factors', 'Three sessions.', 'Understanding does not approve or execute a workflow.']) assert.ok(html.includes(text));
  if (source === 'fallback') assert.match(html, /Retry understanding/);
});
test('interpretation text is escaped rather than rendered as markup', () => {
  const html = renderToStaticMarkup(React.createElement(Understanding, { candidate: { understanding: { ...result, source: 'fallback', intent: '<script>alert(1)</script>' } } }));
  assert.ok(!html.includes('<script>')); assert.ok(html.includes('&lt;script&gt;'));
});
