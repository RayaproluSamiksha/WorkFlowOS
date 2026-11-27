import WorkflowUnderstanding from './WorkflowUnderstanding';
import GeneratedWorkflowPanel from './GeneratedWorkflowPanel';
import { useEffect, useRef, useState } from 'react';
import { detectWorkflows, generateDemoWorkflow, getDetectedWorkflows, getGeneratedWorkflows } from '../services/api';
import type { GeneratedWorkflow } from '../../../backend/src/types/generatedWorkflow';
import type { WorkflowCandidate, WorkflowStatus } from '../types/workflow';

const statusLabels: Record<WorkflowStatus, string> = {
  detected: 'Detected', awaiting_approval: 'Ready for workflow review', approved: 'Workflow approved', rejected: 'Workflow rejected',
};

export default function DetectedWorkflows({ onDemoGenerated }: { onDemoGenerated: () => void }) {
  const [candidates, setCandidates] = useState<WorkflowCandidate[]>([]);
  const [generated, setGenerated] = useState<GeneratedWorkflow[]>([]);
  const [busy, setBusy] = useState<'loading' | 'demo' | 'detect' | null>('loading');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    let active = true;
    Promise.all([getDetectedWorkflows(), getGeneratedWorkflows()]).then(([data, workflows]) => { if (active) { setCandidates(data); setGenerated(workflows); } })
      .catch(error => { if (active) setError(error instanceof Error ? error.message : 'Unable to load workflows.'); })
      .finally(() => { if (active) setBusy(null); });
    return () => { active = false; mounted.current = false; };
  }, []);

  async function generate() {
    setBusy('demo'); setError(''); setNotice('');
    try {
      const events = await generateDemoWorkflow();
      if (!mounted.current) return;
      onDemoGenerated();
      setNotice('DEMO DATA: ' + events.length + ' activity events created across ' + new Set(events.map(event => event.sessionId)).size + ' sessions. Inspect Activity Monitor, then select Run Detection.');
    } catch (error) { if (mounted.current) setError(error instanceof Error ? error.message : 'Unable to generate demo data.'); }
    finally { if (mounted.current) setBusy(null); }
  }

  async function detect() {
    setBusy('detect'); setError(''); setNotice('');
    try {
      const data = await detectWorkflows();
      if (!mounted.current) return;
      setCandidates(data);
      setNotice('Detection complete: ' + data.length + ' repeated workflow candidate(s). Detection does not approve or execute workflows.');
    } catch (error) { if (mounted.current) setError(error instanceof Error ? error.message : 'Unable to detect workflows.'); }
    finally { if (mounted.current) setBusy(null); }
  }

  return (
    <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-6" aria-labelledby="workflows-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 id="workflows-title" className="text-xl font-semibold">Detected Workflows</h2><p className="mt-2 text-slate-600">Find repeated patterns in the activity events above.</p></div>
        <span className="rounded-full bg-blue-50 px-3 py-1 text-sm font-medium text-blue-800">Deterministic discovery</span>
      </div>
      <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50 p-4">
        <p className="text-sm font-semibold text-blue-950">Demo walkthrough</p>
        <p className="mt-1 text-sm leading-6 text-blue-900">Generate Demo Workflow → Run Detection → Understand Workflow → Generate Workflow → Review → Approve → Execute Workflow</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button disabled={busy !== null} onClick={() => void generate()} className="rounded-lg border border-blue-300 bg-white px-4 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50">{busy === 'demo' ? 'Generating…' : 'Generate Demo Workflow'}</button>
          <button disabled={busy !== null} onClick={() => void detect()} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50">{busy === 'detect' ? 'Detecting…' : 'Run Detection'}</button>
        </div>
        <p className="mt-3 text-sm text-blue-900">DEMO DATA creates simulated Gmail → CRM → Slack actions. No external apps are accessed.</p>
      </div>
      <p role="status" className="mt-4 text-sm text-slate-700">{notice}</p>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error} Previous results, if present, have been retained.</p>}
      {busy === 'loading' ? <p className="py-6 text-slate-500">Loading detected workflows…</p> : candidates.length === 0 ? <p className="py-6 text-slate-500">No repeated workflows detected yet. A consecutive sequence of 3–5 actions must occur at least twice.</p> : (
        <div className="mt-5 space-y-5">{candidates.map(candidate => (
          <article key={candidate.id} className="rounded-xl border border-slate-200 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1"><h3 className="break-words text-lg font-semibold">{candidate.name}</h3><p className="mt-1 break-words text-sm text-slate-600">{candidate.description}</p></div>
              <span className="rounded-full bg-amber-50 px-3 py-1 text-sm font-semibold text-amber-800">{statusLabels[candidate.status]}</span>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">{candidate.apps.map(app => <span key={app} className="max-w-full break-words rounded-md bg-slate-100 px-2 py-1 text-sm text-slate-700">{app}</span>)}</div>
            <dl className="mt-5 grid gap-4 sm:grid-cols-3">
              <div><dt className="text-sm text-slate-500">Occurrences</dt><dd className="mt-1 text-2xl font-semibold">{candidate.occurrenceCount}</dd></div>
              <div><dt className="text-sm text-slate-500">Sessions</dt><dd className="mt-1 text-2xl font-semibold">{candidate.sessionIds.length}</dd></div>
              <div><dt className="text-sm text-slate-500">Discovery confidence</dt><dd className="mt-1 text-2xl font-semibold">{Math.round(candidate.confidence * 100)}%</dd><p className="text-sm text-slate-500">Heuristic score, not an AI probability</p></div>
            </dl>
            <h4 className="mt-5 text-sm font-semibold text-slate-700">Action sequence</h4>
            <ol className="mt-2 space-y-2">{candidate.sequence.map((step, index) => <li key={index} className="flex items-start gap-3 rounded-lg bg-slate-50 p-3"><span className="text-sm font-semibold text-blue-700">{index + 1}.</span><span className="min-w-0 break-words font-mono text-sm">{step.normalizedAction}</span></li>)}</ol>
            <p className="mt-4 break-words text-sm leading-6 text-slate-700">{candidate.detectionReason}</p>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-slate-500">First detected</dt><dd><time dateTime={candidate.firstDetectedAt}>{new Date(candidate.firstDetectedAt).toLocaleString()}</time></dd></div>
              <div><dt className="text-slate-500">Last detected</dt><dd><time dateTime={candidate.lastDetectedAt}>{new Date(candidate.lastDetectedAt).toLocaleString()}</time></dd></div>
            </dl>
            <details className="mt-4 text-sm"><summary className="cursor-pointer text-blue-700">View session IDs</summary><ul className="mt-2 space-y-1 font-mono text-slate-600">{candidate.sessionIds.map(id => <li className="break-all" key={id}>{id}</li>)}</ul></details>
            <WorkflowUnderstanding key={JSON.stringify([candidate.id, candidate.sequence, candidate.occurrenceCount, candidate.sessionIds.length, candidate.understanding])} candidate={candidate} />
            <GeneratedWorkflowPanel candidateId={candidate.id} existingWorkflow={generated.find(item => item.candidateId === candidate.id)} />
          </article>
        ))}</div>
      )}
      <p className="mt-5 border-t border-slate-100 pt-4 text-sm leading-6 text-slate-500">Results reflect the last detection run. Generated workflows require explicit user approval before automation. No automation is executed during workflow generation or approval.</p>
    </section>
  );
}
