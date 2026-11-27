import type { CreateActivityEvent, JsonValue } from '../types/activity.ts';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isJson(value: unknown): value is JsonValue {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(isJson);
  return isRecord(value) && Object.values(value).every(isJson);
}

function isMetadata(value: unknown): value is Record<string, JsonValue> {
  return isRecord(value) && Object.values(value).every(isJson);
}

export function isUtcTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)) return false;
  if (!Number.isFinite(Date.parse(value))) return false;
  return new Date(value).toISOString() === value.replace(/Z$/, value.includes('.') ? 'Z' : '.000Z');
}

function isLabel(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 200;
}

type ValidationResult = { ok: true; value: CreateActivityEvent } | { ok: false; error: string; details?: string[] };

export function validateActivity(body: unknown): ValidationResult {
  if (!isRecord(body)) return { ok: false, error: 'Body must be a JSON object.' };
  const { app, action, timestamp, sessionId, metadata } = body;
  const details: string[] = [];
  for (const key of ['app', 'action', 'sessionId']) {
    if (!isLabel(body[key])) details.push(key + ' must be a non-empty string of at most 200 characters.');
  }
  if (!isUtcTimestamp(timestamp)) details.push('timestamp must be a valid UTC ISO date, for example 2026-09-26T10:00:00Z.');
  if (metadata !== undefined && !isMetadata(metadata)) details.push('metadata must be a JSON object when provided.');
  if (!isLabel(app) || !isLabel(action) || !isLabel(sessionId) || !isUtcTimestamp(timestamp) || (metadata !== undefined && !isMetadata(metadata))) {
    return { ok: false, error: 'Invalid activity event.', details };
  }
  return { ok: true, value: { app: app.trim(), action: action.trim(), timestamp, sessionId: sessionId.trim(), metadata: metadata ?? {} } };
}
