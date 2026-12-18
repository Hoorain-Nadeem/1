import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { usePolling } from '../hooks/usePolling.js';
import { Empty, ErrorBox, Spinner, StatusBadge } from '../components/ui.jsx';
import { formatDateTime, formatPKR } from '../utils.js';

// Used by customers ("My bookings") and providers ("My jobs"); the server scopes the list by role.
export default function Bookings({ title }) {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [bookings, setBookings] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api.get('/bookings').then((r) => setBookings(r.data.bookings)).catch((e) => setError(errorMessage(e)));
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  usePolling(load, 10000, !socket);

  // Live refresh when a job arrives or any booking of mine changes.
  useEffect(() => {
    if (!socket) return undefined;
    socket.on('job:new', load);
    socket.on('booking:updated', load);
    return () => {
      socket.off('job:new', load);
      socket.off('booking:updated', load);
    };
  }, [socket, load]);

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">{title}</h2>
      <ErrorBox>{error}</ErrorBox>
      {bookings === null ? (
        <Spinner />
      ) : bookings.length === 0 ? (
        <Empty title={user.role === 'Provider' ? 'No jobs yet' : 'No bookings yet'}>
          {user.role === 'Provider' ? 'New requests appear here the moment a customer books you.' : 'Choose a service to make your first booking.'}
        </Empty>
      ) : (
        <ul className="space-y-2">
          {bookings.map((b) => (
            <li key={b._id}>
              <Link to={`/bookings/${b._id}`} className="card flex flex-wrap items-center justify-between gap-3 hover:border-brand">
                <div>
                  <p className="font-semibold">
                    {b.serviceName} <span className="font-normal text-ink/50">· {b.trackingNumber}</span>
                  </p>
                  <p className="text-sm text-ink/70">
                    {user.role === 'Provider' ? `For ${b.customerName}` : `With ${b.providerName}`} · {b.area} · {formatDateTime(b.scheduledFor)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold">{formatPKR(b.price)}</span>
                  <StatusBadge status={b.status} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
