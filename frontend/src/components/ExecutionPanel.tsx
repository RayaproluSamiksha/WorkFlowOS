import { useEffect, useState } from 'react';
import type { WorkflowExecution } from '../../../backend/src/types/execution';
import { executeWorkflow, getExecution, getExecutions } from '../services/api';

export function ExecutionDetails({ execution }: { execution: WorkflowExecution }) {
  return <div className="mt-4" aria-live="polite">
    <h5 className="font-semibold">Automation Status</h5>
    <p className="mt-1 text-sm font-medium">{execution.status === 'completed' ? 'Automation completed successfully.' : execution.status === 'running' ? 'Running…' : execution.status === 'waiting_for_user' ? execution.interventionRequired : 'Automation failed. Execution stopped.'}</p>
    <ol className="mt-3 space-y-2">{execution.steps.map(step => <li key={step.step} className="rounded-lg bg-white p-3 text-sm">
      <span className="font-semibold">{step.step}. {step.app} — {step.description}</span>
      <span className="ml-2">{step.status === 'completed' ? '✓ Completed' : step.status === 'running' ? 'Running…' : step.status === 'failed' ? '✗ Failed' : execution.status === 'running' ? 'Pending' : 'Not run'}</span>
      {step.message && <p className="mt-1 text-slate-600">{step.message}</p>}
    </li>)}</ol>
  </div>;
}

export default function ExecutionPanel({ workflowId }: { workflowId: string }) {
  const [execution, setExecution] = useState<WorkflowExecution>();
  const [simulate, setSimulate] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    getExecutions().then(items => { if (active) setExecution(items.filter(item => item.workflowId === workflowId).at(-1)); })
      .catch(error => { if (active) setError(error.message); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [workflowId]);
  useEffect(() => {
    if (!execution || execution.status !== 'running') return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const id = execution.id;
    async function poll() {
      try {
        const result = await getExecution(id);
        if (active) { setExecution(result); setError(''); }
      } catch (error) { if (active) setError(error instanceof Error ? error.message + ' Progress checks will retry automatically.' : 'Unable to check progress.'); }
      finally { if (active) timer = setTimeout(poll, 400); }
    }
    timer = setTimeout(poll, 400);
    return () => { active = false; clearTimeout(timer); };
  }, [execution?.id, execution?.status]);

  async function run(retry = false) {
    setBusy(true); setError('');
    try {
      setExecution(await executeWorkflow(workflowId, retry ? false : simulate));
      if (retry) setSimulate(false);
    } catch (error) { setError(error instanceof Error ? error.message : 'Unable to start execution.'); }
    finally { setBusy(false); }
  }
  const running = execution?.status === 'running';
  return <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50 p-4">
    <p className="text-sm text-blue-950">Approved — Ready for controlled local demo execution. Gmail, CRM, and Slack actions are simulated.</p>
    <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={simulate} disabled={busy || running} onChange={event => setSimulate(event.target.checked)} />Simulate CRM Customer Not Found</label>
    <button disabled={busy || running} onClick={() => void run()} className="mt-3 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{running ? 'Executing…' : busy ? 'Loading…' : 'Execute Workflow'}</button>
    {execution && <ExecutionDetails execution={execution} />}
    {execution?.status === 'waiting_for_user' && <div className="mt-3">
      <p className="text-sm text-amber-900">Demo intervention: retry with the customer available. This reruns all steps as a new attempt and preserves this stopped run in history.</p>
      <button disabled={busy} onClick={() => void run(true)} className="mt-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Retry after intervention</button>
    </div>}
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
  </div>;
}
