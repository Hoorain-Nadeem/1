import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LAST, NARROW_ASPECT, STOPS, cameraPose, clamp, journey, stageParts } from './journey.js';
import { AdminBars, Alerts, Hub, Portal, Tracking, Verified, Wallet3D } from './objects.jsx';

const BG = '#06171a';

// Reads journey.t every frame and places the camera. Pointer movement adds a small parallax.
function Rig() {
  const light = useRef();
  const par = useRef({ x: 0, y: 0 });
  useFrame((state, dt) => {
    const { camera, size, pointer } = state;
    const aspect = size.width / size.height;
    const p = cameraPose(journey.t, aspect);
    const pf = aspect < NARROW_ASPECT ? 0 : 1;
    par.current.x = THREE.MathUtils.damp(par.current.x, pointer.x, 3, dt);
    par.current.y = THREE.MathUtils.damp(par.current.y, pointer.y, 3, dt);
    camera.position.set(p.x + par.current.x * 0.7 * pf, p.y + par.current.y * 0.45 * pf, p.z);
    camera.lookAt(p.lx, p.ly, p.lz);
    camera.rotateZ(p.roll);
    if (Math.abs(camera.fov - p.fov) > 0.01) {
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
    }
    light.current.position.set(camera.position.x + 1.5, camera.position.y + 2.5, camera.position.z - 1);
  });
  return <pointLight ref={light} intensity={90} distance={45} color="#cfffee" />;
}

// Places an object at its stop and scales/twists it in and out as the camera dives through.
function Stage({ index, children }) {
  const g = useRef();
  useFrame(({ size }) => {
    if (!g.current) return;
    const { inn, out } = stageParts(index, journey.t);
    const s = inn * out;
    const fit = clamp((size.width / size.height) * 1.1, 0.5, 1); // shrink wide scenes on narrow screens
    g.current.visible = s > 0.004;
    g.current.scale.setScalar(Math.max(s * fit, 0.0001));
    g.current.rotation.y = (inn - 1) * Math.PI * 1.2 + (1 - out) * Math.PI * 1.2;
  });
  return (
    <group ref={g} position={STOPS[index]}>
      {children}
    </group>
  );
}

function Dust({ count }) {
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 60;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 36;
      arr[i * 3 + 2] = 15 - Math.random() * 205;
    }
    return arr;
  }, [count]);
  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" array={positions} count={count} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial color="#9be8cf" size={0.09} sizeAttenuation transparent opacity={0.65} depthWrite={false} />
    </points>
  );
}

export default function Scene({ onHover, light }) {
  return (
    <Canvas
      dpr={[1, light ? 1.25 : 1.75]}
      gl={{ antialias: !light, powerPreference: 'high-performance' }}
      camera={{ fov: 50, near: 0.1, far: 220, position: [0, 0, 10] }}
      aria-hidden="true"
    >
      <color attach="background" args={[BG]} />
      <fog attach="fog" args={[BG, 20, 80]} />
      <ambientLight intensity={0.9} />
      <hemisphereLight args={['#d6fff0', '#0a2b26', 0.7]} />
      <directionalLight position={[4, 8, 6]} intensity={1.4} />
      <Rig />
      <Dust count={light ? 350 : 800} />
      <Stage index={0}><Hub index={0} onHover={onHover} /></Stage>
      <Stage index={1}><Verified index={1} /></Stage>
      <Stage index={2}><Tracking index={2} /></Stage>
      <Stage index={3}><Wallet3D index={3} /></Stage>
      <Stage index={4}><Alerts index={4} /></Stage>
      <Stage index={5}><AdminBars index={5} /></Stage>
      <Stage index={LAST}><Portal index={LAST} /></Stage>
    </Canvas>
  );
}
