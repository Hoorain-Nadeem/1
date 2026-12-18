import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import axios from 'axios';
import { ErrorBox, Spinner, StatusBadge } from '../components/ui.jsx';
import StatusTracker from '../components/StatusTracker.jsx';
import { formatDateTime } from '../utils.js';

// Public page, no login. The server only returns status, service, area, schedule and timeline times.
export default function Track() {
  const { tn } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const base = import.meta.env.VITE_API_URL || '/api';
    let stop = false;
    const load = () =>
      axios
        .get(`${base}/public/track/${encodeURIComponent(tn)}`)
        .then((r) => !stop && setData(r.data))
        .catch((e) => !stop && setError(e.response?.data?.message || 'Could not load this tracking number'));
    load();
    const timer = setInterval(load, 15000); // no login means no socket, so we poll
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [tn]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <p className="font-display text-2xl font-bold text-brand">Sahulat</p>
      <h1 className="mt-4 text-2xl font-bold">Track {tn}</h1>
      {error ? (
        <div className="mt-4"><ErrorBox>{error}</ErrorBox></div>
      ) : !data ? (
        <Spinner />
      ) : (
        <div className="mt-4 space-y-4">
          <div className="card space-y-1">
            <div className="flex items-center justify-between">
              <p className="font-semibold">{data.serviceName}</p>
              <StatusBadge status={data.status} />
            </div>
            <p className="text-sm text-ink/70">{data.area} · scheduled {formatDateTime(data.scheduledFor)}</p>
          </div>
          <div className="card">
            <StatusTracker status={data.status} history={data.timeline} />
          </div>
        </div>
      )}
      <p className="mt-6 text-sm"><Link to="/login" className="text-brand underline">Sign in to Sahulat</Link></p>
    </div>
  );
}
