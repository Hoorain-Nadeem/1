// The whole cinematic is driven by ONE number: journey.t, from 0 to LAST.
// GSAP ScrollTrigger scrubs it from the page scroll. Everything else (camera, objects, panels)
// is a pure function of t, so scrolling forward and backward always replays the same film.
//
//   t = 0 hero, 1 verification, 2 live tracking, 3 payment, 4 alerts, 5 admin, 6 call to action
//
// Between two whole numbers (u = t - i, from 0 to 1) each stage plays like this:
//   u 0.00 - 0.40  HOLD      the panel is readable and interactive, the 3D object animates
//   u 0.38 - 0.64  ZOOM IN   the camera dives into the object, which shrinks and twists away
//   u 0.58 - 1.00  FLY       the camera travels to the next object, which grows into place
export const STAGES = 7;
export const LAST = STAGES - 1;
export const VH_PER_STAGE = 170; // how much scrolling one stage takes (tune for pacing)

export const journey = { t: 0 };

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

// Where each stage's object lives in the world: a gently curving road along -Z.
export const STOPS = Array.from({ length: STAGES }, (_, i) => [Math.cos(i * 0.9) * 1.2, Math.sin(i * 1.3) * 1.0, -i * 30]);

// On wide screens the object sits beside the text (alternating sides).
// On tall/narrow screens it sits above the text card instead.
export const NARROW_ASPECT = 0.95;
export const sideOf = (i, narrow) => (narrow ? 0 : (i % 2 === 0 ? -1 : 1) * 2.9);
export const sideYOf = (_i, narrow) => (narrow ? -1.7 : 0);

// 0 -> 1 growth of an object arriving, 1 -> 0 shrink of an object being dived into.
export function stageParts(i, t) {
  const inn = i === 0 ? 1 : smooth(0.7, 1.0, t - (i - 1));
  const out = i === LAST ? 1 : 1 - smooth(0.5, 0.64, t - i);
  return { inn, out };
}

export function cameraPose(t, aspect) {
  const narrow = aspect < NARROW_ASPECT;
  const D = narrow ? 11.5 : 9.5; // resting distance from the object
  const tc = clamp(t, 0, LAST);
  const i = Math.min(LAST - 1, Math.floor(tc));
  const u = tc - i;

  const A = STOPS[i];
  const B = STOPS[i + 1];
  const k = smooth(0.58, 1, u);
  const fx = lerp(A[0], B[0], k);
  const fy = lerp(A[1], B[1], k);
  const fz = lerp(A[2], B[2], k);

  const approach = smooth(0.38, 0.64, u);
  const depart = smooth(0.76, 1, u);
  let dist = D - (D - 1.4) * approach + (D - 1.4) * depart;
  if (i === LAST - 1) dist *= 1 - 0.18 * smooth(0.9, 1, u); // end a little closer to the portal

  // While diving in, the side offset fades to zero so the camera heads for the object's centre.
  const f = clamp(1 - approach + depart);
  const dx = lerp(sideOf(i, narrow), sideOf(i + 1, narrow), k) * f;
  const dy = lerp(sideYOf(i, narrow), sideYOf(i + 1, narrow), k) * f;

  return {
    x: fx + dx,
    y: fy + dy,
    z: fz + dist,
    lx: fx + dx,
    ly: fy + dy,
    lz: fz,
    fov: 50 + 16 * Math.sin(Math.PI * smooth(0.38, 1, u)), // wider lens = feeling of speed
    roll: Math.sin(Math.PI * u) * 0.05 * (i % 2 ? 1 : -1), // slight banking
  };
}
