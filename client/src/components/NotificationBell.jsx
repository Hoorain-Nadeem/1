import { Link } from 'react-router-dom';
import { useSocket } from '../context/SocketContext.jsx';

export default function NotificationBell() {
  const { unread } = useSocket();
  return (
    <Link
      to="/notifications"
      className="relative rounded-md p-2 hover:bg-white/10"
      aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {unread > 0 && (
        <span className="absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full bg-marigold px-1 text-center text-[11px] font-bold leading-[18px] text-ink">
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </Link>
  );
}
