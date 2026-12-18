import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../api/client.js';
import { useSocket } from '../context/SocketContext.jsx';
import { usePolling } from '../hooks/usePolling.js';
import toast from 'react-hot-toast';
import { Empty, ErrorBox, Spinner } from '../components/ui.jsx';
import { formatDateTime } from '../utils.js';

export default function Notifications() {
  const { socket } = useSocket();
  const navigate = useNavigate();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api.get('/notifications').then((r) => setItems(r.data.notifications)).catch((e) => setError(errorMessage(e)));
  }, []);
  useEffect(load, [load]);
  usePolling(load, 15000, !socket);

  useEffect(() => {
    if (!socket) return undefined;
    socket.on('notification:new', load);
    return () => socket.off('notification:new', load);
  }, [socket, load]);

  const open = async (n) => {
    if (!n.read) {
      await api.patch(`/notifications/${n._id}/read`).catch(() => {});
      setItems((list) => list.map((x) => (x._id === n._id ? { ...x, read: true } : x)));
    }
    if (n.booking) navigate(`/bookings/${n.booking}`);
  };

  const markAll = async () => {
    try {
      await api.patch('/notifications/read-all');
      setItems((list) => list.map((x) => ({ ...x, read: true })));
      toast.success('All notifications marked as read');
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  if (!items) return error ? <ErrorBox>{error}</ErrorBox> : <Spinner />;
  const unread = items.filter((n) => !n.read).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Notifications {unread > 0 && <span className="text-base font-normal text-ink/60">({unread} unread)</span>}</h1>
        <button className="btn btn-outline" disabled={unread === 0} onClick={markAll}>Mark all as read</button>
      </div>
      <ErrorBox>{error}</ErrorBox>
      {items.length === 0 ? (
        <Empty title="Nothing here yet">Booking updates and job alerts will show up here.</Empty>
      ) : (
        <ul className="space-y-2">
          {items.map((n) => (
            <li key={n._id}>
              <button onClick={() => open(n)} className={`card w-full text-left hover:border-brand ${n.read ? '' : 'border-l-4 border-l-brand bg-brand-soft/40'}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className={n.read ? 'font-medium' : 'font-bold'}>{n.title}</p>
                    <p className="text-sm text-ink/70">{n.message}</p>
                  </div>
                  <span className="whitespace-nowrap text-xs text-ink/55">{formatDateTime(n.createdAt)}</span>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
