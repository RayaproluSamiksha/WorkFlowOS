import { randomUUID } from 'node:crypto';
import { addActivity } from './activityStore.ts';

// Explicit demo fixture only; the detector has no application-specific rules.
export const DEMO_SEQUENCE = [
  { app: 'Gmail', action: 'OPEN_EMAIL' },
  { app: 'Gmail', action: 'DOWNLOAD_ATTACHMENT' },
  { app: 'CRM', action: 'FIND_CUSTOMER' },
  { app: 'CRM', action: 'UPDATE_CUSTOMER' },
  { app: 'Slack', action: 'SEND_MESSAGE' },
];

export function generateDemoWorkflow() {
  const batchId = randomUUID();
  const now = Date.now();
  return Array.from({ length: 3 }, (_, occurrence) => {
    const sessionId = 'demo-customer-request-' + batchId + '-' + (occurrence + 1);
    return DEMO_SEQUENCE.map((step, index) => addActivity({
      ...step,
      timestamp: new Date(now - 15000 + (occurrence * 5 + index) * 1000).toISOString(),
      sessionId,
      metadata: { source: 'demo-workflow', demo: true, batchId, customerId: 'DEMO-CUSTOMER-' + (occurrence + 1), emailType: 'customer_request' },
    }));
  }).flat();
}
