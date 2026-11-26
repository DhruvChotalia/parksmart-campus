import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useDarkMode } from '../../hooks/useDarkMode';
import { useParkStore } from '../../store/useParkStore';
import type { Building } from '../../types';
import type { ScenePalette } from './palette';

/**
 * SenecaFields & StingDome: a white air-supported dome on artificial turf, with the softball
 * diamond at the north end, light poles and the entrance tunnel on the west side (see the drone
 * photos of Newnham Campus). The building's rectangle is the whole fenced field; the dome sits in
 * its southern part. Scene axes: x = east, z = south.
 */

const DIAMOND_R = 17;

/** Inflated dome: a superellipse in plan, a boxy-round arch in section, rounded ends. */
function domeGeometry(a: number, c: number, h: number, segU = 72, segV = 48) {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segU; i++) {
    const t = -1 + (2 * i) / segU;
    const k = Math.pow(1 - Math.pow(Math.abs(t), 5), 1 / 5);
    for (let j = 0; j <= segV; j++) {
      const th = (Math.PI * j) / segV;
      const cs = Math.cos(th);
      const sn = Math.sin(th);
      const px = Math.sign(cs) * Math.pow(Math.abs(cs), 0.62);
      const py = Math.pow(Math.max(sn, 0), 0.62);
      pos.push(a * k * px, h * Math.pow(k, 0.35) * py, c * t);
      uv.push(i / segU, j / segV);
    }
  }
  const row = segV + 1;
  for (let i = 0; i < segU; i++)
    for (let j = 0; j < segV; j++) {
      const p = i * row + j;
      idx.push(p, p + 1, p + row, p + 1, p + row + 1, p + row);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Membrane panels with seams across the width, and the red Seneca logo on the west side. */
function membraneTexture(length: number, arc: number) {
  const W = 1024;
  const H = 1024;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d')!;
  const panels = 18;
  const pw = W / panels;
  for (let p = 0; p < panels; p++) {
    const g = x.createLinearGradient(p * pw, 0, (p + 1) * pw, 0);
    g.addColorStop(0, '#d9dee4');
    g.addColorStop(0.5, '#ffffff');
    g.addColorStop(1, '#d9dee4');
    x.fillStyle = g;
    x.fillRect(p * pw, 0, pw, H);
  }
  x.fillStyle = '#c3c9d1';
  for (let p = 0; p <= panels; p++) x.fillRect(p * pw - 1.5, 0, 3, H);

  // u runs south along the dome (canvas x), v runs from the east base over the top to the west
  // base (canvas y, flipped). On the west face "up" is canvas-down, so mirror the text vertically,
  // and undo the stretch between the canvas and the real surface.
  const stretch = W / length / (H / arc);
  x.save();
  x.translate(W * 0.5, H * 0.2);
  x.scale(1 / stretch, -1);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = '#da291c';
  x.font = 'italic 800 92px system-ui, sans-serif';
  x.fillText('Seneca', 0, 0);
  x.fillStyle = '#222222';
  x.font = '600 30px system-ui, sans-serif';
  x.fillText('Home of the Sting', 0, 62);
  x.restore();

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function LightPole({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 7, 0]} castShadow>
        <cylinderGeometry args={[0.25, 0.35, 14, 6]} />
        <meshStandardMaterial color="#9aa1ab" />
      </mesh>
      <mesh position={[0, 14.2, 0]} castShadow>
        <boxGeometry args={[2.2, 1, 0.6]} />
        <meshStandardMaterial color="#cfd3d8" />
      </mesh>
    </group>
  );
}

export function Dome({ b, pal, isDest }: { b: Building; pal: ScenePalette; isDest: boolean }) {
  const dark = useDarkMode();
  const setDest = useParkStore((s) => s.setDest);
  const w = b.x2 - b.x1;
  const d = b.z2 - b.z1;
  const cx = (b.x1 + b.x2) / 2;

  // The dome fills the field south of the diamond, leaving a strip of turf around it.
  const dz1 = b.z1 + DIAMOND_R + 2;
  const dz2 = b.z2 - 3;
  const a = w / 2 - 4;
  const c = (dz2 - dz1) / 2;
  const h = b.h;
  const dcz = (dz1 + dz2) / 2;

  const geo = useMemo(() => domeGeometry(a, c, h), [a, c, h]);
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: membraneTexture(2 * c, 2 * h + 2 * a),
        roughness: 0.8,
        metalness: 0,
      }),
    [a, c, h],
  );
  useEffect(() => {
    // Lit from inside at night, like the real dome; accent tint when it's the destination.
    mat.emissive.set(isDest ? pal.accent : '#fff2d6');
    mat.emissiveIntensity = isDest ? (dark ? 0.12 : 0.18) : dark ? 0.32 : 0;
    mat.color.set(dark ? '#c9ced6' : '#ffffff');
  }, [mat, pal.accent, isDest, dark]);
  useEffect(
    () => () => {
      geo.dispose();
      mat.map?.dispose();
      mat.dispose();
    },
    [geo, mat],
  );

  const pick = (e: { delta: number; stopPropagation: () => void }) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    setDest(b.id);
  };
  const hover = {
    onPointerOver: () => (document.body.style.cursor = 'pointer'),
    onPointerOut: () => (document.body.style.cursor = ''),
  };

  const poles: [number, number][] = [
    [b.x1 + 1, b.z1 + 8],
    [b.x2 - 1, b.z1 + 8],
    [b.x1 + 1, dz1 + c * 0.6],
    [b.x2 - 1, dz1 + c * 0.6],
    [b.x1 + 1, b.z2 - 2],
    [b.x2 - 1, b.z2 - 2],
  ];

  return (
    <group>
      {/* Turf over the whole fenced field */}
      <mesh
        position={[cx, 0.05, (b.z1 + b.z2) / 2]}
        rotation-x={-Math.PI / 2}
        receiveShadow
        onClick={pick}
        {...hover}
      >
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color={dark ? '#2b5a2c' : '#3f9a3a'} roughness={1} />
      </mesh>
      {/* Softball diamond: home plate in the north-west corner, infield fanning south-east */}
      <mesh position={[b.x1 + 3, 0.07, b.z1 + 3]} rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[DIAMOND_R, 32, -Math.PI / 2, Math.PI / 2]} />
        <meshStandardMaterial color={dark ? '#6e4a37' : '#b8775a'} roughness={1} />
      </mesh>
      <mesh position={[b.x1 + 3 + 6, 0.09, b.z1 + 3 + 6]} rotation-x={-Math.PI / 2} rotation-z={Math.PI / 4}>
        <planeGeometry args={[6, 6]} />
        <meshStandardMaterial color={dark ? '#2b5a2c' : '#4aa443'} roughness={1} />
      </mesh>
      {/* The dome */}
      <mesh
        geometry={geo}
        material={mat}
        position={[cx, 0.06, dcz]}
        castShadow
        receiveShadow
        onClick={pick}
        {...hover}
      />
      {/* Entrance tunnel and vestibule on the west side, toward the Sports Centre */}
      {[-0.2, 0.25].map((f) => (
        <mesh key={f} position={[cx - a - 2.5, 0.05, dcz + c * f]} rotation-z={Math.PI / 2} castShadow>
          <cylinderGeometry args={[1.6, 1.6, 6, 16, 1, false, 0, Math.PI]} />
          <meshStandardMaterial color={dark ? '#c9ced6' : '#f4f6f8'} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {poles.map(([x, z], i) => (
        <LightPole key={i} x={x} z={z} />
      ))}
    </group>
  );
}
