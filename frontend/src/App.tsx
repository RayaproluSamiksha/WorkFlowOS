import { useEffect, useState } from 'react';
import DetectedWorkflows from './components/DetectedWorkflows';
import ActivityMonitor from './components/ActivityMonitor';
import ExecutionHistory from './components/ExecutionHistory';
import { getHealth, resetDemo } from './services/api';

type Connection = 'checking' | 'connected' | 'disconnected';

export default function App() {
  const [connection, setConnection] = useState<Connection>('checking');
  const [message, setMessage] = useState('Contacting the backend…');
  const [attempt, setAttempt] = useState(0);
  const [activityRevision, setActivityRevision] = useState(0);
  const [resetRevision, setResetRevision] = useState(0);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetNotice, setResetNotice] = useState('');

  async function handleReset() {
    setResetting(true); setResetError(''); setResetNotice('');
    try {
      await resetDemo();
      setResetRevision(value => value + 1);
      setConfirmReset(false);
      setResetNotice('Demo reset. Generate a demo workflow to start again.');
    } catch (error) {
      setResetError(error instanceof Error ? error.message : 'Unable to reset the demo.');
    } finally { setResetting(false); }
  }

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timeout = window.setTimeout(() => controller.abort(), 5000);
    setConnection('checking');
    setMessage('Contacting the backend…');
    getHealth(controller.signal)
      .then(() => {
        if (!active) return;
        setConnection('connected');
        setMessage('Health check passed · workflowos-backend');
      })
      .catch((error: unknown) => {
        if (!active) return;
        setConnection('disconnected');
        setMessage(controller.signal.aborted ? 'Health check timed out. Check that the backend is running.' : error instanceof Error ? error.message : 'Unable to reach the backend.');
      })
      .finally(() => window.clearTimeout(timeout));
    return () => { active = false; window.clearTimeout(timeout); controller.abort(); };
  }, [attempt]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-800 bg-slate-950 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-6">
          <div className="flex items-center gap-3"><span aria-hidden="true" className="grid h-10 w-10 place-items-center rounded-xl bg-blue-500 font-bold">W</span><h1 className="text-2xl font-bold tracking-tight">WorkFlowOS</h1></div>
          <span className="rounded-full border border-slate-700 px-4 py-1.5 text-sm text-slate-300">Phase 06 · Controlled execution</span>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-10">
        <p className="text-sm font-semibold uppercase tracking-widest text-blue-700">Workspace overview</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight">Your workflow control center</h2>
        <p className="mt-3 text-base text-slate-600">WorkFlowOS doesn't ask people to learn automation. It learns how people work.</p>
        <div className="my-8 grid gap-4 md:grid-cols-2">
          <section className="rounded-2xl bg-slate-900 p-6 text-white">
            <h2 className="text-sm font-medium text-slate-300">System status</h2>
            <p className="mt-3 text-2xl font-semibold">Controlled demo ready</p>
            <p className="mt-2 text-base text-slate-300">Discover, understand, review, approve, and execute simulated workflows. OS observation and real Gmail, CRM, and Slack access are not enabled.</p>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-6" aria-live="polite" aria-atomic="true">
            <h2 className="text-sm font-medium text-slate-600">Backend connection status</h2>
            <p className={'mt-3 text-2xl font-semibold ' + (connection === 'connected' ? 'text-emerald-700' : connection === 'disconnected' ? 'text-red-700' : 'text-slate-700')}>
              {connection === 'checking' ? 'Checking…' : connection === 'connected' ? 'Connected' : 'Disconnected'}
            </p>
            <p className="mt-2 break-words text-sm text-slate-600">{message}</p>
            <button onClick={() => setAttempt(value => value + 1)} disabled={connection === 'checking'} className="mt-4 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-wait disabled:opacity-50">Check connection</button>
          </section>
        </div>
        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4">
          {!confirmReset ? <button onClick={() => { setConfirmReset(true); setResetNotice(''); }} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-100">Reset Demo</button> : <div>
            <p className="text-sm text-slate-700">Clear all activity events, detected and generated workflows, approvals, and execution history in this local demo? This cannot be undone. Files and configuration will not change.</p>
            <div className="mt-3 flex gap-3">
              <button disabled={resetting} onClick={() => void handleReset()} className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{resetting ? 'Resetting…' : 'Confirm Reset Demo'}</button>
              <button disabled={resetting} onClick={() => { setConfirmReset(false); setResetError(''); }} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-50">Cancel</button>
            </div>
          </div>}
          {resetError && <p role="alert" className="mt-3 text-sm text-red-700">{resetError}</p>}
          {resetNotice && <p role="status" className="mt-3 text-sm text-emerald-700">{resetNotice}</p>}
        </div>
        <fieldset key={resetRevision} disabled={resetting} className="min-w-0 border-0 p-0 m-0">
          <ActivityMonitor refreshToken={activityRevision} />
          <DetectedWorkflows onDemoGenerated={() => setActivityRevision(value => value + 1)} />
          <ExecutionHistory />
        </fieldset>
        <footer className="mt-10 border-t border-slate-200 pt-6 text-sm leading-7 text-slate-500">Observe → Understand → Detect Repetition → Generate Workflow → User Approval → Automate → Learn</footer>
      </main>
    </div>
  );
}
