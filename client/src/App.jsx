import { lazy, Suspense } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Layout from './components/Layout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { Spinner } from './components/ui.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Track from './pages/Track.jsx';
import CustomerHome from './pages/CustomerHome.jsx';
import BookProvider from './pages/BookProvider.jsx';
import Bookings from './pages/Bookings.jsx';
import BookingDetail from './pages/BookingDetail.jsx';
import Receipt from './pages/Receipt.jsx';
import Wallet from './pages/Wallet.jsx';
import ProviderHome from './pages/ProviderHome.jsx';
import ProviderApply from './pages/ProviderApply.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import AdminBookings from './pages/AdminBookings.jsx';
import AdminProviders from './pages/AdminProviders.jsx';
import Notifications from './pages/Notifications.jsx';
import NotFound from './pages/NotFound.jsx';

// The 3D landing page (and three.js) is only downloaded for visitors who are not signed in.
const Landing = lazy(() => import('./pages/Landing.jsx'));

// "/" shows a different home for each role.
function Home() {
  const { user } = useAuth();
  if (user.role === 'Admin') return <AdminDashboard />;
  if (user.role === 'Provider') return <ProviderHome />;
  return <CustomerHome />;
}

// Signed-out visitors see the landing page at "/" and are sent to login anywhere else.
function Gate() {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  if (loading) return <Spinner />;
  if (!user) {
    return pathname === '/' ? (
      <Suspense fallback={<Spinner label="Loading" />}>
        <Landing />
      </Suspense>
    ) : (
      <Navigate to="/login" replace />
    );
  }
  return <Outlet />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/track/:tn" element={<Track />} />

      <Route element={<Gate />}>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="bookings/:id" element={<BookingDetail />} />
          <Route path="bookings/:id/receipt" element={<Receipt />} />

          <Route element={<ProtectedRoute roles={['Customer']} />}>
            <Route path="providers/:id/book" element={<BookProvider />} />
            <Route path="bookings" element={<Bookings title="My bookings" />} />
            <Route path="wallet" element={<Wallet />} />
          </Route>

          <Route element={<ProtectedRoute roles={['Provider']} />}>
            <Route path="apply" element={<ProviderApply />} />
          </Route>

          <Route element={<ProtectedRoute roles={['Admin']} />}>
            <Route path="admin/bookings" element={<AdminBookings />} />
            <Route path="admin/providers" element={<AdminProviders />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
