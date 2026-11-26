import { useMemo } from 'react';
import * as THREE from 'three';
import { ROADS, WORLD, roadRects } from '../../data/campus';
import { treePositions, WALKWAYS } from '../../lib/scenery';
import { mulberry32 } from '../../lib/occupancy';
import type { LotDef } from '../../types';
import type { ScenePalette } from './palette';

/** Flat rectangle lying on the ground. */
export function Flat({
  r,
  y,
  color,
  receive = true,
}: {
  r: [number, number, number, number];
  y: number;
  color: string;
  receive?: boolean;
}) {
  const [x1, x2, z1, z2] = r;
  return (
    <mesh rotation-x={-Math.PI / 2} position={[(x1 + x2) / 2, y, (z1 + z2) / 2]} receiveShadow={receive}>
      <planeGeometry args={[x2 - x1, z2 - z1]} />
      <meshStandardMaterial color={color} roughness={0.95} />
    </mesh>
  );
}

export function Ground({ pal, lots }: { pal: ScenePalette; lots: LotDef[] }) {
  const roads = useMemo(() => roadRects(lots), [lots]);
  const centreLine = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (const { r, line } of ROADS) {
      if (!line) continue;
      const [x1, x2, z1, z2] = r;
      if (x2 - x1 > z2 - z1) {
        const z = (z1 + z2) / 2;
        pts.push(new THREE.Vector3(x1, 0.09, z), new THREE.Vector3(x2, 0.09, z));
      } else {
        const x = (x1 + x2) / 2;
        pts.push(new THREE.Vector3(x, 0.09, z1), new THREE.Vector3(x, 0.09, z2));
      }
    }
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    const l = new THREE.LineSegments(
      g,
      new THREE.LineDashedMaterial({ color: '#f3d36b', dashSize: 4, gapSize: 4 }),
    );
    l.computeLineDistances();
    return l;
  }, []);
  return (
    <group>
      <Flat
        r={[WORLD.x1 - 400, WORLD.x2 + 400, WORLD.z1 - 400, WORLD.z2 + 400]}
        y={-0.05}
        color={pal.outer}
      />
      <Flat r={[WORLD.x1, WORLD.x2, WORLD.z1, WORLD.z2]} y={0} color={pal.ground} />
      {roads.map((r, i) => (
        <Flat key={i} r={r} y={0.04} color={pal.road} />
      ))}
      <primitive object={centreLine} />
      {WALKWAYS.map((r, i) => (
        <Flat
          key={`w${i}`}
          r={r}
          y={i === 0 ? 0.03 : 0.025 + i * 0.001}
          color={i === 0 ? pal.plaza : pal.walk}
        />
      ))}
    </group>
  );
}

export function Trees({ pal, lots }: { pal: ScenePalette; lots: LotDef[] }) {
  const { crowns, trunks } = useMemo(() => {
    const rng = mulberry32(5);
    const pos = treePositions(lots);
    const tg = new THREE.IcosahedronGeometry(3.2, 0).translate(0, 5.4, 0);
    const kg = new THREE.CylinderGeometry(0.35, 0.45, 3, 6).translate(0, 1.5, 0);
    const crowns = new THREE.InstancedMesh(
      tg,
      new THREE.MeshStandardMaterial({ flatShading: true }),
      pos.length,
    );
    const trunks = new THREE.InstancedMesh(kg, new THREE.MeshStandardMaterial(), pos.length);
    crowns.castShadow = true;
    const M = new THREE.Matrix4();
    const Q = new THREE.Quaternion();
    pos.forEach(([x, z, s], i) => {
      M.compose(
        new THREE.Vector3(x, 0, z),
        Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * 6),
        new THREE.Vector3(s, s * (0.9 + rng() * 0.3), s),
      );
      crowns.setMatrixAt(i, M);
      trunks.setMatrixAt(i, M);
    });
    return { crowns, trunks };
  }, [lots]);
  (crowns.material as THREE.MeshStandardMaterial).color.set(pal.crown);
  (trunks.material as THREE.MeshStandardMaterial).color.set(pal.trunk);
  return (
    <>
      <primitive object={crowns} />
      <primitive object={trunks} />
    </>
  );
}
