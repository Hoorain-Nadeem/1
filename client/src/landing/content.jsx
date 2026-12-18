import { useState } from 'react';
import { Link } from 'react-router-dom';
import { STEPS } from '../utils.js';

// Each demo is a tiny working model of the real feature, so visitors learn by trying it.
const chip = 'rounded-md border border-white/15 bg-white/10 px-3 py-2 text-sm font-medium hover:bg-white/20 disabled:opacity-40';
const primary = 'rounded-md bg-[#0a9a6f] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0b8a63] disabled:opacity-40';

function HeroDemo({ hovered }) {
  return (
    <div className="space-y-4">
      <p className="min-h-[2.5rem] rounded-md bg-white/10 px-3 py-2 text-sm text-white/80" aria-live="polite">
        {hovered ? <><strong className="text-[#f2b01e]">{hovered}</strong> is bookable in a few taps.</> : 'Hover or tap a floating service to see what you can book.'}
      </p>
      <div className="flex flex-wrap gap-2">
        <Link to="/register" className={primary}>Get started free</Link>
        <Link to="/login" className={chip}>Sign in</Link>
      </div>
    </div>
  );
}

function VerifyDemo() {
  const [docs, setDocs] = useState({ CNIC: false, Certificate: false, Photo: false });
  const [stage, setStage] = useState('upload');
  const toggle = (k) => stage === 'upload' && setDocs((d) => ({ ...d, [k]: !d[k] }));
  const reset = () => { setDocs({ CNIC: false, Certificate: false, Photo: false }); setStage('upload'); };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Provider documents">
        {Object.keys(docs).map((k) => (
          <button key={k} className={`${chip} ${docs[k] ? '!border-[#0a9a6f] !bg-[#0a9a6f]/30' : ''}`} aria-pressed={docs[k]} onClick={() => toggle(k)}>
            {docs[k] ? '✓ ' : '+ '}{k}
          </button>
        ))}
      </div>
      {stage === 'upload' && <button className={primary} disabled={!docs.CNIC} onClick={() => setStage('review')}>Submit for review{!docs.CNIC && ' (CNIC needed)'}</button>}
      {stage === 'review' && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-[#f2b01e]">Waiting for an admin…</span>
          <button className={primary} onClick={() => setStage('verified')}>Play admin: approve</button>
        </div>
      )}
      {stage === 'verified' && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#0a9a6f] px-3 py-1 text-sm font-semibold">✓ Verified</span>
          <span className="text-sm text-white/70">Now visible to customers.</span>
          <button className="text-sm underline" onClick={reset}>Try again</button>
        </div>
      )}
    </div>
  );
}

function TrackDemo() {
  const [i, setI] = useState(0);
  const [log, setLog] = useState([{ s: STEPS[0], at: new Date().toLocaleTimeString('en-PK', { hour: 'numeric', minute: '2-digit', second: '2-digit' }) }]);
  const next = () => {
    const n = i + 1;
    setI(n);
    setLog((l) => [...l, { s: STEPS[n], at: new Date().toLocaleTimeString('en-PK', { hour: 'numeric', minute: '2-digit', second: '2-digit' }) }]);
  };
  const reset = () => { setI(0); setLog([{ s: STEPS[0], at: new Date().toLocaleTimeString('en-PK', { hour: 'numeric', minute: '2-digit', second: '2-digit' }) }]); };
  return (
    <div className="space-y-3">
      <ol className="grid grid-cols-5 gap-1.5" aria-label="Booking progress">
        {STEPS.map((s, k) => (
          <li key={s}>
            <div className={`h-2 rounded-full ${k <= i ? 'bg-[#0a9a6f]' : 'bg-white/15'}`} />
            <p className={`mt-1 text-[10px] leading-tight sm:text-xs ${k <= i ? 'text-white' : 'text-white/40'}`}>{s}</p>
          </li>
        ))}
      </ol>
      <div className="flex items-center gap-3">
        <button className={primary} disabled={i >= STEPS.length - 1} onClick={next}>Provider: next step</button>
        {i > 0 && <button className="text-sm underline" onClick={reset}>Reset</button>}
      </div>
      <ul className="max-h-24 space-y-0.5 overflow-y-auto text-xs text-white/70">
        {[...log].reverse().map((e) => (
          <li key={e.s}>🔒 {e.s} · {e.at}</li>
        ))}
      </ul>
    </div>
  );
}

function PayDemo() {
  const PRICE = 2500;
  const [balance, setBalance] = useState(5000);
  const [paid, setPaid] = useState(false);
  const [log, setLog] = useState([]);
  const [key] = useState(() => `pay-${Math.random().toString(36).slice(2, 10)}`);
  const say = (m) => setLog((l) => [m, ...l].slice(0, 3));
  const send = (label) => {
    if (!paid) {
      setPaid(true);
      setBalance((b) => b - PRICE);
      say(`${label}: charged PKR ${PRICE.toLocaleString()} (key ${key})`);
    } else {
      say(`${label}: same key seen, saved result returned. No second charge.`);
    }
  };
  const reset = () => { setBalance(5000); setPaid(false); setLog([]); };
  return (
    <div className="space-y-3">
      <p className="text-sm">Wallet balance <strong className="font-display text-xl text-[#f2b01e]">PKR {balance.toLocaleString()}</strong></p>
      <div className="flex flex-wrap gap-2">
        <button className={primary} onClick={() => send('Pay')}>Pay PKR {PRICE.toLocaleString()}</button>
        <button className={chip} onClick={() => send('Retry after a network drop')}>Retry (same request)</button>
        {paid && <button className="text-sm underline" onClick={reset}>Reset</button>}
      </div>
      <ul className="min-h-[3.5rem] space-y-0.5 text-xs text-white/70" aria-live="polite">
        {log.length === 0 ? <li>Press Pay, then press Retry.</li> : log.map((m, i) => <li key={`${m}-${i}`}>{m}</li>)}
      </ul>
    </div>
  );
}

function AlertDemo() {
  const [items, setItems] = useState([]);
  const [n, setN] = useState(41);
  const unread = items.filter((x) => !x.read).length;
  const add = () => {
    setN((v) => v + 1);
    setItems((l) => [{ id: n, text: `New job request SH-2026-00${n}`, read: false }, ...l].slice(0, 4));
  };
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <button className={primary} onClick={add}>Simulate: a customer books you</button>
        <span className="relative inline-flex" aria-label={`${unread} unread`}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0" strokeLinecap="round" strokeLinejoin="round" /></svg>
          {unread > 0 && <span className="absolute -right-2 -top-2 min-w-[18px] rounded-full bg-[#f2b01e] px-1 text-center text-[11px] font-bold leading-[18px] text-black">{unread}</span>}
        </span>
      </div>
      <ul className="space-y-1">
        {items.length === 0 && <li className="text-xs text-white/60">Nothing yet. Press the button.</li>}
        {items.map((x) => (
          <li key={x.id}>
            <button onClick={() => setItems((l) => l.map((y) => (y.id === x.id ? { ...y, read: true } : y)))} className={`w-full rounded-md border px-3 py-1.5 text-left text-sm ${x.read ? 'border-white/10 text-white/50' : 'border-[#0a9a6f] bg-[#0a9a6f]/20 font-semibold'}`}>
              {x.text}{!x.read && ' · tap to mark read'}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

const ADMIN_DATA = {
  All: [34, 28, 21, 17, 12],
  Requested: [6, 4, 5, 3, 2],
  'In Progress': [5, 4, 2, 3, 1],
  Completed: [19, 16, 12, 9, 8],
  Cancelled: [4, 4, 2, 2, 1],
};
const CATS = ['Plumbing', 'Electrical', 'Tutoring', 'Health', 'Bills'];

function AdminDemo() {
  const [f, setF] = useState('All');
  const data = ADMIN_DATA[f];
  const max = Math.max(...data);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
        {Object.keys(ADMIN_DATA).map((k) => (
          <button key={k} aria-pressed={f === k} onClick={() => setF(k)} className={`${chip} !px-2.5 !py-1 text-xs ${f === k ? '!border-[#f2b01e] !bg-[#f2b01e]/25' : ''}`}>{k}</button>
        ))}
      </div>
      <ul className="space-y-1.5">
        {data.map((v, i) => (
          <li key={CATS[i]} className="flex items-center gap-2 text-xs">
            <span className="w-16 shrink-0 text-white/70">{CATS[i]}</span>
            <span className="h-2.5 flex-1 rounded-full bg-white/10"><span className="block h-2.5 rounded-full bg-[#0a9a6f] transition-[width] duration-500" style={{ width: `${(v / max) * 100}%` }} /></span>
            <span className="w-6 text-right font-semibold">{v}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function CtaDemo() {
  return (
    <div className="flex flex-wrap gap-2">
      <Link to="/register" className={`${primary} !px-5 !py-3 text-base`}>Create your account</Link>
      <Link to="/login" className={`${chip} !px-5 !py-3 text-base`}>I already have one</Link>
    </div>
  );
}

export const FEATURES = [
  { key: 'hero', kicker: 'Sahulat', title: 'Every everyday service, in one app.', text: 'Book a plumber, see a doctor, find a tutor, pay a bill. Real people, tracked live, paid safely.', Demo: HeroDemo },
  { key: 'verify', kicker: '1 · Trust', title: 'Only verified providers.', text: 'Providers upload their documents and an admin checks every one. You only ever see providers with the Verified badge.', Demo: VerifyDemo },
  { key: 'track', kicker: '2 · Live tracking', title: 'Watch your booking move.', text: 'Requested, accepted, on the way, in progress, completed. Every step is saved with who and when, and can never be edited.', Demo: TrackDemo },
  { key: 'pay', kicker: '3 · Safe payment', title: 'Pay once. Never twice.', text: 'A bad connection or a double tap sends the same request twice. Sahulat recognises it and charges your wallet only once.', Demo: PayDemo },
  { key: 'alerts', kicker: '4 · Instant alerts', title: 'Everyone knows, instantly.', text: 'Providers get new-job alerts the moment you book. Updates reach you live and stay saved, with an unread count.', Demo: AlertDemo },
  { key: 'admin', kicker: '5 · Control', title: 'Run the whole marketplace.', text: 'Admins see bookings by status, category and area, track revenue, search, filter and export, all in one dashboard.', Demo: AdminDemo },
  { key: 'cta', kicker: 'Ready?', title: 'Your first booking is a minute away.', text: 'Create a free account as a customer or a provider and step through.', Demo: CtaDemo },
];
