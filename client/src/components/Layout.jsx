import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import api from '../api/client.js';
import { formatPKR } from '../utils.js';
import { usePolling } from '../hooks/usePolling.js';
import NotificationBell from './NotificationBell.jsx';

// Small inline icon set (stroke icons, 24x24).
const ICON_PATHS = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  calendar: 'M7 3v4M17 3v4M4 9h16M5 5h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1z',
  wallet: 'M3 7a2 2 0 012-2h13v4M3 7v11a2 2 0 002 2h15a1 1 0 001-1v-9a1 1 0 00-1-1H5a2 2 0 01-2-2zM16 14h2',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zM9 12l2 2 4-4',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  users: 'M16 11a4 4 0 10-8 0 4 4 0 008 0zM4 21a8 8 0 0116 0',
  bell: 'M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0',
  chart: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
  logout: 'M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9',
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'M6 6l12 12M18 6L6 18',
};

function Icon({ name, className = 'h-5 w-5' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

const LINKS = {
  Customer: [
    ['/', 'Book a service', 'home'],
    ['/bookings', 'My bookings', 'calendar'],
    ['/wallet', 'Wallet', 'wallet'],
  ],
  Provider: [
    ['/', 'My jobs', 'list'],
    ['/apply', 'Verification', 'shield'],
  ],
  Admin: [
    ['/', 'Dashboard', 'chart'],
    ['/admin/bookings', 'Bookings', 'calendar'],
    ['/admin/providers', 'Providers', 'users'],
  ],
};

function WalletCard() {
  const [balance, setBalance] = useState(null);
  const { socket } = useSocket();
  const load = useCallback(() => api.get('/wallet').then((r) => setBalance(r.data.balance)).catch(() => {}), []);
  usePolling(load, 30000, !socket);
  useEffect(() => {
    load();
    socket?.on('booking:paid', load);
    socket?.on('booking:updated', load);
    window.addEventListener('wallet:changed', load);
    return () => {
      socket?.off('booking:paid', load);
      socket?.off('booking:updated', load);
      window.removeEventListener('wallet:changed', load);
    };
  }, [socket, load]);
  if (balance === null) return null;
  return (
    <Link to="/wallet" className="mx-3 mb-3 block rounded-lg bg-white/10 px-3 py-2.5 hover:bg-white/15">
      <span className="block text-xs text-white/60">Wallet balance</span>
      <span className="font-display text-lg font-bold">{formatPKR(balance)}</span>
    </Link>
  );
}

// The same sidebar content is used by the fixed desktop sidebar and the mobile drawer.
function SidebarContent({ onNavigate }) {
  const { user, logout } = useAuth();
  const { unread } = useSocket();
  const navigate = useNavigate();
  const links = LINKS[user.role] || [];
  const item = ({ isActive }) =>
    `flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${isActive ? 'bg-white/15 text-white' : 'text-white/70 hover:bg-white/10 hover:text-white'}`;

  return (
    <div className="flex h-full flex-col">
      <Link to="/" onClick={onNavigate} className="px-5 py-5 font-display text-2xl font-bold tracking-tight">
        Sahulat
      </Link>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3" aria-label="Main">
        {links.map(([to, label, icon]) => (
          <NavLink key={to} to={to} end={to === '/'} onClick={onNavigate} className={item}>
            <Icon name={icon} />
            {label}
          </NavLink>
        ))}
        <NavLink to="/notifications" onClick={onNavigate} className={item}>
          <Icon name="bell" />
          <span className="flex-1">Notifications</span>
          {unread > 0 && <span className="min-w-[20px] rounded-full bg-marigold px-1.5 text-center text-xs font-bold leading-5 text-ink">{unread > 99 ? '99+' : unread}</span>}
        </NavLink>
      </nav>
      {user.role === 'Customer' && <WalletCard />}
      <div className="border-t border-white/10 p-3">
        <div className="mb-2 px-2">
          <p className="truncate text-sm font-semibold">{user.name}</p>
          <p className="text-xs text-white/55">{user.role}</p>
        </div>
        <button
          className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-white/70 hover:bg-white/10 hover:text-white"
          onClick={async () => {
            onNavigate?.();
            await logout();
            navigate('/login');
          }}
        >
          <Icon name="logout" />
          Sign out
        </button>
      </div>
    </div>
  );
}

export default function Layout() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  return (
    <div className="min-h-screen lg:pl-64">
      {/* Large screens: fixed sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-40 hidden w-64 bg-ink text-white lg:block">
        <SidebarContent />
      </aside>

      {/* Small screens: top bar + slide-in drawer */}
      <header className="no-print sticky top-0 z-30 flex items-center justify-between bg-ink px-3 py-2 text-white lg:hidden">
        <button className="rounded-md p-2 hover:bg-white/10" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open}>
          <Icon name="menu" className="h-6 w-6" />
        </button>
        <Link to="/" className="font-display text-xl font-bold tracking-tight">
          Sahulat
        </Link>
        <NotificationBell />
      </header>

      {open && (
        <div className="no-print fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-ink text-white shadow-xl">
            <button className="absolute right-2 top-3 rounded-md p-2 text-white/70 hover:bg-white/10" onClick={() => setOpen(false)} aria-label="Close menu">
              <Icon name="close" />
            </button>
            <SidebarContent onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
        <Outlet />
      </main>
    </div>
  );
}
