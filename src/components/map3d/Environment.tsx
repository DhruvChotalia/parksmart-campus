import { useMemo } from 'react';
import * as THREE from 'three';
import { RING, WORLD, roadRects } from '../../data/campus';
import { treePositions } from '../../lib/scenery';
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
    const X = RING.X;
    const Z = RING.Z;
    const pts: THREE.Vector3[] = [];
    [
      [-X, -Z, X, -Z],
      [X, -Z, X, Z],
      [X, Z, -X, Z],
      [-X, Z, -X, -Z],
      [0, Z + 6, 0, 175],
    ].forEach(([a, b, c, d]) => pts.push(new THREE.Vector3(a, 0.09, b), new THREE.Vector3(c, 0.09, d)));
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
      <Flat r={[-34, 30, -30, 2]} y={0.03} color={pal.plaza} />
      <Flat r={[-164, 164, -21, -15]} y={0.025} color={pal.walk} />
      <Flat r={[-4, 2, -104, 104]} y={0.025} color={pal.walk} />
      <Flat r={[10, 30, -60, -54]} y={0.026} color={pal.walk} />
      <Flat r={[-56, -34, -14, -8]} y={0.026} color={pal.walk} />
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
