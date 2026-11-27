import type { Interpretation, UnderstandingInput } from '../types/understanding.ts';
import { fallbackInterpretation } from './workflowFallback.ts';

export function isInterpretation(value: unknown): value is Interpretation {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return Object.keys(item).length === 5
    && ['intent', 'summary', 'reasoning'].every(key => typeof item[key] === 'string' && (item[key] as string).trim().length > 0 && (item[key] as string).length <= 2000)
    && typeof item.confidence === 'number' && Number.isFinite(item.confidence) && item.confidence >= 0 && item.confidence <= 1
    && Array.isArray(item.confidenceFactors) && item.confidenceFactors.length >= 1 && item.confidenceFactors.length <= 5
    && item.confidenceFactors.every(factor => typeof factor === 'string' && factor.trim().length > 0 && factor.length <= 500);
}

// Constrain prose to evidence-derived choices. JSON shape alone cannot prevent hallucination.
export function interpretationSchema(input: UnderstandingInput) {
  const grounded = fallbackInterpretation(input);
  return {
    type: 'object', additionalProperties: false,
    required: ['intent', 'summary', 'reasoning', 'confidence', 'confidenceFactors'],
    properties: {
      intent: { type: 'string', enum: [...new Set([grounded.intent, 'Review a recurring task'])] },
      summary: { type: 'string', enum: [grounded.summary] },
      reasoning: { type: 'string', enum: [grounded.reasoning] },
      confidence: { type: 'number', minimum: 0, maximum: 1 },
      confidenceFactors: { type: 'array', minItems: 1, maxItems: 5, items: { type: 'string', enum: grounded.confidenceFactors } },
    },
  };
}
export function validateInterpretation(value: unknown, input: UnderstandingInput): Interpretation {
  const parsed: unknown = typeof value === 'string' ? JSON.parse(value) : value;
  if (!isInterpretation(parsed)) throw new Error('Invalid interpretation.');
  const grounded = fallbackInterpretation(input);
  if (![grounded.intent, 'Review a recurring task'].includes(parsed.intent)
    || parsed.summary !== grounded.summary || parsed.reasoning !== grounded.reasoning
    || !parsed.confidenceFactors.every(factor => grounded.confidenceFactors.includes(factor))) {
    throw new Error('Ungrounded interpretation.');
  }
  return structuredClone(parsed);
}
