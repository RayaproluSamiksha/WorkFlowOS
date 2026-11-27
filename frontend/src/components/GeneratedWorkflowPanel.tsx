import { useState } from 'react';
import ExecutionPanel from './ExecutionPanel';
import {
  approveWorkflow,
  generateWorkflow,
  rejectWorkflow
} from '../services/api';
import type {
  GeneratedWorkflow
} from '../../../backend/src/types/generatedWorkflow';

interface Props {
  candidateId: string;
  existingWorkflow?: GeneratedWorkflow;
}

export default function GeneratedWorkflowPanel({
  candidateId,
  existingWorkflow
}: Props) {
  const [workflow, setWorkflow] = useState<GeneratedWorkflow | undefined>(
    existingWorkflow
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleGenerate() {
    setBusy(true);
    setError('');

    try {
      const result = await generateWorkflow(candidateId);
      setWorkflow(result);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Unable to generate workflow.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleApprove() {
    if (!workflow) return;

    setBusy(true);
    setError('');

    try {
      const result = await approveWorkflow(workflow.id);
      setWorkflow(result);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Unable to approve workflow.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleReject() {
    if (!workflow) return;

    setBusy(true);
    setError('');

    try {
      const result = await rejectWorkflow(workflow.id);
      setWorkflow(result);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Unable to reject workflow.'
      );
    } finally {
      setBusy(false);
    }
  }

  if (!workflow) {
    return (
      <div className="mt-5 rounded-xl border border-blue-200 bg-blue-50 p-4">
        <h4 className="text-sm font-semibold text-blue-950">
          Workflow Generation
        </h4>

        <p className="mt-1 text-sm leading-6 text-blue-900">
          Convert this detected pattern into a structured workflow for review.
          Generation does not execute anything.
        </p>

        <button
          disabled={busy}
          onClick={() => void handleGenerate()}
          className="mt-3 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
        >
          {busy ? 'Generating...' : 'Generate Workflow'}
        </button>

        {error && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="text-lg font-semibold text-slate-900">
            {workflow.name}
          </h4>

          <p className="mt-1 text-sm leading-6 text-slate-600">
            {workflow.description}
          </p>
        </div>

        <span className="rounded-full bg-amber-50 px-3 py-1 text-sm font-semibold text-amber-800">
          {workflow.status === 'awaiting_approval'
            ? 'Awaiting approval'
            : workflow.status === 'approved'
              ? 'Approved'
              : 'Rejected'}
        </span>
      </div>

      <div className="mt-4 rounded-lg border border-slate-200 bg-white p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Trigger
        </p>

        <p className="mt-1 text-sm font-medium text-slate-800">
          {workflow.trigger}
        </p>
      </div>

      <div className="mt-4">
        <h5 className="text-sm font-semibold text-slate-700">
          Generated Steps
        </h5>

        <ol className="mt-2 space-y-2">
          {workflow.steps.map((step, index) => (
            <li
              key={`${step.app}-${step.action}-${index}`}
              className="flex items-start gap-3 rounded-lg bg-white p-3"
            >
              <span className="font-semibold text-blue-700">
                {index + 1}.
              </span>

              <div>
                <p className="text-sm font-semibold text-slate-800">
                  {step.app}
                </p>

                <p className="text-sm text-slate-600">
                  {step.description}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4">
        <p className="text-sm font-semibold text-amber-900">
          Safety condition
        </p>

        {workflow.conditions.map((condition, index) => (
          <p
            key={index}
            className="mt-1 text-sm leading-6 text-amber-800"
          >
            {condition}
          </p>
        ))}
      </div>

      {workflow.status === 'awaiting_approval' && (
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            disabled={busy}
            onClick={() => void handleApprove()}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {busy ? 'Processing...' : 'Approve Workflow'}
          </button>

          <button
            disabled={busy}
            onClick={() => void handleReject()}
            className="rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            Reject Workflow
          </button>
        </div>
      )}

      {workflow.status === 'approved' && (
        <ExecutionPanel key={workflow.id} workflowId={workflow.id} />
      )}

      {workflow.status === 'rejected' && (
        <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-800">
          Rejected — This workflow will not be automated.
        </p>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
