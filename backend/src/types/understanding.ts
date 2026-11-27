import type { WorkflowStep } from './workflow.ts';

export interface UnderstandingInput {
  sequence: Pick<WorkflowStep, 'app' | 'action'>[];
  occurrenceCount: number;
  sessionCount: number;
  detectionConfidence: number;
}
export interface Interpretation {
  intent: string;
  summary: string;
  reasoning: string;
  confidence: number;
  confidenceFactors: string[];
}
export interface WorkflowUnderstanding extends Interpretation {
  source: 'ai' | 'fallback';
  generatedAt: string;
  notice?: string;
}
export interface UnderstandingProvider {
  interpret(input: UnderstandingInput, signal: AbortSignal): Promise<unknown>;
}
