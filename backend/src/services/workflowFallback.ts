import type { Interpretation, UnderstandingInput } from '../types/understanding.ts';

const CUSTOMER_SEQUENCE = [
  ['Gmail', 'OPEN_EMAIL'], ['Gmail', 'DOWNLOAD_ATTACHMENT'], ['CRM', 'FIND_CUSTOMER'],
  ['CRM', 'UPDATE_CUSTOMER'], ['Slack', 'SEND_MESSAGE'],
];
export function fallbackInterpretation(input: UnderstandingInput): Interpretation {
  const customer = input.sequence.length === CUSTOMER_SEQUENCE.length
    && input.sequence.every((step, index) => step.app === CUSTOMER_SEQUENCE[index][0] && step.action === CUSTOMER_SEQUENCE[index][1]);
  const steps = input.sequence.map(step => step.app + ': ' + step.action.toLowerCase().replaceAll('_', ' '));
  return {
    intent: customer ? 'Process incoming customer requests' : 'Repeat a task across ' + [...new Set(input.sequence.map(step => step.app))].join(', '),
    summary: customer
      ? 'This pattern appears to process customer requests: open an email in Gmail, download its attachment, find and update a customer in CRM, then send a message in Slack. The business purpose is inferred, not confirmed.'
      : 'This recurring task appears to follow these recorded steps in order: ' + steps.join(' → ') + '. Its business purpose is not confirmed.',
    reasoning: 'The deterministic detector found this consecutive sequence ' + input.occurrenceCount + ' times across ' + input.sessionCount + ' session(s), suggesting a recurring task. This interpretation does not confirm any external outcome.',
    confidence: Math.round(Math.min(customer ? 0.85 : 0.6, input.detectionConfidence) * 100) / 100,
    confidenceFactors: [
      input.occurrenceCount + ' observed repetitions across ' + input.sessionCount + ' session(s).',
      input.sequence.length + ' consecutive recorded actions support the sequence.',
      customer ? 'The exact email, customer-record, and messaging sequence supports a customer-request hypothesis.' : 'Unknown business purpose limits interpretation confidence.',
      'Intent is inferred from action labels; no message contents or outcomes were inspected.',
    ],
  };
}
