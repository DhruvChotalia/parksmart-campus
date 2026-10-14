import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { prefersReducedMotion } from '../../hooks/useDarkMode';
import { mulberry32 } from '../../lib/occupancy';
import { lotInfo } from '../../lib/ranking';
import { useParkStore } from '../../store/useParkStore';
import type { Lot } from '../../types';
import { CAR_COLOURS, type ScenePalette } from './palette';
import { stripeTexture } from './textures';

const bodyGeo = new THREE.BoxGeometry(1.9, 0.8, 4.3).translate(0, 0.62, 0);
const cabGeo = new THREE.BoxGeometry(1.62, 0.62, 2.2).translate(0, 1.3, -0.15);
const bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.25 });
const cabMat = new THREE.MeshStandardMaterial({ color: '#1b2129', roughness: 0.2, metalness: 0.4 });
const carColours = CAR_COLOURS.map((c) => new THREE.Color(c));
const UP = new THREE.Vector3(0, 1, 0);

/** Instanced cars that pop in and out as stalls change state. */
function Cars({ lot, pal }: { lot: Lot; pal: ScenePalette }) {
  const occ = useParkStore((s) => s.occ[lot.id]);
  const car = useParkStore((s) => s.car);
  const body = useRef<THREE.InstancedMesh>(null);
  const cab = useRef<THREE.InstancedMesh>(null);
  const anim = useMemo(() => new Float32Array(lot.cap), [lot.cap]);
  const colours = useMemo(() => {
    const r = mulberry32(lot.id.charCodeAt(0) * 97);
    return Array.from({ length: lot.cap }, () => Math.floor(r() * carColours.length));
  }, [lot.id, lot.cap]);
  const first = useRef(true);
  const reduce = useMemo(prefersReducedMotion, []);
  const mine = car && car.lotId === lot.id ? car.stall : -1;

  const M = useMemo(() => new THREE.Matrix4(), []);
  const Q = useMemo(
    () => new THREE.Quaternion().setFromAxisAngle(UP, lot.horiz ? 0 : Math.PI / 2),
    [lot.horiz],
  );
  const P = useMemo(() => new THREE.Vector3(), []);
  const S = useMemo(() => new THREE.Vector3(), []);

  const write = () => {
    if (!body.current || !cab.current) return;
    for (let i = 0; i < lot.cap; i++) {
      const s = lot.stalls[i];
      const a = anim[i];
      const k = a < 1e-3 ? 0 : 0.35 + 0.65 * a;
      M.compose(P.set(s.x, 0, s.z), Q, S.set(k, k, k));
      body.current.setMatrixAt(i, M);
      cab.current.setMatrixAt(i, M);
    }
    body.current.instanceMatrix.needsUpdate = true;
    cab.current.instanceMatrix.needsUpdate = true;
  };

  useLayoutEffect(() => {
    if (!body.current) return;
    const accent = new THREE.Color(pal.accent);
    for (let i = 0; i < lot.cap; i++)
      body.current.setColorAt(i, i === mine ? accent : carColours[colours[i]]);
    if (body.current.instanceColor) body.current.instanceColor.needsUpdate = true;
  }, [colours, mine, pal.accent, lot.cap]);

  useLayoutEffect(() => {
    if (!first.current) return;
    if (occ) {
      for (let i = 0; i < lot.cap; i++) anim[i] = occ[i];
      first.current = false;
    }
    write(); // also hides all instances (scale 0) until data arrives
  });

  useFrame((_, dt) => {
    if (!occ) return;
    let dirty = false;
    const step = Math.min(0.1, dt) * 2.5;
    for (let i = 0; i < lot.cap; i++) {
      const t = occ[i];
      const a = anim[i];
      if (a !== t) {
        anim[i] = reduce ? t : t > a ? Math.min(1, a + step) : Math.max(0, a - step);
        dirty = true;
      }
    }
    if (dirty) write();
  });

  return (
    <>
      <instancedMesh ref={body} args={[bodyGeo, bodyMat, lot.cap]} castShadow frustumCulled={false} />
      <instancedMesh ref={cab} args={[cabGeo, cabMat, lot.cap]} castShadow frustumCulled={false} />
    </>
  );
}

function StallMarkings({ lot }: { lot: Lot }) {
  const lines = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const Y = 0.12;
    for (let r = 0; r < lot.rows; r++) {
      const first = lot.stalls[r * lot.per];
      for (let i = 0; i <= lot.per; i++) {
        const s = lot.stalls[r * lot.per + Math.min(i, lot.per - 1)];
        if (lot.horiz) {
          const x = s.x + (i === lot.per ? 1.3 : -1.3);
          pts.push(new THREE.Vector3(x, Y, first.z - 2.6), new THREE.Vector3(x, Y, first.z + 2.6));
        } else {
          const z = s.z + (i === lot.per ? 1.3 : -1.3);
          pts.push(new THREE.Vector3(first.x - 2.6, Y, z), new THREE.Vector3(first.x + 2.6, Y, z));
        }
      }
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [lot]);
  const painted = lot.stalls.filter((s) => s.type !== 'reg');
  return (
    <>
      <lineSegments geometry={lines}>
        <lineBasicMaterial color="#f2f2f2" transparent opacity={0.85} />
      </lineSegments>
      {painted.map((s) => (
        <mesh key={s.idx} rotation-x={-Math.PI / 2} position={[s.x, 0.1, s.z]}>
          <planeGeometry args={lot.horiz ? [2.3, 4.9] : [4.9, 2.3]} />
          <meshBasicMaterial color={s.type === 'acc' ? '#2a5fd0' : '#2fa36b'} />
        </mesh>
      ))}
    </>
  );
}

function ClosedDecor({ lot }: { lot: Lot }) {
  const w = lot.x2 - lot.x1;
  const d = lot.z2 - lot.z1;
  const { hatch, barrier, cones } = useMemo(() => {
    const hatch = stripeTexture('rgba(240,170,40,0)', 'rgba(240,170,40,0.55)');
    hatch.repeat.set(w / 8, d / 8);
    const barrier = stripeTexture('#f4f4f4', '#d6342c');
    barrier.repeat.set(3, 0.5);
    const r = mulberry32(7);
    const cones = Array.from(
      { length: 7 },
      () => [lot.x1 + 6 + r() * (w - 12), lot.z1 + 6 + r() * (d - 12)] as const,
    );
    return { hatch, barrier, cones };
  }, [lot.x1, lot.z1, w, d]);
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[lot.cx, 0.14, lot.cz]}>
        <planeGeometry args={[w, d]} />
        <meshBasicMaterial map={hatch} transparent depthWrite={false} />
      </mesh>
      <mesh position={[lot.drive[0] + 4, 1.4, (lot.drive[2] + lot.drive[3]) / 2]} castShadow>
        <boxGeometry args={[lot.horiz ? 11 : 0.6, 1.1, lot.horiz ? 0.6 : 11]} />
        <meshStandardMaterial map={barrier} />
      </mesh>
      {cones.map(([x, z], i) => (
        <mesh key={i} position={[x, 0.65, z]} castShadow>
          <coneGeometry args={[0.45, 1.3, 10]} />
          <meshStandardMaterial color="#ff7a1a" />
        </mesh>
      ))}
    </>
  );
}

function LotMesh({ lot, pal }: { lot: Lot; pal: ScenePalette }) {
  const occ = useParkStore((s) => s.occ[lot.id]);
  const profile = useParkStore((s) => s.profile);
  const picking = useParkStore((s) => s.picking);
  const selectLot = useParkStore((s) => s.selectLot);
  const saveCar = useParkStore((s) => s.saveCar);
  const toast = useParkStore((s) => s.toast);
  const st = lotInfo(lot, occ, profile).st;
  const w = lot.x2 - lot.x1;
  const d = lot.z2 - lot.z1;
  const T = 1.1;

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    if (picking) {
      if (picking !== lot.id) {
        toast({
          title: `Tap inside ${useParkStore.getState().lotById[picking]?.name}`,
          body: 'Your spot is saved to the lot you chose.',
          severity: 'warn',
        });
        return;
      }
      let best = 0;
      let bd = Infinity;
      lot.stalls.forEach((s, i) => {
        const dd = Math.hypot(s.x - e.point.x, s.z - e.point.z);
        if (dd < bd) {
          bd = dd;
          best = i;
        }
      });
      saveCar(lot.id, best);
      return;
    }
    selectLot(lot.id);
  };

  return (
    <group>
      <mesh
        rotation-x={-Math.PI / 2}
        position={[lot.cx, 0.07, lot.cz]}
        receiveShadow
        onClick={onClick}
        onPointerOver={() => (document.body.style.cursor = picking ? 'crosshair' : 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color={pal.lot} roughness={0.95} />
      </mesh>
      <StallMarkings lot={lot} />
      {[
        [lot.cx, lot.z1, w + T, T],
        [lot.cx, lot.z2, w + T, T],
        [lot.x1, lot.cz, T, d + T],
        [lot.x2, lot.cz, T, d + T],
      ].map(([x, z, sx, sz], i) => (
        <mesh key={i} position={[x, 0.18, z]}>
          <boxGeometry args={[sx, 0.35, sz]} />
          <meshBasicMaterial color={pal.status[st]} />
        </mesh>
      ))}
      <Cars lot={lot} pal={pal} />
      {lot.closed && <ClosedDecor lot={lot} />}
    </group>
  );
}

export function LotsLayer({ pal }: { pal: ScenePalette }) {
  const lots = useParkStore((s) => s.lots);
  return (
    <group>
      {lots.map((lot) => (
        <LotMesh key={`${lot.id}-${lot.cap}`} lot={lot} pal={pal} />
      ))}
    </group>
  );
}
