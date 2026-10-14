import { useEffect, useState } from 'react';

function compute(): boolean {
  const t = document.documentElement.dataset.theme;
  if (t === 'dark') return true;
  if (t === 'light') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/** True when the dark palette applies (OS setting or an explicit data-theme on <html>). */
export function useDarkMode(): boolean {
  const [dark, setDark] = useState(compute);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const update = () => setDark(compute());
    mq.addEventListener('change', update);
    const mo = new MutationObserver(update);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => {
      mq.removeEventListener('change', update);
      mo.disconnect();
    };
  }, []);
  return dark;
}

/** Read a CSS custom property from :root (re-read when the theme changes). */
export const cssVar = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
