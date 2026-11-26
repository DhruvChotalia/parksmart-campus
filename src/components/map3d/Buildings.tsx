import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { BUILDINGS, footprints } from '../../data/campus';
import { useParkStore } from '../../store/useParkStore';
import type { Building } from '../../types';
import { Dome } from './Dome';
import type { ScenePalette } from './palette';
import { glowTexture, windowTexture } from './textures';

function BuildingMesh({ b, pal, isDest }: { b: Building; pal: ScenePalette; isDest: boolean }) {
  const setDest = useParkStore((s) => s.setDest);
  const w = b.x2 - b.x1;
  const d = b.z2 - b.z1;
  const mats = useMemo(() => {
    const side = (span: number) => {
      const map = windowTexture();
      const glow = glowTexture();
      map.repeat.set(span / 9, b.h / 8);
      glow.repeat.copy(map.repeat);
      return new THREE.MeshStandardMaterial({
        map,
        emissiveMap: glow,
        emissive: new THREE.Color('#ffffff'),
        roughness: 0.9,
      });
    };
    const mx = side(w);
    const mz = side(d);
    const roof = new THREE.MeshStandardMaterial({ roughness: 0.9 });
    return { list: [mz, mz, roof, roof, mx, mx], mx, mz, roof };
  }, [b.h, w, d]);

  useEffect(() => {
    [mats.mx, mats.mz].forEach((m) => {
      m.color.set(pal.wall);
      m.emissiveIntensity = pal.windowsGlow;
    });
    mats.roof.color.set(isDest ? pal.accent : pal.roof);
    mats.roof.emissive.set(isDest ? pal.accent : '#000000');
    mats.roof.emissiveIntensity = isDest ? 0.25 : 0;
  }, [pal, isDest, mats]);

  return (
    <mesh
      position={[(b.x1 + b.x2) / 2, b.h / 2, (b.z1 + b.z2) / 2]}
      material={mats.list}
      castShadow
      receiveShadow
      onClick={(e) => {
        if (e.delta > 6) return;
        e.stopPropagation();
        setDest(b.id);
      }}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = '')}
    >
      <boxGeometry args={[w, b.h, d]} />
      <mesh position={[w * 0.2, b.h / 2 + 1.2, -d * 0.15]} castShadow>
        <boxGeometry args={[Math.min(10, w * 0.25), 2.4, Math.min(7, d * 0.25)]} />
        <meshStandardMaterial color="#9aa1ab" />
      </mesh>
    </mesh>
  );
}

export function Buildings({ pal }: { pal: ScenePalette }) {
  const dest = useParkStore((s) => s.dest);
  return (
    <group>
      {BUILDINGS.flatMap(footprints).map((b, i) =>
        b.id === 'dome' ? (
          <Dome key={`${b.id}-${i}`} b={b} pal={pal} isDest={dest === b.id} />
        ) : (
          <BuildingMesh key={`${b.id}-${i}`} b={b} pal={pal} isDest={dest === b.id} />
        ),
      )}
    </group>
  );
}
