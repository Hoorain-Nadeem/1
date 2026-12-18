export function Spinner({ label = 'Loading' }) {
  return (
    <div className="flex items-center gap-2 py-10 text-sm text-ink/60" role="status">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand border-t-transparent" />
      {label}
    </div>
  );
}

export function ErrorBox({ children }) {
  if (!children) return null;
  return (
    <div role="alert" className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger">
      {children}
    </div>
  );
}

export function Empty({ title, children }) {
  return (
    <div className="rounded-lg border border-dashed border-line bg-white px-6 py-10 text-center">
      <p className="font-display text-lg font-medium">{title}</p>
      {children && <p className="mt-1 text-sm text-ink/60">{children}</p>}
    </div>
  );
}

export function Field({ label, error, children, htmlFor }) {
  return (
    <div>
      <label className="label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {error && <p className="error-text">{error}</p>}
    </div>
  );
}

export function VerifiedBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand-dark">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
        <path d="M5 12l5 5L20 7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Verified
    </span>
  );
}

const STATUS_STYLES = {
  Requested: 'bg-marigold-soft text-[#7a5400]',
  Accepted: 'bg-sky-100 text-sky-900',
  'On the way': 'bg-indigo-100 text-indigo-900',
  'In Progress': 'bg-orange-100 text-orange-900',
  Completed: 'bg-brand-soft text-brand-dark',
  Cancelled: 'bg-danger-soft text-danger',
  pending: 'bg-marigold-soft text-[#7a5400]',
  verified: 'bg-brand-soft text-brand-dark',
  rejected: 'bg-danger-soft text-danger',
  unpaid: 'bg-paper text-ink/70',
  paid: 'bg-brand-soft text-brand-dark',
  refunded: 'bg-sky-100 text-sky-900',
};

export function StatusBadge({ status }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[status] || 'bg-paper'}`}>
      {status}
    </span>
  );
}
