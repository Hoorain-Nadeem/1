import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { clamp, journey, smooth } from './journey.js';

const GREEN = '#0a9a6f';
const DEEP = '#0a7d5a';
const GOLD = '#f2b01e';
const PAPER = '#e8f4ef';

const Mat = (props) => <meshStandardMaterial roughness={0.55} metalness={0.1} {...props} />;
const far = (index) => Math.abs(journey.t - index) > 1.25; // skip work for stages nowhere near the camera

/* ---------- Stage 0: the Sahulat house with the services orbiting it ---------- */

export function House({ scale = 1 }) {
  return (
    <group scale={scale}>
      <mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[3.6, 48]} />
        <Mat color="#0e3b35" />
      </mesh>
      <mesh position={[0, 1.1, 0]}>
        <boxGeometry args={[3.2, 2, 2.6]} />
        <Mat color={PAPER} />
      </mesh>
      <mesh position={[0, 2.85, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[2.9, 1.5, 4]} />
        <Mat color={GOLD} />
      </mesh>
      <mesh position={[1.0, 3.2, -0.4]}>
        <boxGeometry args={[0.35, 0.9, 0.35]} />
        <Mat color="#c9873a" />
      </mesh>
      <mesh position={[0, 0.8, 1.31]}>
        <boxGeometry args={[0.8, 1.4, 0.06]} />
        <Mat color={DEEP} emissive={DEEP} emissiveIntensity={0.7} />
      </mesh>
      {[-1.05, 1.05].map((x) => (
        <mesh key={x} position={[x, 1.3, 1.31]}>
          <boxGeometry args={[0.7, 0.7, 0.06]} />
          <Mat color="#ffd978" emissive={GOLD} emissiveIntensity={1.3} />
        </mesh>
      ))}
    </group>
  );
}

// Simple symbols drawn from primitives so no model files are needed.
const Cross = () => (
  <group>
    <mesh><boxGeometry args={[0.5, 0.14, 0.1]} /><Mat color="#fff" /></mesh>
    <mesh><boxGeometry args={[0.14, 0.5, 0.1]} /><Mat color="#fff" /></mesh>
  </group>
);
const Wrench = () => (
  <group rotation={[0, 0, 0.7]}>
    <mesh position={[0, 0.2, 0]}><torusGeometry args={[0.16, 0.06, 8, 20]} /><Mat color="#fff" /></mesh>
    <mesh position={[0, -0.12, 0]}><boxGeometry args={[0.1, 0.5, 0.08]} /><Mat color="#fff" /></mesh>
  </group>
);
const Bill = () => (
  <group>
    <mesh><boxGeometry args={[0.42, 0.55, 0.05]} /><Mat color="#fff" /></mesh>
    {[-0.12, 0, 0.12].map((y) => (
      <mesh key={y} position={[0, y, 0.04]}><boxGeometry args={[0.28, 0.04, 0.03]} /><Mat color={DEEP} /></mesh>
    ))}
  </group>
);
const Book = () => (
  <group>
    <mesh><boxGeometry args={[0.5, 0.4, 0.14]} /><Mat color="#fff" /></mesh>
    <mesh position={[-0.22, 0, 0.02]}><boxGeometry args={[0.06, 0.42, 0.16]} /><Mat color={GOLD} /></mesh>
  </group>
);
const Bubbles = () => (
  <group>
    {[[-0.12, -0.1, 0.16], [0.14, 0.02, 0.12], [-0.02, 0.17, 0.09]].map(([x, y, r]) => (
      <mesh key={x} position={[x, y, 0]}><sphereGeometry args={[r, 16, 16]} /><Mat color="#fff" /></mesh>
    ))}
  </group>
);
const Bolt = () => (
  <mesh scale={[0.55, 1, 0.4]}><octahedronGeometry args={[0.3]} /><Mat color={GOLD} emissive={GOLD} emissiveIntensity={0.8} /></mesh>
);

const TOKENS = [
  { name: 'Home repair', color: GREEN, Shape: Wrench },
  { name: 'Health appointments', color: '#d8574a', Shape: Cross },
  { name: 'Bills and top-ups', color: '#3b86c4', Shape: Bill },
  { name: 'Tutoring', color: '#8a63c9', Shape: Book },
  { name: 'Cleaning', color: '#1fa6a6', Shape: Bubbles },
  { name: 'Electrician', color: '#2b4a46', Shape: Bolt },
];

function Token({ name, color, Shape, angle, onHover }) {
  const g = useRef();
  const hot = useRef(false);
  useFrame((s, dt) => {
    if (!g.current) return;
    const el = s.clock.elapsedTime;
    g.current.position.set(Math.cos(angle) * 4.4, 1.6 + Math.sin(el * 1.2 + angle * 2) * 0.3, Math.sin(angle) * 4.4);
    const target = hot.current ? 1.4 : 1;
    g.current.scale.setScalar(THREE.MathUtils.damp(g.current.scale.x, target, 7, dt));
    g.current.rotation.y += dt * (hot.current ? 3.5 : 0.9);
  });
  const over = (e) => {
    e.stopPropagation();
    hot.current = true;
    onHover?.(name);
    document.body.style.cursor = 'pointer';
  };
  const out = () => {
    hot.current = false;
    onHover?.(null);
    document.body.style.cursor = '';
  };
  return (
    <group ref={g} onPointerOver={over} onPointerOut={out} onClick={over}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.72, 0.72, 0.16, 36]} />
        <Mat color={color} />
      </mesh>
      <group position={[0, 0, 0.12]}><Shape /></group>
      <group position={[0, 0, -0.12]} rotation={[0, Math.PI, 0]}><Shape /></group>
    </group>
  );
}

export function Hub({ index, onHover }) {
  const orbit = useRef();
  useFrame((_, dt) => {
    if (far(index) || !orbit.current) return;
    orbit.current.rotation.y += dt * 0.28;
  });
  return (
    <group position={[0, -1.4, 0]}>
      <House />
      <group ref={orbit}>
        {TOKENS.map((tk, i) => (
          <Token key={tk.name} {...tk} angle={(i / TOKENS.length) * Math.PI * 2} onHover={onHover} />
        ))}
      </group>
    </group>
  );
}

/* ---------- Stage 1: documents fly into a verified badge ---------- */

export function Verified({ index }) {
  const docs = useRef([]);
  const badge = useRef();
  const tick = useRef();
  const stripe = [GOLD, GREEN, '#4aa8d8'];

  useFrame((s) => {
    if (far(index) || !badge.current) return;
    const u = journey.t - index;
    const el = s.clock.elapsedTime;
    const a = smooth(-0.15, 0.32, u); // documents converge while the visitor reads
    docs.current.forEach((d, i) => {
      if (!d) return;
      const ang = (i / 3) * Math.PI * 2 + el * 0.5 * (1 - a) + 0.6;
      const r = 3.7 * (1 - a);
      d.position.set(Math.cos(ang) * r, Math.sin(ang) * r * 0.65, 0.45 + (1 - a) * 0.6);
      d.rotation.set(0, 0, (1 - a) * Math.sin(ang) * 0.4);
      d.scale.setScalar(1 - a * 0.85);
    });
    badge.current.scale.setScalar(0.82 + 0.18 * a);
    badge.current.rotation.y = Math.sin(el * 0.7) * 0.3;
    tick.current.scale.setScalar(smooth(0.18, 0.38, u)); // the check mark appears once documents are in
  });

  return (
    <group>
      <group ref={badge}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[1.7, 1.7, 0.35, 6]} />
          <Mat color={GREEN} emissive={DEEP} emissiveIntensity={0.55} />
        </mesh>
        <mesh>
          <torusGeometry args={[2.1, 0.07, 12, 64]} />
          <Mat color={GOLD} emissive={GOLD} emissiveIntensity={0.9} />
        </mesh>
        <group ref={tick} position={[0, 0, 0.25]}>
          <mesh position={[-0.35, -0.15, 0]} rotation={[0, 0, -0.78]}><boxGeometry args={[0.38, 0.14, 0.12]} /><Mat color="#fff" emissive="#fff" emissiveIntensity={0.6} /></mesh>
          <mesh position={[0.12, 0.05, 0]} rotation={[0, 0, 0.78]}><boxGeometry args={[0.95, 0.14, 0.12]} /><Mat color="#fff" emissive="#fff" emissiveIntensity={0.6} /></mesh>
        </group>
      </group>
      {stripe.map((c, i) => (
        <group key={c} ref={(el) => (docs.current[i] = el)}>
          <mesh><boxGeometry args={[1.3, 1.7, 0.05]} /><Mat color="#fff" /></mesh>
          <mesh position={[0, 0.6, 0.04]}><boxGeometry args={[1.1, 0.3, 0.03]} /><Mat color={c} /></mesh>
          {[0.1, -0.15, -0.4].map((y) => (
            <mesh key={y} position={[0, y, 0.04]}><boxGeometry args={[0.9, 0.08, 0.03]} /><Mat color="#c9d6d3" /></mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/* ---------- Stage 2: a route with five status nodes and a moving marker ---------- */

const ROUTE = [[-5.2, -1.3, 0], [-2.6, 0.9, 0.8], [0, -0.7, -0.4], [2.7, 1.1, 0.6], [5.2, -0.4, 0]];

export function Tracking({ index }) {
  const curve = useMemo(() => new THREE.CatmullRomCurve3(ROUTE.map((p) => new THREE.Vector3(...p))), []);
  const nodes = useRef([]);
  const marker = useRef();
  const tmp = useMemo(() => new THREE.Vector3(), []);

  useFrame((s, dt) => {
    if (far(index) || !marker.current) return;
    const u = journey.t - index;
    const p = clamp((u + 0.12) / 0.5); // marker travels while the visitor reads
    curve.getPointAt(p, tmp);
    marker.current.position.set(tmp.x, tmp.y + 0.55, tmp.z + 0.2);
    const tan = curve.getTangentAt(Math.min(p, 0.999));
    marker.current.rotation.z = Math.atan2(tan.y, tan.x) - Math.PI / 2;
    marker.current.position.y += Math.sin(s.clock.elapsedTime * 3) * 0.05;
    nodes.current.forEach((n, i) => {
      if (!n) return;
      const lit = p >= i / 4 - 0.01;
      n.material.color.set(lit ? GOLD : '#2d5b54');
      n.material.emissive.set(lit ? GOLD : '#000000');
      n.material.emissiveIntensity = THREE.MathUtils.damp(n.material.emissiveIntensity, lit ? 1.2 : 0, 6, dt);
      n.scale.setScalar(THREE.MathUtils.damp(n.scale.x, lit ? 1.25 : 1, 6, dt));
    });
  });

  return (
    <group>
      <mesh>
        <tubeGeometry args={[curve, 90, 0.07, 8, false]} />
        <Mat color="#1d5a50" emissive="#0a7d5a" emissiveIntensity={0.5} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => {
        const pt = curve.getPointAt(i / 4);
        return (
          <mesh key={i} position={pt} ref={(el) => (nodes.current[i] = el)}>
            <sphereGeometry args={[0.32, 24, 24]} />
            <Mat color="#2d5b54" emissive="#000000" />
          </mesh>
        );
      })}
      <group ref={marker}>
        <mesh><coneGeometry args={[0.28, 0.7, 16]} /><Mat color="#fff" emissive="#fff" emissiveIntensity={0.7} /></mesh>
      </group>
    </group>
  );
}

/* ---------- Stage 3: two payment requests, one charge ---------- */

export function Wallet3D({ index }) {
  const A = useRef();
  const B = useRef();
  const gate = useRef();
  const coin = useRef();

  useFrame(() => {
    if (far(index) || !A.current) return;
    const u = journey.t - index;
    // Request A passes the gate and is absorbed by the wallet.
    const a = smooth(-0.1, 0.3, u);
    A.current.position.set(THREE.MathUtils.lerp(-6, 0, a), 0.2, 0.3);
    A.current.scale.setScalar(1 - smooth(0.28, 0.36, u));
    // Request B is the retry: it reaches the gate, is recognised, and bounces back.
    const b1 = smooth(0, 0.3, u);
    const b2 = smooth(0.3, 0.55, u);
    B.current.position.set(THREE.MathUtils.lerp(-6, -3.1, b1) - b2 * 3.4, -0.6 + Math.sin(b2 * Math.PI) * 0.7, 0.3);
    gate.current.material.emissiveIntensity = 0.4 + 2.2 * Math.exp(-Math.pow((u - 0.3) * 14, 2));
    // Exactly one coin leaves the stack.
    const c = smooth(0.3, 0.6, u);
    coin.current.position.set(THREE.MathUtils.lerp(3.4, 0.2, c), 0.22 + Math.sin(c * Math.PI) * 1.3 - c * 0.2, 0.2);
    coin.current.rotation.set(c * Math.PI * 4, 0, 0);
    coin.current.scale.setScalar(1 - smooth(0.58, 0.66, u));
  });

  return (
    <group>
      <mesh><boxGeometry args={[3.4, 2.1, 0.14]} /><Mat color={DEEP} /></mesh>
      <mesh position={[0, 0.5, 0.09]}><boxGeometry args={[3.4, 0.4, 0.04]} /><Mat color="#06382c" /></mesh>
      <mesh position={[-1.0, -0.3, 0.09]}><boxGeometry args={[0.55, 0.42, 0.04]} /><Mat color={GOLD} /></mesh>
      {[0, 1, 2, 3].map((j) => (
        <mesh key={j} position={[3.4, -0.9 + j * 0.28, 0]}><cylinderGeometry args={[0.6, 0.6, 0.2, 28]} /><Mat color={GOLD} metalness={0.5} /></mesh>
      ))}
      <mesh ref={coin} position={[3.4, 0.22, 0.2]}><cylinderGeometry args={[0.6, 0.6, 0.2, 28]} /><Mat color={GOLD} metalness={0.5} emissive={GOLD} emissiveIntensity={0.4} /></mesh>
      <mesh ref={gate} position={[-2.6, 0, 0.3]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[1.0, 0.09, 12, 48]} />
        <Mat color={GREEN} emissive={GREEN} emissiveIntensity={0.4} />
      </mesh>
      <mesh ref={A}><sphereGeometry args={[0.28, 20, 20]} /><Mat color="#6df0b8" emissive="#6df0b8" emissiveIntensity={1} /></mesh>
      <mesh ref={B}><sphereGeometry args={[0.28, 20, 20]} /><Mat color="#ff6b5a" emissive="#ff6b5a" emissiveIntensity={0.9} /></mesh>
    </group>
  );
}

/* ---------- Stage 4: a bell sending waves to three phones ---------- */

const PHONES = [[-3.9, -0.6], [3.9, -0.6], [0, 3.0]];

export function Alerts({ index }) {
  const rings = useRef([]);
  const screens = useRef([]);
  const bell = useRef();

  useFrame((s) => {
    if (far(index) || !bell.current) return;
    const el = s.clock.elapsedTime;
    rings.current.forEach((r, i) => {
      if (!r) return;
      const ph = (el * 0.5 + i / 3) % 1;
      r.scale.setScalar(0.5 + ph * 7);
      r.material.opacity = (1 - ph) * 0.65;
    });
    const ph0 = (el * 0.5) % 1;
    const radius = 0.5 + ph0 * 7;
    PHONES.forEach(([x, y], i) => {
      const d = Math.hypot(x, y);
      const flash = Math.exp(-Math.pow((radius - d) * 1.6, 2));
      if (screens.current[i]) screens.current[i].material.emissiveIntensity = 0.25 + 2.4 * flash;
    });
    bell.current.rotation.z = Math.sin(el * 20) * 0.14 * clamp(1 - ph0 / 0.2);
  });

  return (
    <group>
      <group ref={bell}>
        <mesh position={[0, 0.1, 0]}><coneGeometry args={[0.9, 1.4, 32]} /><Mat color={GOLD} metalness={0.4} emissive={GOLD} emissiveIntensity={0.3} /></mesh>
        <mesh position={[0, 0.85, 0]}><sphereGeometry args={[0.18, 16, 16]} /><Mat color={GOLD} /></mesh>
        <mesh position={[0, -0.75, 0]}><sphereGeometry args={[0.22, 16, 16]} /><Mat color="#b97a14" /></mesh>
      </group>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(el) => (rings.current[i] = el)}>
          <torusGeometry args={[1, 0.03, 8, 72]} />
          <meshBasicMaterial color="#6df0b8" transparent opacity={0.5} depthWrite={false} />
        </mesh>
      ))}
      {PHONES.map(([x, y], i) => (
        <group key={x} position={[x, y, 0]}>
          <mesh><boxGeometry args={[1.05, 1.95, 0.12]} /><Mat color="#0f2f2b" /></mesh>
          <mesh position={[0, 0, 0.07]} ref={(el) => (screens.current[i] = el)}>
            <planeGeometry args={[0.88, 1.75]} />
            <meshStandardMaterial color={DEEP} emissive="#18d19a" emissiveIntensity={0.3} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* ---------- Stage 5: bars rise out of the grid ---------- */

const HEIGHTS = [1.4, 2.2, 1.7, 3.0, 2.4, 3.6, 2.8, 4.1];
const BAR_COLORS = [GREEN, GREEN, GOLD, GREEN, GOLD, GREEN, GOLD, GREEN];

export function AdminBars({ index }) {
  const bars = useRef([]);
  const group = useRef();
  const donut = useRef();

  useFrame((s, dt) => {
    if (far(index) || !group.current) return;
    const u = journey.t - index;
    bars.current.forEach((b, i) => {
      if (!b) return;
      const g = smooth(-0.25 + i * 0.045, 0.3 + i * 0.045, u);
      b.scale.y = Math.max(g, 0.001);
      b.position.y = -1.6 + (HEIGHTS[i] * g) / 2;
    });
    group.current.rotation.y = Math.sin(s.clock.elapsedTime * 0.4) * 0.25;
    donut.current.rotation.z += dt * 0.6;
  });

  return (
    <group ref={group}>
      <gridHelper args={[12, 12, '#1d7a68', '#12403a']} position={[0, -1.6, 0]} />
      {HEIGHTS.map((h, i) => (
        <mesh key={i} ref={(el) => (bars.current[i] = el)} position={[(i - 3.5) * 1.05, -1.6, 0]}>
          <boxGeometry args={[0.72, h, 0.72]} />
          <Mat color={BAR_COLORS[i]} />
        </mesh>
      ))}
      <mesh ref={donut} position={[4.4, 3.2, -1]}>
        <torusGeometry args={[0.9, 0.28, 12, 48, Math.PI * 1.5]} />
        <Mat color={GOLD} emissive={GOLD} emissiveIntensity={0.5} />
      </mesh>
    </group>
  );
}

/* ---------- Stage 6: the portal ---------- */

export function Portal({ index }) {
  const rings = useRef([]);
  useFrame((s, dt) => {
    if (far(index)) return;
    rings.current.forEach((r, i) => {
      if (!r) return;
      r.rotation.z += dt * (i % 2 ? 0.5 : -0.6);
      r.rotation.x = Math.sin(s.clock.elapsedTime * 0.5 + i) * 0.25;
    });
  });
  return (
    <group>
      {[1.9, 2.9, 3.9, 4.9].map((r, i) => (
        <mesh key={r} ref={(el) => (rings.current[i] = el)}>
          <torusGeometry args={[r, 0.07, 10, 90]} />
          <Mat color={i % 2 ? GOLD : GREEN} emissive={i % 2 ? GOLD : GREEN} emissiveIntensity={0.9} />
        </mesh>
      ))}
      <group position={[0, -1.1, 0]}>
        <House scale={0.42} />
      </group>
    </group>
  );
}
