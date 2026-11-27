export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
export interface CreateActivityEvent {
  app: string;
  action: string;
  timestamp: string;
  metadata?: Record<string, JsonValue>;
  sessionId: string;
}
export interface ActivityEvent extends CreateActivityEvent {
  id: string;
  metadata: Record<string, JsonValue>;
}
