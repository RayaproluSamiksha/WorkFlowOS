import type { GeneratedWorkflow } from '../types/generatedWorkflow.ts';
import type { WorkflowCandidate } from '../types/workflow.ts';

let generatedWorkflows: GeneratedWorkflow[] = [];
export function clearGeneratedWorkflows(): void { generatedWorkflows.length = 0; }

export function getGeneratedWorkflows(): GeneratedWorkflow[] {
  return structuredClone(generatedWorkflows);
}

export function getGeneratedWorkflow(id: string): GeneratedWorkflow | undefined {
  const workflow = generatedWorkflows.find(item => item.id === id);
  return workflow ? structuredClone(workflow) : undefined;
}

function buildWorkflow(candidate: WorkflowCandidate): GeneratedWorkflow {
  const isCustomerRequest = candidate.sequence.map(step => step.normalizedAction.toUpperCase()).join('|') ===
    'GMAIL:OPEN_EMAIL|GMAIL:DOWNLOAD_ATTACHMENT|CRM:FIND_CUSTOMER|CRM:UPDATE_CUSTOMER|SLACK:SEND_MESSAGE';

  if (!isCustomerRequest) {
    return {
      id: 'generated-' + candidate.id,
      candidateId: candidate.id,
      name: 'Generated Workflow',
      description: candidate.understanding?.summary ?? candidate.description,
      trigger: 'When the detected workflow pattern occurs',
      steps: candidate.sequence.map(step => ({
        app: step.app,
        action: step.action,
        description: step.action.replaceAll('_', ' ').toLowerCase()
      })),
      conditions: ['If an action cannot be completed, stop and request user intervention.'],
      source: 'deterministic',
      generatedAt: new Date().toISOString(),
      status: 'awaiting_approval',
      version: 1
    };
  }

  return {
    id: 'generated-' + candidate.id,
    candidateId: candidate.id,
    name: 'Process Incoming Customer Requests',
    description: 'Process a customer request from Gmail, update the matching CRM customer, and notify the team in Slack.',
    trigger: 'New customer request email',
    steps: [
      {
        app: 'Gmail',
        action: 'OPEN_EMAIL',
        description: 'Open the customer request email'
      },
      {
        app: 'Gmail',
        action: 'DOWNLOAD_ATTACHMENT',
        description: 'Download the attached file'
      },
      {
        app: 'CRM',
        action: 'FIND_CUSTOMER',
        description: 'Find the customer in CRM'
      },
      {
        app: 'CRM',
        action: 'UPDATE_CUSTOMER',
        description: 'Update the customer record'
      },
      {
        app: 'Slack',
        action: 'SEND_MESSAGE',
        description: 'Notify the team in Slack'
      }
    ],
    conditions: [
      'If CRM customer is not found, stop the workflow and request user intervention.'
    ],
    source: 'deterministic',
    generatedAt: new Date().toISOString(),
    status: 'awaiting_approval',
    version: 1
  };
}

export function generateWorkflow(candidate: WorkflowCandidate): GeneratedWorkflow {
  const existing = generatedWorkflows.find(item => item.candidateId === candidate.id);

  if (existing) {
    return structuredClone(existing);
  }

  const workflow = buildWorkflow(candidate);
  generatedWorkflows.push(workflow);
  return structuredClone(workflow);
}

export function approveGeneratedWorkflow(id: string): GeneratedWorkflow | undefined {
  const workflow = generatedWorkflows.find(item => item.id === id);

  if (!workflow || workflow.status !== 'awaiting_approval') {
    return undefined;
  }

  workflow.status = 'approved';
  return structuredClone(workflow);
}

export function rejectGeneratedWorkflow(id: string): GeneratedWorkflow | undefined {
  const workflow = generatedWorkflows.find(item => item.id === id);

  if (!workflow || workflow.status !== 'awaiting_approval') {
    return undefined;
  }

  workflow.status = 'rejected';
  return structuredClone(workflow);
}
