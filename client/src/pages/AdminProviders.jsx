import { useCallback, useEffect, useState } from 'react';
import api, { errorMessage } from '../api/client.js';
import { useSocket } from '../context/SocketContext.jsx';
import { usePolling } from '../hooks/usePolling.js';
import toast from 'react-hot-toast';
import { confirmDialog, promptText } from '../lib/alert.js';
import { Empty, ErrorBox, Spinner, StatusBadge } from '../components/ui.jsx';
import { formatDate } from '../utils.js';

const TABS = ['pending', 'verified', 'rejected'];

function ProviderCard({ p, onChanged }) {
  const [busy, setBusy] = useState(false);

  const act = async (action, body, okMessage) => {
    setBusy(true);
    try {
      await api.patch(`/admin/providers/${p._id}/${action}`, body);
      toast.success(okMessage);
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    const ok = await confirmDialog({
      title: `Verify ${p.user?.name}?`,
      text: 'They will get the Verified badge and can start receiving jobs.',
      confirmText: 'Yes, verify',
    });
    if (ok) act('verify', undefined, `${p.user?.name} is now verified`);
  };

  const reject = async () => {
    const reason = await promptText({ title: `Reject ${p.user?.name}`, label: 'Reason shown to the provider', confirmText: 'Reject application' });
    if (reason) act('reject', { reason }, 'Application rejected');
  };

  const open = async (doc) => {
    try {
      const res = await api.get(`/providers/${p._id}/documents/${doc._id}`, { responseType: 'blob' });
      window.open(URL.createObjectURL(res.data), '_blank', 'noopener');
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <li className="card space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-display text-lg font-bold">{p.user?.name}</p>
          <p className="break-all text-sm text-ink/70">{p.user?.email} · {p.user?.phone || 'no phone'}</p>
        </div>
        <StatusBadge status={p.status} />
      </div>
      <p className="text-sm">
        {p.service?.name} ({p.service?.category}) · {p.yearsExperience} years · serves {p.areasServed.join(', ')}
      </p>
      {p.bio && <p className="text-sm text-ink/70">{p.bio}</p>}
      <p className="text-xs text-ink/55">Applied {formatDate(p.createdAt)}</p>
      <div className="text-sm">
        <p className="font-medium">Documents</p>
        {p.documents.length === 0 ? (
          <p className="text-ink/60">None uploaded (seeded account)</p>
        ) : (
          <ul className="mt-1 space-y-1">
            {p.documents.map((d) => (
              <li key={d._id}>
                <button className="text-brand underline" onClick={() => open(d)}>{d.kind}: {d.originalName}</button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {p.status === 'rejected' && <p className="text-sm text-danger">Rejected: {p.rejectionReason}</p>}
      <div className="flex flex-wrap gap-2">
        {p.status !== 'verified' && <button className="btn btn-primary" disabled={busy} onClick={verify}>Verify</button>}
        {p.status !== 'rejected' && <button className="btn btn-danger" disabled={busy} onClick={reject}>Reject</button>}
      </div>
    </li>
  );
}

export default function AdminProviders() {
  const { socket } = useSocket();
  const [tab, setTab] = useState('pending');
  const [providers, setProviders] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback((silent) => {
    if (!silent) setProviders(null); // background refreshes keep the list on screen
    api.get('/admin/providers', { params: { status: tab } }).then((r) => setProviders(r.data.providers)).catch((e) => setError(errorMessage(e)));
  }, [tab]);

  useEffect(() => load(), [load]);
  usePolling(() => load(true), 20000, !socket);

  useEffect(() => {
    if (!socket) return undefined;
    socket.on('provider:applied', load);
    return () => socket.off('provider:applied', load);
  }, [socket, load]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Provider verification</h1>
      <div className="flex gap-2" role="tablist">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`rounded-full border px-4 py-1.5 text-sm font-medium capitalize ${tab === t ? 'border-brand bg-brand text-white' : 'border-line bg-white'}`}>
            {t}
          </button>
        ))}
      </div>
      <ErrorBox>{error}</ErrorBox>
      {!providers ? (
        <Spinner />
      ) : providers.length === 0 ? (
        <Empty title={`No ${tab} providers`} />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {providers.map((p) => (
            <ProviderCard key={p._id} p={p} onChanged={load} />
          ))}
        </ul>
      )}
    </div>
  );
}
