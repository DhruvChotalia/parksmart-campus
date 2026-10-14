import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { prefersReducedMotion } from '../../hooks/useDarkMode';
import { useParkStore } from '../../store/useParkStore';

const HOME_POS = new THREE.Vector3(-40, 300, 330);
const HOME_TARGET = new THREE.Vector3(0, 0, 0);
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Orbit controls plus smooth "fly to" whenever the store asks to focus somewhere. */
export function CameraRig() {
  const controls = useRef<OrbitControlsImpl>(null);
  const camera = useThree((s) => s.camera);
  const focus = useParkStore((s) => s.focus);
  const anim = useRef<{
    t0: number;
    dur: number;
    fp: THREE.Vector3;
    ft: THREE.Vector3;
    tp: THREE.Vector3;
    tt: THREE.Vector3;
  } | null>(null);

  useEffect(() => {
    if (!focus || !controls.current) return;
    const ft = controls.current.target.clone();
    const fp = camera.position.clone();
    let tt: THREE.Vector3;
    let tp: THREE.Vector3;
    if (focus.dist < 0) {
      tt = HOME_TARGET.clone();
      tp = HOME_POS.clone();
    } else {
      const dir = fp.clone().sub(ft).normalize();
      if (dir.y < 0.45) {
        dir.y = 0.6;
        dir.normalize();
      }
      tt = new THREE.Vector3(focus.x, 0, focus.z);
      tp = tt.clone().add(dir.multiplyScalar(focus.dist));
    }
    anim.current = { t0: performance.now(), dur: prefersReducedMotion() ? 1 : 900, fp, ft, tp, tt };
  }, [focus, camera]);

  useFrame(() => {
    const a = anim.current;
    if (!a || !controls.current) return;
    const k = Math.min(1, (performance.now() - a.t0) / a.dur);
    const e = ease(k);
    controls.current.target.lerpVectors(a.ft, a.tt, e);
    camera.position.lerpVectors(a.fp, a.tp, e);
    if (k >= 1) anim.current = null;
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={1.32}
      minDistance={40}
      maxDistance={900}
      onStart={() => (anim.current = null)}
    />
  );
}
