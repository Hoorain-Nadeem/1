import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import api, { errorMessage } from '../api/client.js';
import { ErrorBox, Spinner, StatusBadge } from '../components/ui.jsx';
import { formatDateTime, formatPKR } from '../utils.js';

export default function Receipt() {
  const { id } = useParams();
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/bookings/${id}/receipt`).then((r) => setReceipt(r.data.receipt)).catch((e) => setError(errorMessage(e)));
  }, [id]);

  if (!receipt) return error ? <ErrorBox>{error}</ErrorBox> : <Spinner />;
  // The QR opens the public tracking page, which shows no names, address or price.
  const trackUrl = `${window.location.origin}/track/${receipt.trackingNumber}`;

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <div className="no-print flex justify-between">
        <Link to={`/bookings/${id}`} className="text-sm text-brand underline">Back to booking</Link>
        <button className="btn btn-outline" onClick={() => window.print()}>Print receipt</button>
      </div>
      <article className="card space-y-4">
        <header className="flex items-start justify-between gap-3 border-b border-line pb-4">
          <div>
            <p className="font-display text-2xl font-bold text-brand">Sahulat</p>
            <p className="text-sm text-ink/60">Payment receipt</p>
          </div>
          <StatusBadge status={receipt.paymentStatus} />
        </header>
        <dl className="space-y-2 text-sm">
          {[
            ['Tracking number', receipt.trackingNumber],
            ['Paid on', formatDateTime(receipt.issuedAt)],
            ['Service', `${receipt.serviceName} (${receipt.category})`],
            ['Customer', receipt.customerName],
            ['Provider', receipt.providerName],
            ['Area', receipt.area],
            ['Scheduled for', formatDateTime(receipt.scheduledFor)],
            ['Payment method', receipt.method],
            ['Payment reference', receipt.paymentId],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4">
              <dt className="text-ink/60">{k}</dt>
              <dd className="break-all text-right font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="flex items-center justify-between border-t border-line pt-4">
          <span className="text-sm text-ink/60">Total {receipt.paymentStatus === 'refunded' ? '(refunded)' : 'paid'}</span>
          <span className="font-display text-2xl font-bold">{formatPKR(receipt.amount)}</span>
        </div>
        <div className="flex items-center gap-4 border-t border-line pt-4">
          <QRCodeSVG value={trackUrl} size={96} />
          <p className="text-sm text-ink/70">Scan to follow this booking's progress. The tracking page shows status only, no personal details.</p>
        </div>
      </article>
    </div>
  );
}
