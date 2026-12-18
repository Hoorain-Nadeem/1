import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../api/client.js';
import { Empty, ErrorBox, Spinner, VerifiedBadge } from '../components/ui.jsx';
import { formatPKR } from '../utils.js';

export default function CustomerHome() {
  const [services, setServices] = useState([]);
  const [areas, setAreas] = useState([]);
  const [category, setCategory] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [area, setArea] = useState('');
  const [providers, setProviders] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/services'), api.get('/areas')])
      .then(([s, a]) => {
        setServices(s.data.services);
        setAreas(a.data.areas);
      })
      .catch((e) => setError(errorMessage(e)));
  }, []);

  const categories = useMemo(() => [...new Set(services.map((s) => s.category))], [services]);
  const visibleServices = services.filter((s) => !category || s.category === category);

  useEffect(() => {
    setProviders(null);
    const params = {};
    if (serviceId) params.service = serviceId;
    if (area) params.area = area;
    api
      .get('/providers', { params })
      .then((r) => setProviders(r.data.providers))
      .catch((e) => setError(errorMessage(e)));
  }, [serviceId, area]);

  const shown = (providers || []).filter((p) => !category || p.service?.category === category);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">What do you need done?</h1>
        <p className="text-sm text-ink/60">Pick a service and your area. You will only see verified providers.</p>
      </div>
      <ErrorBox>{error}</ErrorBox>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Service categories">
        {['', ...categories].map((c) => (
          <button
            key={c || 'all'}
            role="tab"
            aria-selected={category === c}
            onClick={() => {
              setCategory(c);
              setServiceId('');
            }}
            className={`rounded-full border px-4 py-1.5 text-sm font-medium ${category === c ? 'border-brand bg-brand text-white' : 'border-line bg-white hover:bg-brand-soft'}`}
          >
            {c || 'All'}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="svc">Service</label>
          <select id="svc" className="input" value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
            <option value="">Any service</option>
            {visibleServices.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name} ({formatPKR(s.minPrice)} to {formatPKR(s.maxPrice)})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="area">Your area</label>
          <select id="area" className="input" value={area} onChange={(e) => setArea(e.target.value)}>
            <option value="">Any area</option>
            {areas.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </div>
      </div>

      {providers === null ? (
        <Spinner label="Finding providers" />
      ) : shown.length === 0 ? (
        <Empty title="No providers match yet">Try a different service or area.</Empty>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {shown.map((p) => (
            <li key={p._id} className="card flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-display text-lg font-bold leading-tight">{p.name}</p>
                  <p className="text-sm text-ink/70">{p.service?.name}</p>
                </div>
                {p.verified && <VerifiedBadge />}
              </div>
              <p className="text-sm text-ink/70">
                {p.ratingCount > 0 ? `${p.ratingAvg.toFixed(1)} out of 5 from ${p.ratingCount} reviews` : 'No reviews yet'} · {p.yearsExperience} years experience
              </p>
              <p className="text-sm text-ink/60">Serves {p.areasServed.join(', ')}</p>
              <div className="mt-auto flex items-center justify-between">
                <p className="text-sm font-semibold">
                  {formatPKR(p.service?.minPrice)} to {formatPKR(p.service?.maxPrice)}
                </p>
                <Link to={`/providers/${p._id}/book`} className="btn btn-primary">
                  Book
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
