import { Canvas } from '@react-three/fiber';
import { Suspense, useMemo } from 'react';
import { useDarkMode } from '../../hooks/useDarkMode';
import { useParkStore } from '../../store/useParkStore';
import { Buildings } from './Buildings';
import { CameraRig } from './CameraRig';
import { Ground, Trees } from './Environment';
import { Labels } from './Labels';
import { LotsLayer } from './LotsLayer';
import { scenePalette } from './palette';
import { CarBeacon, RouteLine, SelectionRing } from './RouteLine';

/** The 3D campus: approach A of the 2D-vs-3D comparison. */
export default function CampusScene() {
  const dark = useDarkMode();
  const pal = useMemo(() => scenePalette(dark), [dark]);
  const lots = useParkStore((s) => s.lots);
  const cancelPick = useParkStore((s) => s.cancelPick);
  return (
    <Canvas
      // Keeps map labels (drei <Html>) stacked below alerts and other overlays.
      style={{ isolation: 'isolate' }}
      shadows
      dpr={[1, 2]}
      camera={{ position: [-40, 300, 330], fov: 38, near: 1, far: 4000 }}
      onPointerMissed={() => useParkStore.getState().picking && cancelPick()}
      aria-label="3D campus parking map"
    >
      <color attach="background" args={[pal.sky]} />
      <fog attach="fog" args={[pal.sky, 700, 1500]} />
      <hemisphereLight args={[pal.hemiSky, pal.hemiGround, pal.hemi]} />
      <directionalLight
        position={[-160, 260, 120]}
        intensity={pal.sun * 2.2}
        color={pal.sunColor}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-280}
        shadow-camera-right={280}
        shadow-camera-top={220}
        shadow-camera-bottom={-220}
        shadow-camera-near={10}
        shadow-camera-far={800}
        shadow-bias={-0.0006}
      />
      <ambientLight intensity={dark ? 0.25 : 0.5} />
      <Suspense fallback={null}>
        <Ground pal={pal} lots={lots} />
        <Buildings pal={pal} />
        <LotsLayer pal={pal} />
        <Trees pal={pal} lots={lots} />
        <RouteLine pal={pal} />
        <CarBeacon pal={pal} />
        <SelectionRing pal={pal} />
        <Labels />
      </Suspense>
      <CameraRig />
    </Canvas>
  );
}
