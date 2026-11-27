import { randomUUID } from 'node:crypto';
import type { ActivityEvent } from '../types/activity.ts';
import { validateActivity } from './activityValidation.ts';

export const MAX_ACTIVITY_EVENTS = 100;
const events: ActivityEvent[] = [];
export function clearActivities(): void { events.length = 0; }

export class ActivityValidationError extends Error {
  readonly details?: string[];
  constructor(message: string, details?: string[]) {
    super(message);
    this.details = details;
  }
}

// Every producer (including the demo) passes through validation and this store.
export function addActivity(input: unknown): ActivityEvent {
  const result = validateActivity(input);
  if (!result.ok) throw new ActivityValidationError(result.error, result.details);
  const event: ActivityEvent = {
    ...result.value,
    id: randomUUID(),
    timestamp: new Date(result.value.timestamp).toISOString(),
    metadata: structuredClone(result.value.metadata ?? {}),
  };
  events.unshift(event);
  if (events.length > MAX_ACTIVITY_EVENTS) events.pop();
  return structuredClone(event);
}

export function getActivities(): ActivityEvent[] {
  return structuredClone(events);
}
