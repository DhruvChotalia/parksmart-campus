import { cssVar } from '../../hooks/useDarkMode';

/** Scene colours for day (light theme) and night (dark theme). */
export function scenePalette(dark: boolean) {
  return {
    sky: dark ? '#0b1018' : '#dfe7ef',
    outer: dark ? '#26372a' : '#8aa874',
    ground: dark ? '#2f4430' : '#9fbf86',
    road: dark ? '#2a2f37' : '#50565f',
    lot: dark ? '#3a4049' : '#6b717a',
    walk: dark ? '#5a5850' : '#d9d4c8',
    plaza: dark ? '#55534c' : '#cfc9bb',
    roof: dark ? '#59606b' : '#b9bec6',
    wall: dark ? '#8a8f99' : '#ffffff',
    crown: dark ? '#36552d' : '#4f7d3f',
    trunk: '#6d5137',
    hemiSky: dark ? '#7d8fb8' : '#dfe9ff',
    hemiGround: '#6b7a5a',
    hemi: dark ? 0.38 : 0.75,
    sun: dark ? 0.38 : 1.05,
    sunColor: dark ? '#a9b9e6' : '#ffffff',
    windowsGlow: dark ? 0.85 : 0,
    accent: cssVar('--accent') || '#da291c',
    status: {
      av: cssVar('--ok') || '#007a68',
      li: cssVar('--warn') || '#b86e00',
      fu: cssVar('--bad') || '#9e1a12',
      cl: cssVar('--closed') || '#6b6b6b',
    },
  };
}
export type ScenePalette = ReturnType<typeof scenePalette>;

export const CAR_COLOURS = [
  '#d9dde3',
  '#2b2f36',
  '#8d939b',
  '#b3282d',
  '#2c4f8f',
  '#f2f2ef',
  '#4c5a49',
  '#6b4a33',
];
