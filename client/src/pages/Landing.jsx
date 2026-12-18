import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { FEATURES } from '../landing/content.jsx';
import { LAST, STAGES, VH_PER_STAGE, clamp, journey, smooth } from '../landing/journey.js';

// three.js is only downloaded when the landing page opens.
const Scene = lazy(() => import('../landing/Scene.jsx'));

gsap.registerPlugin(ScrollTrigger);

function canUse3D() {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

function TopBar() {
  return (
    <header className="fixed inset-x-0 top-0 z-30 flex items-center justify-between px-4 py-3 text-white sm:px-8">
      <Link to="/" className="font-display text-xl font-bold tracking-tight sm:text-2xl">Sahulat</Link>
      <nav className="flex items-center gap-2" aria-label="Account">
        <Link to="/login" className="rounded-md border border-white/25 px-3 py-2 text-sm font-semibold hover:bg-white/10">Sign in</Link>
        <Link to="/register" className="rounded-md bg-[#0a9a6f] px-3 py-2 text-sm font-semibold hover:bg-[#0b8a63]">Get started</Link>
      </nav>
    </header>
  );
}

function Card({ f, hovered, innerRef, className = '' }) {
  const { Demo } = f;
  return (
    <div ref={innerRef} className={`pointer-events-auto w-full max-w-md rounded-2xl border border-white/10 bg-[#071d1a]/90 p-5 text-white shadow-2xl sm:p-6 lg:max-w-lg ${className}`}>
      <p className="text-xs font-semibold uppercase tracking-widest text-[#f2b01e]">{f.kicker}</p>
      <h2 id={`h-${f.key}`} className="mt-1 font-display text-2xl font-bold leading-tight sm:text-3xl lg:text-4xl">{f.title}</h2>
      <p className="mb-4 mt-2 text-sm text-white/75 sm:text-base">{f.text}</p>
      <Demo hovered={hovered} />
    </div>
  );
}

// Fallback for reduced-motion users and devices without WebGL: the same content as plain sections.
function StaticLanding() {
  return (
    <div className="min-h-screen bg-[#06171a] text-white">
      <TopBar />
      <main className="mx-auto flex max-w-2xl flex-col gap-8 px-4 pb-16 pt-24">
        {FEATURES.map((f) => (
          <section key={f.key} aria-labelledby={`h-${f.key}`}>
            <Card f={f} hovered={null} />
          </section>
        ))}
      </main>
    </div>
  );
}

function Cinematic() {
  const root = useRef(null);
  const cards = useRef([]);
  const dots = useRef([]);
  const cue = useRef(null);
  const [hovered, setHovered] = useState(null);
  const light = typeof window !== 'undefined' && (window.innerWidth < 768 || (navigator.hardwareConcurrency || 8) <= 4);

  useLayoutEffect(() => {
    // Drives the text panels from the same number that drives the camera.
    const update = () => {
      const t = journey.t;
      cards.current.forEach((el, i) => {
        if (!el) return;
        const side = i % 2 === 0 ? -1 : 1; // which side of the screen the card sits on (desktop)
        const a = i === 0 ? 1 : smooth(i - 0.25, i, t); // arrives while the camera finishes flying in
        const o = i === LAST ? 0 : smooth(i + 0.4, i + 0.6, t); // leaves as the camera dives into the object
        const v = a * (1 - o);
        const x = (1 - a) * side * 70 + o * side * 90;
        const y = (1 - a) * 50;
        const s = 0.86 + 0.14 * a + o * 0.2; // grows past the viewer, like the camera passing through it
        el.style.opacity = String(v);
        el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${s})`;
        el.style.visibility = v < 0.01 ? 'hidden' : 'visible';
        el.style.pointerEvents = v > 0.5 ? 'auto' : 'none';
      });
      const active = Math.round(clamp(t, 0, LAST));
      dots.current.forEach((d, i) => d && (d.dataset.active = String(i === active)));
      if (cue.current) cue.current.style.opacity = String(1 - smooth(0, 0.12, t));
    };

    window.scrollTo(0, 0);
    const ctx = gsap.context(() => {
      journey.t = 0;
      gsap.to(journey, {
        t: LAST,
        ease: 'none',
        scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom bottom', scrub: 0.9 },
        onUpdate: update,
      });
      update();
    }, root);

    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener('load', refresh);
    return () => {
      window.removeEventListener('load', refresh);
      ctx.revert();
      journey.t = 0;
    };
  }, []);

  const goTo = (i) => window.scrollTo({ top: ((i * VH_PER_STAGE) / 100) * window.innerHeight, behavior: 'smooth' });

  return (
    <div ref={root} style={{ height: `${LAST * VH_PER_STAGE + 100}vh` }} className="relative bg-[#06171a]">
      <div className="fixed inset-0 z-0">
        <Suspense fallback={<div className="grid h-full place-items-center text-sm text-white/60">Loading the experience…</div>}>
          <Scene onHover={setHovered} light={light} />
        </Suspense>
      </div>

      <TopBar />

      {/* Text panels sit on top of the 3D scene; each one is moved by the scroll, not faded in by time. */}
      <div className="pointer-events-none fixed inset-0 z-10">
        {FEATURES.map((f, i) => (
          <div key={f.key} className={`absolute inset-0 flex items-end justify-center px-4 pb-6 pt-20 sm:pb-10 lg:items-center lg:px-14 lg:pb-0 ${i % 2 === 0 ? 'lg:justify-start' : 'lg:justify-end'}`}>
            <Card f={f} hovered={hovered} innerRef={(el) => (cards.current[i] = el)} className="max-h-[56vh] overflow-y-auto will-change-transform lg:max-h-[80vh]" />
          </div>
        ))}
      </div>

      <div ref={cue} className="pointer-events-none fixed inset-x-0 bottom-3 z-20 hidden text-center text-xs font-medium text-white/70 lg:block" aria-hidden="true">
        Scroll to fly in
        <span className="mx-auto mt-1 block h-6 w-3.5 rounded-full border border-white/50"><span className="mx-auto mt-1 block h-1.5 w-1 animate-bounce rounded-full bg-white/80" /></span>
      </div>

      <nav className="fixed right-2 top-1/2 z-20 hidden -translate-y-1/2 flex-col gap-3 sm:flex" aria-label="Story progress">
        {FEATURES.map((f, i) => (
          <button
            key={f.key}
            ref={(el) => (dots.current[i] = el)}
            onClick={() => goTo(i)}
            aria-label={`Go to: ${f.title}`}
            className="h-3 w-3 rounded-full border border-white/60 bg-transparent transition-transform data-[active=true]:scale-125 data-[active=true]:border-[#f2b01e] data-[active=true]:bg-[#f2b01e]"
          />
        ))}
      </nav>
      <p className="sr-only">{STAGES} chapters. Scroll to move through them.</p>
    </div>
  );
}

export default function Landing() {
  const [mode] = useState(() => (canUse3D() ? '3d' : 'static'));
  return mode === '3d' ? <Cinematic /> : <StaticLanding />;
}
