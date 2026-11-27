import { useEffect, useState } from 'react';
import { getExecutions } from '../services/api';
import type { WorkflowExecution } from '../../../backend/src/types/execution';
import { ExecutionDetails } from './ExecutionPanel';

export default function ExecutionHistory() {
  const [executions, setExecutions] = useState<WorkflowExecution[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try { const items = await getExecutions(); if (active) { setExecutions(items); setError(''); } }
      catch (error) { if (active) setError(error instanceof Error ? error.message : 'Unable to load history.'); }
      finally { if (active) { setLoading(false); timer = setTimeout(refresh, 1000); } }
    }
    void refresh();
    return () => { active = false; clearTimeout(timer); };
  }, []);
  const successful = executions.filter(item => item.status === 'completed').length;
  const stopped = executions.filter(item => item.status === 'failed' || item.status === 'waiting_for_user').length;
  const settled = successful + stopped;
  const stats = [
    ['Total executions', executions.length], ['Successful executions', successful],
    ['Failed / intervention', stopped], ['Success rate', settled ? `${Math.round(successful / settled * 100)}%` : '—'],
    ['Estimated time saved', `${successful * 2} min`],
  ];
  return <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-6">
    <h2 className="text-xl font-semibold">Demo Analytics &amp; Execution History</h2>
    <p className="mt-2 text-sm text-slate-600">Controlled local demo environment. Approval required before execution; no execution before approval. Stop on failure and request user intervention.</p>
    <p className="mt-2 text-sm text-slate-500">Simulated estimate: 2 minutes saved per successful run, not measured productivity. Success rate excludes running attempts. History is in memory and resets when the backend restarts.</p>
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error} Showing last known results; retrying automatically.</p>}
    <dl className="my-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{stats.map(([label, value]) => <div key={label} className="rounded-xl bg-slate-50 p-4"><dt className="text-sm text-slate-600">{label}</dt><dd className="mt-2 text-2xl font-semibold">{value}</dd></div>)}</dl>
    {loading ? <p>Loading history…</p> : executions.length === 0 ? <p className="text-sm text-slate-500">No executions yet. Review and approve a generated workflow, then select Execute Workflow.</p> :
      <div className="space-y-3">{[...executions].reverse().map(execution => <details key={execution.id} className="rounded-xl border border-slate-200 p-4">
        <summary className="cursor-pointer text-sm font-medium">{new Date(execution.startedAt).toLocaleString()} — {execution.status.replaceAll('_', ' ')}</summary>
        <p className="mt-2 break-all text-xs text-slate-500">Run: {execution.id}<br />Workflow: {execution.workflowId}</p>
        <ExecutionDetails execution={execution} />
      </details>)}</div>}
  </section>;
}
