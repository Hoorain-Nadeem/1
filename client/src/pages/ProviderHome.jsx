import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client.js';
import { Spinner, StatusBadge } from '../components/ui.jsx';
import Bookings from './Bookings.jsx';

export default function ProviderHome() {
  const [provider, setProvider] = useState(undefined);

  useEffect(() => {
    api.get('/providers/me').then((r) => setProvider(r.data.provider)).catch(() => setProvider(null));
  }, []);

  if (provider === undefined) return <Spinner />;

  return (
    <div className="space-y-5">
      {!provider && (
        <div className="card border-marigold bg-marigold-soft">
          <h1 className="text-xl font-bold">Finish setting up</h1>
          <p className="mt-1 text-sm">Upload your documents so we can verify you. Customers only see verified providers.</p>
          <Link to="/apply" className="btn btn-primary mt-3">Start verification</Link>
        </div>
      )}
      {provider && provider.status !== 'verified' && (
        <div className="card flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-ink/60">Verification status</p>
            <StatusBadge status={provider.status} />
            {provider.status === 'rejected' && <p className="mt-2 text-sm">Reason: {provider.rejectionReason}</p>}
            {provider.status === 'pending' && <p className="mt-2 text-sm">An admin is reviewing your documents.</p>}
          </div>
          {provider.status === 'rejected' && <Link to="/apply" className="btn btn-primary">Apply again</Link>}
        </div>
      )}
      {provider?.status === 'verified' && (
        <p className="text-sm text-ink/70">
          You are verified for <strong>{provider.service?.name}</strong>. Keep this page open to get new-job alerts live.
        </p>
      )}
      <Bookings title="My jobs" />
    </div>
  );
}
