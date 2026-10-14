import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { prefersReducedMotion } from '../../hooks/useDarkMode';
import { useParkStore } from '../../store/useParkStore';
import type { ScenePalette } from './palette';

const chevronGeo = new THREE.ConeGeometry(0.55, 1.5, 3).rotateX(Math.PI / 2);

/** Walking route as a tube with chevrons flowing toward the destination. */
export function RouteLine({ pal }: { pal: ScenePalette }) {
  const route = useParkStore((s) => s.route);
  const chevrons = useRef<THREE.Group>(null);
  const reduce = useMemo(prefersReducedMotion, []);
  const data = useMemo(() => {
    if (!route || route.length < 2) return null;
    const v = route.map(([x, z]) => new THREE.Vector3(x, 0.9, z));
    const dense: THREE.Vector3[] = [];
    for (let k = 0; k < v.length - 1; k++) {
      const n = Math.max(1, Math.ceil(v[k].distanceTo(v[k + 1]) / 6));
      for (let t = 0; t < n; t++) dense.push(v[k].clone().lerp(v[k + 1], t / n));
    }
    dense.push(v[v.length - 1]);
    const curve = new THREE.CatmullRomCurve3(dense, false, 'centripetal');
    const tube = new THREE.TubeGeometry(curve, Math.max(40, dense.length * 4), 0.75, 6, false);
    const count = Math.max(4, Math.round(curve.getLength() / 14));
    return { curve, tube, count, start: v[0], end: v[v.length - 1] };
  }, [route]);

  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    if (!data || !chevrons.current) return;
    const sp = reduce ? 0 : clock.elapsedTime / 9;
    chevrons.current.children.forEach((c, i) => {
      const u = (i / data.count + sp) % 1;
      c.position.copy(data.curve.getPointAt(u)).setY(1.05);
      c.lookAt(tmp.copy(data.curve.getPointAt(Math.min(1, u + 0.01))).setY(1.05));
    });
  });

  if (!data) return null;
  return (
    <group>
      <mesh geometry={data.tube}>
        <meshBasicMaterial color={pal.accent} />
      </mesh>
      <group ref={chevrons}>
        {Array.from({ length: data.count }, (_, i) => (
          <mesh key={i} geometry={chevronGeo}>
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        ))}
      </group>
      <mesh position={[data.start.x, 0.5, data.start.z]}>
        <cylinderGeometry args={[2.2, 2.2, 0.4, 24]} />
        <meshBasicMaterial color={pal.accent} />
      </mesh>
      <mesh position={[data.end.x, 0.6, data.end.z]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[2.6, 0.5, 8, 28]} />
        <meshBasicMaterial color={pal.accent} />
      </mesh>
    </group>
  );
}

/** Pulsing light column over the user's saved car. */
export function CarBeacon({ pal }: { pal: ScenePalette }) {
  const car = useParkStore((s) => s.car);
  const lot = useParkStore((s) => (s.car ? s.lotById[s.car.lotId] : undefined));
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    if (mat.current) mat.current.opacity = 0.18 + 0.14 * Math.sin(clock.elapsedTime * 3.3);
  });
  if (!car || !lot) return null;
  const s = lot.stalls[car.stall];
  return (
    <mesh position={[s.x, 30, s.z]}>
      <cylinderGeometry args={[1.6, 1.6, 60, 24, 1, true]} />
      <meshBasicMaterial
        ref={mat}
        color={pal.accent}
        transparent
        opacity={0.28}
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

/** Pulsing ring around the selected lot. */
export function SelectionRing({ pal }: { pal: ScenePalette }) {
  const lot = useParkStore((s) => (s.selected ? s.lotById[s.selected] : undefined));
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    if (mat.current) mat.current.opacity = 0.55 + 0.4 * Math.sin(clock.elapsedTime * 3.8);
  });
  if (!lot) return null;
  const r = Math.hypot(lot.x2 - lot.x1, lot.z2 - lot.z1) / 2 + 5;
  return (
    <mesh rotation-x={-Math.PI / 2} position={[lot.cx, 0.3, lot.cz]} scale={[r, r, 1]}>
      <ringGeometry args={[1, 1.08, 64]} />
      <meshBasicMaterial ref={mat} color={pal.accent} transparent side={THREE.DoubleSide} />
    </mesh>
  );
}
