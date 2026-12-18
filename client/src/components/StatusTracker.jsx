import { STEPS, formatDateTime } from '../utils.js';

// The signature element: a segmented progress bar, one segment per stage.
// Reached stages are filled; the current stage shimmers while the job is still live.
export default function StatusTracker({ status, history = [] }) {
  const reachedAt = {};
  for (const e of history) reachedAt[e.to || e.status] = e.at;
  const cancelled = status === 'Cancelled';
  const currentIndex = STEPS.indexOf(status);

  return (
    <div aria-label={`Booking progress: ${status}`}>
      <ol className="grid grid-cols-5 gap-2">
        {STEPS.map((step, i) => {
          const reached = Boolean(reachedAt[step]);
          const isCurrent = !cancelled && i === currentIndex && status !== 'Completed';
          return (
            <li key={step}>
              <div
                className={`h-2 rounded-full ${isCurrent ? 'tracker-live' : reached ? (cancelled ? 'bg-ink/25' : 'bg-brand') : 'bg-line'}`}
              />
              <p className={`mt-2 text-xs font-semibold leading-tight sm:text-sm ${reached ? '' : 'text-ink/40'}`}>{step}</p>
              <p className="hidden text-xs text-ink/55 sm:block">{reachedAt[step] ? formatDateTime(reachedAt[step]) : ' '}</p>
            </li>
          );
        })}
      </ol>
      {cancelled && (
        <p className="mt-3 rounded-md bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
          This booking was cancelled{reachedAt.Cancelled ? ` on ${formatDateTime(reachedAt.Cancelled)}` : ''}.
        </p>
      )}
    </div>
  );
}
