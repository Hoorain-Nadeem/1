import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';
import api from '../api/client.js';
import { useAuth } from './AuthContext.jsx';

const SocketContext = createContext({ socket: null, unread: 0, refreshUnread: () => {} });
export const useSocket = () => useContext(SocketContext);

// Set VITE_SOCKET_URL only when the API runs on a host that keeps connections open (Render, Railway...).
// On Vercel leave it empty: the app then checks for news every few seconds instead.
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL;

export function SocketProvider({ children }) {
  const { user } = useAuth();
  const userId = user?._id;
  const navigate = useNavigate();
  const [socket, setSocket] = useState(null);
  const [unread, setUnread] = useState(0);

  const refreshUnread = useCallback(async () => {
    try {
      setUnread((await api.get('/notifications/unread-count')).data.unread);
    } catch {
      /* the badge just keeps its last value */
    }
  }, []);

  // A notification becomes a clickable toast that opens the booking.
  const showToast = useCallback(
    (n) =>
      toast.custom(
        (t) => (
          <button
            onClick={() => {
              toast.dismiss(t.id);
              navigate(n.booking ? `/bookings/${n.booking}` : '/notifications');
            }}
            className={`w-full max-w-sm rounded-lg border border-line border-l-4 border-l-brand bg-white p-3 text-left shadow-lg ${t.visible ? 'animate-enter' : 'opacity-0'}`}
          >
            <p className="text-sm font-semibold text-ink">{n.title}</p>
            <p className="text-sm text-ink/70">{n.message}</p>
          </button>
        ),
        { duration: 6000 }
      ),
    [navigate]
  );

  useEffect(() => {
    if (!userId) {
      setSocket(null);
      setUnread(0);
      return undefined;
    }

    // Mode 1: live socket. The browser sends the session cookie in the handshake.
    if (SOCKET_URL) {
      const s = io(SOCKET_URL, { withCredentials: true });
      setSocket(s);
      refreshUnread();
      s.on('notification:new', showToast);
      s.on('notification:unread', ({ count }) => setUnread(count));
      s.on('connect_error', (err) => console.warn('Socket connection refused:', err.message));
      return () => {
        s.disconnect();
        setSocket(null);
      };
    }

    // Mode 2: no socket server. Check for unread notifications regularly and toast the new ones.
    setSocket(null);
    const seen = new Set();
    let first = true; // the first check only records what already exists
    const poll = async () => {
      if (document.hidden) return;
      try {
        const { data } = await api.get('/notifications', { params: { unread: 'true' } });
        setUnread(data.unread);
        for (const n of data.notifications) {
          if (!seen.has(n._id)) {
            seen.add(n._id);
            if (!first) showToast(n);
          }
        }
        first = false;
      } catch {
        /* try again on the next tick */
      }
    };
    poll();
    const id = setInterval(poll, 12000);
    return () => clearInterval(id);
  }, [userId, refreshUnread, showToast]);

  const value = useMemo(() => ({ socket, unread, refreshUnread }), [socket, unread, refreshUnread]);
  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}
