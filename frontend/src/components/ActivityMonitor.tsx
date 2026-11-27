import { useEffect, useRef, useState } from 'react';
import { createActivity, getActivity } from '../services/api';
import type { ActivityEvent } from '../types/activity';

export default function ActivityMonitor({ refreshToken = 0 }: { refreshToken?: number }) {
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');
  const session = useRef('demo-session-' + crypto.randomUUID());
  const refreshVersion = useRef(0);
  const mounted = useRef(false);

  async function refresh() {
    const version = ++refreshVersion.current;
    try {
      const recent = await getActivity();
      if (!mounted.current || version !== refreshVersion.current) return;
      setEvents(recent); setReady(true); setError('');
    } catch (error) {
      if (!mounted.current || version !== refreshVersion.current) return;
      setReady(false); setError(error instanceof Error ? error.message : 'Unable to load activity.');
    } finally { if (mounted.current && version === refreshVersion.current) setLoading(false); }
  }

  useEffect(() => {
    mounted.current = true;
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 5000);
    return () => { mounted.current = false; ++refreshVersion.current; window.clearInterval(timer); };
  }, [refreshToken]);

  async function generateTestEvent() {
    setSending(true); setNotice('');
    try {
      const event = await createActivity({ app: 'Gmail', action: 'OPEN_EMAIL', timestamp: new Date().toISOString(), sessionId: session.current, metadata: { emailType: 'customer_request', source: 'demo-button' } });
      if (!mounted.current) return;
      ++refreshVersion.current;
      setEvents(previous => [event, ...previous.filter(item => item.id !== event.id)].slice(0, 100));
      setReady(true); setError(''); setLoading(false);
      setNotice('Demo event created.');
      await refresh();
    } catch (error) {
      if (mounted.current) setNotice(error instanceof Error ? error.message : 'Unable to create demo event.');
    } finally { if (mounted.current) setSending(false); }
  }

  return (
    <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-6" aria-labelledby="activity-title">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><h2 id="activity-title" className="text-lg font-semibold">Activity Monitor</h2><p className="mt-2 text-slate-600">Activity event collection is ready.</p><p className="mt-1 text-sm text-slate-500">Only events submitted by connected apps or the demo control appear here. No operating-system monitoring.</p></div>
        <span className={'rounded-full px-3 py-1 text-sm ' + (ready ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-600')}>{ready ? 'Monitoring ready' : loading ? 'Connecting…' : 'Backend unavailable'}</span>
      </div>
      <div className="my-5 flex flex-wrap items-center gap-3">
        <button disabled={sending} onClick={() => void generateTestEvent()} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50">{sending ? 'Sending…' : 'Generate Test Event'}</button>
        <button onClick={() => void refresh()} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-100">Refresh</button>
        <span className="text-sm text-slate-500">Explicit demo event · Refreshes every 5 seconds</span>
      </div>
      <p role="status" className="text-sm text-slate-700">{notice}</p>
      {error && <p role="alert" className="my-3 text-sm text-red-700">{error} {events.length > 0 && 'Showing the last loaded events.'}</p>}
      {loading ? <p className="py-6 text-slate-500">Loading activity…</p> : events.length === 0 ? <p className="py-6 text-slate-500">No events received yet. Generate a test event to try collection.</p> : (
        <div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><caption className="sr-only">Latest 100 received activity events, newest received first</caption>
          <thead className="border-b border-slate-200 text-slate-500"><tr>{['Application', 'Action', 'Time', 'Session', 'Metadata'].map(label => <th key={label} className="p-3 font-medium" scope="col">{label}</th>)}</tr></thead>
          <tbody>{events.map(event => <tr key={event.id} className="border-b border-slate-100 align-top">
            <td className="max-w-48 break-words p-3 font-semibold">{event.app}{event.metadata.demo === true && <span className="mt-1 block text-xs font-medium text-amber-800">DEMO DATA</span>}</td><td className="max-w-48 break-words p-3 font-mono">{event.action}</td>
            <td className="p-3"><time dateTime={event.timestamp} title={event.timestamp}>{new Date(event.timestamp).toLocaleString()}</time></td>
            <td className="max-w-48 break-all p-3 font-mono">{event.sessionId}</td>
            <td className="p-3">{Object.keys(event.metadata).length ? <details><summary className="cursor-pointer text-blue-700">View metadata</summary><pre className="mt-2 max-w-64 whitespace-pre-wrap break-words rounded bg-slate-50 p-2">{JSON.stringify(event.metadata, null, 2)}</pre></details> : '—'}</td>
          </tr>)}</tbody>
        </table></div>
      )}
    </section>
  );
}
