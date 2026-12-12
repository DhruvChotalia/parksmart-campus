import { Component, lazy, Suspense, type ReactNode } from 'react';
import CampusMap2D from '../components/map2d/CampusMap2D';
import { FindCarButton, Legend, MapHud, OfflineNotice, PickBanner, Toasts } from '../components/hud/MapHud';
import { Panel } from '../components/panel/Panel';
import { useParkStore } from '../store/useParkStore';

// The final prototype is the 3D Map. The 2D map stays only as a fallback for devices without WebGL.
// The 3D scene (three.js) is split into its own chunk so the staff console loads fast.
const CampusScene = lazy(() => import('../components/map3d/CampusScene'));

/** If WebGL is unavailable (old device, disabled GPU), fall back to the 2D map instead of a blank screen. */
class WebGLBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    useParkStore.getState().toast({
      title: '3D view unavailable on this device',
      body: 'Showing the 2D map instead.',
      severity: 'warn',
    });
    useParkStore.getState().setView('2d');
  }
  render() {
    return this.state.failed ? <CampusMap2D /> : this.props.children;
  }
}

export default function ParkingApp() {
  const view = useParkStore((s) => s.view);
  const phase = useParkStore((s) => s.phase);
  return (
    <div className="app">
      <Panel />
      <main className="map" aria-label="Campus parking map">
        {phase === 'connecting' ? (
          <div className="loading">Loading campus parking…</div>
        ) : view === '3d' ? (
          <WebGLBoundary>
            <Suspense fallback={<div className="loading">Loading 3D campus…</div>}>
              <CampusScene />
            </Suspense>
          </WebGLBoundary>
        ) : (
          <CampusMap2D />
        )}
        <MapHud />
        <PickBanner />
        <Toasts />
        <OfflineNotice />
        <Legend />
        <FindCarButton />
      </main>
    </div>
  );
}
