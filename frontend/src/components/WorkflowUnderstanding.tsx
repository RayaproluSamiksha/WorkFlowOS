import { useEffect, useRef, useState } from 'react';
import { understandWorkflow } from '../services/api';
import type { WorkflowCandidate } from '../types/workflow';

export default function WorkflowUnderstanding({ candidate }: { candidate: WorkflowCandidate }) {
  const [result, setResult] = useState(candidate.understanding);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const active = useRef(false);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  async function understand() {
    setBusy(true); setError('');
    try {
      const data = await understandWorkflow(candidate.id);
      if (active.current) setResult(data);
    } catch (error) { if (active.current) setError(error instanceof Error ? error.message : 'Unable to understand workflow. Please retry.'); }
    finally { if (active.current) setBusy(false); }
  }
  return <section className="mt-5 rounded-xl bg-slate-900 p-5 text-slate-100" aria-label="Workflow understanding" aria-busy={busy}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h4 className="font-semibold">What task does this pattern represent?</h4>
      <button onClick={() => void understand()} disabled={busy} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 disabled:opacity-50">{busy ? 'Understanding…' : error || result?.source === 'fallback' ? 'Retry understanding' : result ? 'Understand again' : 'Understand Workflow'}</button>
    </div>
    <div aria-live="polite">
      {busy && <p role="status" className="mt-3 text-sm text-slate-300">Interpreting the detected sequence…</p>}
      {error && <p role="alert" className="mt-3 text-sm text-red-300">{error} Your candidate and approval status are preserved.</p>}
      {result && <div className="mt-4 space-y-3 break-words text-sm leading-6">
        <p className="font-semibold text-blue-300">{result.source === 'ai' ? 'AI interpretation' : 'Deterministic fallback'}</p>
        {result.notice && <p className="text-slate-300">{result.notice}</p>}
        <dl className="space-y-3">
          <div><dt className="font-semibold">Intent</dt><dd>{result.intent}</dd></div>
          <div><dt className="font-semibold">Summary</dt><dd>{result.summary}</dd></div>
          <div><dt className="font-semibold">Reasoning</dt><dd>{result.reasoning}</dd></div>
          <div><dt className="font-semibold">Interpretation confidence: {Math.round(result.confidence * 100)}%</dt><dd className="text-slate-300">Heuristic assessment, not a calibrated probability.</dd></div>
        </dl>
        <p className="font-semibold">Confidence factors</p>
        <ul className="list-disc space-y-1 pl-5">{result.confidenceFactors.map((factor, index) => <li key={index}>{factor}</li>)}</ul>
        <p className="text-slate-400">Generated <time dateTime={result.generatedAt}>{new Date(result.generatedAt).toLocaleString()}</time>. Understanding does not approve or execute a workflow.</p>
      </div>}
    </div>
  </section>;
}
