import { useCallback, useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { confirmDialog, successDialog } from '../lib/alert.js';
import api, { errorMessage, newIdempotencyKey } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { usePolling } from '../hooks/usePolling.js';
import { useSocket } from '../context/SocketContext.jsx';
import { ErrorBox, Spinner, StatusBadge } from '../components/ui.jsx';
import StatusTracker from '../components/StatusTracker.jsx';
import { formatDateTime, formatPKR } from '../utils.js';

// The provider's next step for each status.
const NEXT = { Accepted: 'On the way', 'On the way': 'In Progress', 'In Progress': 'Completed' };
const NEXT_LABEL = { 'On the way': "I'm on the way", 'In Progress': 'Start the job', Completed: 'Mark completed' };
const PAYABLE = ['Accepted', 'On the way', 'In Progress', 'Completed'];

function Row({ label, children }) {
  return (
    <div className="flex justify-between gap-4 border-b border-line py-2 text-sm last:border-0">
      <dt className="text-ink/60">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}

function ReviewForm({ bookingId, onDone }) {
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm({ defaultValues: { rating: '5' } });
  const onSubmit = async (v) => {
    try {
      await api.post(`/bookings/${bookingId}/review`, { rating: Number(v.rating), comment: v.comment });
      toast.success('Thanks for your review!');
      onDone();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="card space-y-3">
      <h3 className="text-lg font-bold">How did it go?</h3>
      <div>
        <label className="label" htmlFor="rating">Rating</label>
        <select id="rating" className="input" {...register('rating')}>
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>{n} out of 5</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="comment">Comment (optional)</label>
        <textarea id="comment" rows={2} maxLength={500} className="input" {...register('comment')} />
      </div>
      <button className="btn btn-primary" disabled={isSubmitting}>Submit review</button>
    </form>
  );
}

export default function BookingDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { socket } = useSocket();
  const [booking, setBooking] = useState(null);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [quote, setQuote] = useState('');
  const [note, setNote] = useState('');
  const payKey = useRef(null); // kept across retries of the SAME payment attempt

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/bookings/${id}`);
      setBooking(data.booking);
      setHistory(data.history);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);
  usePolling(load, 8000, !socket); // no live socket (Vercel): refresh every 8 seconds

  // Live updates: join this booking's room and refetch whenever the server says it changed.
  useEffect(() => {
    if (!socket) return undefined;
    const join = () => socket.emit('booking:watch', id);
    const onChange = (p) => {
      if (!p || p.bookingId === id) load();
    };
    join();
    socket.on('connect', join); // re-join after a dropped connection
    socket.on('booking:status', onChange);
    socket.on('booking:paid', onChange);
    return () => {
      socket.emit('booking:unwatch', id);
      socket.off('connect', join);
      socket.off('booking:status', onChange);
      socket.off('booking:paid', onChange);
    };
  }, [socket, id, load]);

  const setStatus = async (status) => {
    setBusy(true);
    try {
      const body = { status };
      if (note.trim()) body.note = note.trim();
      if (status === 'Accepted' && quote) body.price = Number(quote);
      const { data } = await api.patch(`/bookings/${id}/status`, body);
      setBooking(data.booking);
      setHistory(data.history);
      setNote('');
      toast.success(status === 'Cancelled' ? 'Booking cancelled' : `Booking is now "${status}"`);
      window.dispatchEvent(new Event('wallet:changed'));
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const pay = async () => {
    setBusy(true);
    if (!payKey.current) payKey.current = newIdempotencyKey();
    try {
      const { data } = await api.post(`/bookings/${id}/pay`, null, { headers: { 'Idempotency-Key': payKey.current } });
      payKey.current = null; // finished: the next payment gets a new key
      setBooking(data.booking);
      window.dispatchEvent(new Event('wallet:changed'));
      load();
      if (data.replayed) {
        toast.success('This payment was already completed. You were not charged again.');
      } else {
        const goReceipt = await successDialog({ title: 'Payment successful', text: `${formatPKR(data.payment.amount)} was paid from your wallet.`, actionText: 'View receipt' });
        if (goReceipt) navigate(`/bookings/${id}/receipt`);
      }
    } catch (e) {
      // A real answer from the server (e.g. "insufficient balance") ends this attempt.
      // With no response at all (network drop) we keep the key so the retry cannot double-charge.
      if (e.response) payKey.current = null;
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!booking) return error ? <ErrorBox>{error}</ErrorBox> : <Spinner />;

  const isCustomer = user.role === 'Customer';
  const isProvider = user.role === 'Provider';
  const isAdmin = user.role === 'Admin';
  const status = booking.status;
  const canCancel =
    (isCustomer && ['Requested', 'Accepted'].includes(status)) ||
    (isProvider && ['Accepted', 'On the way'].includes(status)) ||
    (isAdmin && ['Requested', 'Accepted', 'On the way', 'In Progress'].includes(status));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-ink/60">{booking.trackingNumber}</p>
          <h1 className="text-xl font-bold sm:text-2xl">{booking.serviceName}</h1>
        </div>
        <div className="flex gap-2">
          <StatusBadge status={status} />
          <StatusBadge status={booking.paymentStatus} />
        </div>
      </div>

      <div className="card">
        <StatusTracker status={status} history={history} />
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <dl className="card">
          <Row label="Provider">{booking.providerName}</Row>
          <Row label="Customer">{booking.customerName}</Row>
          <Row label="Area">{booking.area}</Row>
          <Row label="Address">{booking.address || 'Shared after you accept'}</Row>
          {booking.customerPhone && !isCustomer && <Row label="Phone">{booking.customerPhone}</Row>}
          <Row label="Scheduled">{formatDateTime(booking.scheduledFor)}</Row>
          <Row label={status === 'Requested' ? 'Estimated price' : 'Price'}>{formatPKR(booking.price)}</Row>
          {booking.notes && <Row label="Notes">{booking.notes}</Row>}
        </dl>

        <div className="space-y-3">
          {isProvider && status === 'Requested' && (
            <div className="card space-y-3">
              <h3 className="text-lg font-bold">New job request</h3>
              <div>
                <label className="label" htmlFor="quote">Confirm your quote in PKR (optional)</label>
                <input id="quote" type="number" min="0" className="input" value={quote} onChange={(e) => setQuote(e.target.value)} placeholder={String(booking.price)} />
                <p className="mt-1 text-xs text-ink/60">Must be within the service's price range. Leave empty to keep the estimate.</p>
              </div>
              <div className="flex gap-2">
                <button className="btn btn-primary flex-1" disabled={busy} onClick={() => setStatus('Accepted')}>Accept job</button>
                <button className="btn btn-danger" disabled={busy} onClick={async () => (await confirmDialog({ title: 'Decline this job?', text: 'The customer will be told you cannot take it.', confirmText: 'Yes, decline', danger: true })) && setStatus('Cancelled')}>Decline</button>
              </div>
            </div>
          )}

          {isProvider && NEXT[status] && (
            <div className="card space-y-3">
              <h3 className="text-lg font-bold">Update the customer</h3>
              <input className="input" placeholder="Add a note (optional)" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} aria-label="Note" />
              <button className="btn btn-primary w-full" disabled={busy} onClick={() => setStatus(NEXT[status])}>
                {NEXT_LABEL[NEXT[status]]}
              </button>
            </div>
          )}

          {isCustomer && PAYABLE.includes(status) && booking.paymentStatus === 'unpaid' && (
            <div className="card space-y-3">
              <h3 className="text-lg font-bold">Pay {formatPKR(booking.price)}</h3>
              <p className="text-sm text-ink/70">Paid from your Sahulat Wallet. Pressing the button twice, or retrying after a bad connection, never charges you twice.</p>
              <button className="btn btn-primary w-full" disabled={busy} onClick={pay}>
                {busy ? 'Processing…' : 'Pay from wallet'}
              </button>
              <Link to="/wallet" className="block text-center text-sm text-brand underline">Add money to wallet</Link>
            </div>
          )}

          {booking.paymentStatus !== 'unpaid' && (
            <Link to={`/bookings/${id}/receipt`} className="btn btn-outline w-full">View receipt</Link>
          )}

          {canCancel && (
            <button
              className="btn btn-danger w-full"
              disabled={busy}
              onClick={async () =>
                (await confirmDialog({
                  title: 'Cancel this booking?',
                  text: booking.paymentStatus === 'paid' ? 'Your payment will be refunded to the wallet.' : 'This cannot be undone.',
                  confirmText: 'Yes, cancel it',
                  cancelText: 'Keep booking',
                  danger: true,
                })) && setStatus('Cancelled')
              }
            >
              Cancel booking
            </button>
          )}
          {status === 'Cancelled' && booking.paymentStatus === 'refunded' && (
            <p className="rounded-md bg-sky-100 px-3 py-2 text-sm text-sky-900">The payment was refunded to the customer's wallet.</p>
          )}
        </div>
      </div>

      {isCustomer && status === 'Completed' && !booking.reviewed && <ReviewForm bookingId={id} onDone={load} />}

      <div className="card">
        <h3 className="mb-3 text-lg font-bold">History</h3>
        <ol className="space-y-2 text-sm">
          {[...history].reverse().map((e) => (
            <li key={e._id} className="flex flex-wrap justify-between gap-2 border-b border-line pb-2 last:border-0">
              <span>
                <strong>{e.to}</strong> by {e.actorName} ({e.actorRole}){e.note ? ` · "${e.note}"` : ''}
              </span>
              <span className="text-ink/60">{formatDateTime(e.at)}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
