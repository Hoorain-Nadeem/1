import { useCallback, useEffect, useRef, useState } from 'react';
import api, { errorMessage, newIdempotencyKey } from '../api/client.js';
import toast from 'react-hot-toast';
import { Empty, ErrorBox, Spinner } from '../components/ui.jsx';
import { formatDateTime, formatPKR } from '../utils.js';

const TYPE_LABEL = { topup: 'Top-up', debit: 'Payment', refund: 'Refund' };

export default function Wallet() {
  const [data, setData] = useState(null);
  const [amount, setAmount] = useState('1000');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const key = useRef(null);

  const load = useCallback(() => {
    api.get('/wallet').then((r) => setData(r.data)).catch((e) => setError(errorMessage(e)));
  }, []);
  useEffect(load, [load]);

  const topUp = async () => {
    setBusy(true);
    if (!key.current) key.current = newIdempotencyKey();
    try {
      const { data: res } = await api.post('/wallet/topup', { amount: Number(amount) }, { headers: { 'Idempotency-Key': key.current } });
      key.current = null;
      toast.success(res.replayed ? 'That top-up was already applied. No double credit.' : `Added ${formatPKR(Number(amount))} to your wallet`);
      window.dispatchEvent(new Event('wallet:changed'));
      load();
    } catch (e) {
      if (e.response) key.current = null;
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!data) return error ? <ErrorBox>{error}</ErrorBox> : <Spinner />;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Sahulat Wallet</h1>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="card">
          <p className="text-sm text-ink/60">Balance</p>
          <p className="font-display text-4xl font-bold">{formatPKR(data.balance)}</p>
        </div>
        <div className="card space-y-3">
          <h2 className="text-lg font-bold">Add money (simulated)</h2>
          <div className="flex flex-wrap gap-2">
            {[500, 1000, 5000, 10000].map((n) => (
              <button key={n} className="btn btn-outline" onClick={() => setAmount(String(n))}>{formatPKR(n)}</button>
            ))}
          </div>
          <label className="label" htmlFor="amt">Amount in PKR (100 to 100,000)</label>
          <input id="amt" type="number" className="input" min="100" max="100000" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <button className="btn btn-primary w-full" disabled={busy} onClick={topUp}>{busy ? 'Adding…' : 'Add to wallet'}</button>
          <p className="text-xs text-ink/60">No real money moves. This is a demo wallet.</p>
        </div>
      </div>
      <div className="card">
        <h2 className="mb-3 text-lg font-bold">Recent activity</h2>
        {data.transactions.length === 0 ? (
          <Empty title="No activity yet" />
        ) : (
          <ul className="divide-y divide-line text-sm">
            {data.transactions.map((t) => (
              <li key={t._id} className="flex items-center justify-between gap-3 py-2">
                <div>
                  <p className="font-medium">{TYPE_LABEL[t.type]} · {t.reason}</p>
                  <p className="text-ink/60">{formatDateTime(t.createdAt)}</p>
                </div>
                <div className="text-right">
                  <p className={`font-semibold ${t.type === 'debit' ? 'text-danger' : 'text-brand-dark'}`}>
                    {t.type === 'debit' ? '−' : '+'}{formatPKR(t.amount)}
                  </p>
                  <p className="text-ink/60">Balance {formatPKR(t.balanceAfter)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
