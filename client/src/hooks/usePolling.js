import { useEffect, useRef } from 'react';

// Calls `fn` every `ms` milliseconds while the tab is visible. Used when there is no live
// socket connection (for example when the API runs on Vercel, which cannot keep sockets open).
export function usePolling(fn, ms, enabled = true) {
  const saved = useRef(fn);
  saved.current = fn;
  useEffect(() => {
    if (!enabled) return undefined;
    const id = setInterval(() => {
      if (!document.hidden) saved.current();
    }, ms);
    return () => clearInterval(id);
  }, [ms, enabled]);
}
