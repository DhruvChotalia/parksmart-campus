import { Component, lazy, Suspense, type ReactNode } from 'react';
import CampusMap2D from '../components/map2d/CampusMap2D';
import ListPrototype from '../components/list/ListPrototype';
import { FindCarButton, Legend, MapHud, OfflineNotice, PickBanner, Toasts } from '../components/hud/MapHud';
import { Panel } from '../components/panel/Panel';
import { useParkStore } from '../store/useParkStore';

// The 3D scene (three.js) is split into its own chunk so the 2D map and staff console load fast.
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
  // Condition 3: no map at all, just the screen-by-screen panel (same store, data and engine).
  if (view === 'list')
    return (
      <div className="app lp-app">
        <main className="map lp-stage" aria-label="Campus parking">
          {phase === 'connecting' ? (
            <div className="loading">Loading campus parking…</div>
          ) : (
            <ListPrototype />
          )}
          <MapHud />
          <Toasts />
          <OfflineNotice />
        </main>
      </div>
    );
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
