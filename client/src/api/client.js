import axios from 'axios';

// Login is a cookie set by the server (httpOnly, so JavaScript never sees it).
// withCredentials makes the browser send it with every request.
//
// VITE_API_URL empty (recommended on Vercel): calls go to "/api" on the SAME domain as the site, and
// client/vercel.json forwards them to the backend. The cookie is then first-party, which works in
// every browser (Safari and Chrome block cookies set from another domain).
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  // Required by the server's CSRF guard on every POST/PATCH/DELETE.
  headers: { 'X-Requested-With': 'sahulat' },
});

// If the server says we are no longer signed in (expired or logged out elsewhere),
// tell the app so it can show the login page. /auth/* calls handle their own 401s.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const url = err.config?.url || '';
    if (err.response?.status === 401 && !url.startsWith('/auth/')) {
      window.dispatchEvent(new Event('auth:expired'));
    }
    return Promise.reject(err);
  }
);

export const errorMessage = (err) =>
  err?.response?.data?.message || (err?.request ? 'Cannot reach the server. Check your connection.' : err?.message) || 'Something went wrong';

// A fresh random key per user action. Reusing the same key on a retry is what makes it safe.
export const newIdempotencyKey = () =>
  globalThis.crypto?.randomUUID?.() || `k-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;

export default api;
