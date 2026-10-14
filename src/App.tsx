import { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import AdminPage from './pages/AdminPage';
import ParkingApp from './pages/ParkingApp';
import { useParkStore } from './store/useParkStore';

export default function App() {
  const init = useParkStore((s) => s.init);
  useEffect(() => {
    init();
  }, [init]);
  // HashRouter: works on any static host (Vercel, Netlify, GitHub Pages) without rewrite rules.
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<ParkingApp />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}
