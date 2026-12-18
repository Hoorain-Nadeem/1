import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../api/client.js';
import { useSocket } from '../context/SocketContext.jsx';
import { usePolling } from '../hooks/usePolling.js';
import { ErrorBox, Spinner, StatusBadge } from '../components/ui.jsx';
import { STEPS, formatPKR } from '../utils.js';

function Bars({ rows, labelKey, empty = 'No data in this range' }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  if (rows.length === 0) return <p className="text-sm text-ink/60">{empty}</p>;
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r[labelKey]} className="text-sm">
          <div className="flex justify-between">
            <span>{r[labelKey]}</span>
            <span className="font-semibold">{r.count}</span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-line">
            <div className="h-2 rounded-full bg-brand" style={{ width: `${(r.count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Stat({ label, value, hint }) {
  return (
    <div className="card">
      <p className="text-sm text-ink/60">{label}</p>
      <p className="font-display text-3xl font-bold">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink/55">{hint}</p>}
    </div>
  );
}

export default function AdminDashboard() {
  const { socket } = useSocket();
  const [stats, setStats] = useState(null);
  const [range, setRange] = useState({ from: '', to: '' });
  const [error, setError] = useState('');

  const load = useCallback(() => {
    const params = {};
    if (range.from) params.from = range.from;
    if (range.to) params.to = range.to;
    api.get('/admin/stats', { params }).then((r) => setStats(r.data)).catch((e) => setError(errorMessage(e)));
  }, [range]);

  useEffect(() => {
    load();
  }, [load]);
  usePolling(load, 15000, !socket);

  // Counts refresh themselves when bookings are created or change.
  useEffect(() => {
    if (!socket) return undefined;
    socket.on('booking:new', load);
    socket.on('booking:updated', load);
    return () => {
      socket.off('booking:new', load);
      socket.off('booking:updated', load);
    };
  }, [socket, load]);

  if (!stats) return error ? <ErrorBox>{error}</ErrorBox> : <Spinner />;
  const maxDay = Math.max(1, ...stats.revenue.byDay.map((d) => d.total));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-bold">Marketplace overview</h1>
        <div className="flex flex-wrap items-end gap-2 text-sm">
          <div>
            <label className="label" htmlFor="from">From</label>
            <input id="from" type="date" className="input" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="to">To</label>
            <input id="to" type="date" className="input" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} />
          </div>
          {(range.from || range.to) && (
            <button className="btn btn-outline" onClick={() => setRange({ from: '', to: '' })}>Clear</button>
          )}
        </div>
      </div>
      <ErrorBox>{error}</ErrorBox>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Bookings" value={stats.totalBookings} />
        <Stat label="Revenue (simulated)" value={formatPKR(stats.revenue.gross)} hint={`${stats.revenue.paidBookings} paid bookings`} />
        <Stat label={`Platform fee (${Math.round(stats.revenue.commissionRate * 100)}%)`} value={formatPKR(stats.revenue.platformFee)} />
        <Link to="/admin/providers">
          <Stat label="Providers awaiting review" value={stats.providers.pending ?? 0} hint="Open the queue" />
        </Link>
      </div>

      <div className="card">
        <h2 className="mb-3 text-lg font-bold">Bookings by status</h2>
        <ul className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[...STEPS, 'Cancelled'].map((s) => (
            <li key={s}>
              <Link to={`/admin/bookings?status=${encodeURIComponent(s)}`} className="block rounded-md border border-line p-3 hover:border-brand">
                <StatusBadge status={s} />
                <p className="mt-2 font-display text-2xl font-bold">{stats.byStatus[s] ?? 0}</p>
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div className="card">
          <h2 className="mb-3 text-lg font-bold">By category</h2>
          <Bars rows={stats.byCategory} labelKey="category" />
        </div>
        <div className="card">
          <h2 className="mb-3 text-lg font-bold">Top areas</h2>
          <Bars rows={stats.byArea} labelKey="area" />
        </div>
      </div>

      <div className="card">
        <h2 className="mb-3 text-lg font-bold">Revenue by day (simulated)</h2>
        {stats.revenue.byDay.length === 0 ? (
          <p className="text-sm text-ink/60">No paid bookings in this range.</p>
        ) : (
          <div className="flex h-40 items-end gap-1 overflow-x-auto" role="img" aria-label="Daily revenue bars">
            {stats.revenue.byDay.map((d) => (
              <div key={d.date} className="group flex min-w-[10px] flex-1 flex-col justify-end" title={`${d.date}: ${formatPKR(d.total)}`}>
                <div className="rounded-t bg-brand" style={{ height: `${Math.max(4, (d.total / maxDay) * 100)}%` }} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
