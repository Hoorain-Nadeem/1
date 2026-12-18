import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { errorMessage } from '../api/client.js';
import toast from 'react-hot-toast';
import { Empty, ErrorBox, Spinner, StatusBadge } from '../components/ui.jsx';
import { STEPS, formatDate, formatPKR } from '../utils.js';

const STATUS_OPTIONS = [...STEPS, 'Cancelled'];

export default function AdminBookings() {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState('');
  const [q, setQ] = useState(params.get('q') || '');

  const filters = {
    q: params.get('q') || '',
    status: params.get('status') || '',
    category: params.get('category') || '',
    area: params.get('area') || '',
    from: params.get('from') || '',
    to: params.get('to') || '',
    page: params.get('page') || '1',
  };

  const set = (patch) => {
    const { page, ...rest } = { ...filters, page: '1', ...patch };
    const clean = Object.fromEntries(Object.entries(rest).filter(([, v]) => v));
    if (page !== '1') clean.page = page;
    setParams(clean);
  };

  useEffect(() => {
    api.get('/services').then((r) => setCategories([...new Set(r.data.services.map((s) => s.category))])).catch(() => {});
  }, []);

  const load = useCallback(() => {
    setData(null);
    api.get('/admin/bookings', { params: { ...filters, limit: 15 } }).then((r) => setData(r.data)).catch((e) => setError(errorMessage(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  useEffect(load, [load]);

  const exportCsv = async () => {
    try {
      const res = await api.get('/admin/export/bookings.csv', { params: filters, responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'sahulat-bookings.csv';
      a.click();
      URL.revokeObjectURL(url);
      toast.success('CSV downloaded');
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Bookings</h1>
        <button className="btn btn-outline" onClick={exportCsv}>Export CSV</button>
      </div>

      <form
        className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault();
          set({ q });
        }}
      >
        <div className="sm:col-span-2 lg:col-span-3">
          <label className="label" htmlFor="q">Search tracking number, customer, provider or service</label>
          <div className="flex gap-2">
            <input id="q" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="SH-2026-0001" />
            <button className="btn btn-primary">Search</button>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="fs">Status</label>
          <select id="fs" className="input" value={filters.status} onChange={(e) => set({ status: e.target.value })}>
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="fc">Category</label>
          <select id="fc" className="input" value={filters.category} onChange={(e) => set({ category: e.target.value })}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="fa">Area</label>
          <input id="fa" key={filters.area} className="input" defaultValue={filters.area} onBlur={(e) => e.target.value !== filters.area && set({ area: e.target.value.trim() })} placeholder="Exact area name" />
        </div>
        <div>
          <label className="label" htmlFor="ff">From</label>
          <input id="ff" type="date" className="input" value={filters.from} onChange={(e) => set({ from: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="ft">To</label>
          <input id="ft" type="date" className="input" value={filters.to} onChange={(e) => set({ to: e.target.value })} />
        </div>
        <div className="flex items-end">
          <button type="button" className="btn btn-outline w-full" onClick={() => { setQ(''); setParams({}); }}>Clear filters</button>
        </div>
      </form>

      <ErrorBox>{error}</ErrorBox>
      {!data ? (
        <Spinner />
      ) : data.bookings.length === 0 ? (
        <Empty title="No bookings match these filters" />
      ) : (
        <>
          <div className="card overflow-x-auto p-0">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-line bg-paper text-ink/70">
                <tr>
                  {['Tracking', 'Service', 'Customer', 'Provider', 'Area', 'Date', 'Price', 'Status'].map((h) => (
                    <th key={h} className="px-3 py-2 font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.bookings.map((b) => (
                  <tr key={b._id} className="border-b border-line last:border-0 hover:bg-paper">
                    <td className="px-3 py-2"><Link className="font-semibold text-brand underline" to={`/bookings/${b._id}`}>{b.trackingNumber}</Link></td>
                    <td className="px-3 py-2">{b.serviceName}</td>
                    <td className="px-3 py-2">{b.customerName}</td>
                    <td className="px-3 py-2">{b.providerName}</td>
                    <td className="px-3 py-2">{b.area}</td>
                    <td className="px-3 py-2">{formatDate(b.createdAt)}</td>
                    <td className="px-3 py-2">{formatPKR(b.price)}</td>
                    <td className="px-3 py-2"><StatusBadge status={b.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-ink/60">{data.total} bookings · page {data.page} of {data.pages}</span>
            <div className="flex gap-2">
              <button className="btn btn-outline" disabled={data.page <= 1} onClick={() => set({ page: String(data.page - 1) })}>Previous</button>
              <button className="btn btn-outline" disabled={data.page >= data.pages} onClick={() => set({ page: String(data.page + 1) })}>Next</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
