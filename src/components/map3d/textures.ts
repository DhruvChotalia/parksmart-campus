import * as THREE from 'three';
import { mulberry32 } from '../../lib/occupancy';

function canvas(size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')!] as const;
}

/** Façade with window bands. */
export function windowTexture(): THREE.CanvasTexture {
  const [c, x] = canvas();
  x.fillStyle = '#e8e4dc';
  x.fillRect(0, 0, 128, 128);
  x.fillStyle = '#5d6b7c';
  for (let r = 0; r < 4; r++) x.fillRect(6, r * 32 + 9, 116, 15);
  x.fillStyle = '#d3cec4';
  for (let k = 0; k < 4; k++) x.fillRect(k * 32 + 30, 0, 4, 128);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Emissive map: some windows lit at night. */
export function glowTexture(): THREE.CanvasTexture {
  const [c, x] = canvas();
  x.fillStyle = '#000';
  x.fillRect(0, 0, 128, 128);
  const r = mulberry32(4);
  for (let row = 0; row < 4; row++)
    for (let k = 0; k < 8; k++)
      if (r() < 0.6) {
        x.fillStyle = r() < 0.5 ? '#ffd98a' : '#fff1c9';
        x.fillRect(6 + k * 14.5, row * 32 + 9, 13, 15);
      }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Diagonal hazard stripes (closed lots, barriers). */
export function stripeTexture(bg: string, fg: string): THREE.CanvasTexture {
  const [c, x] = canvas(64);
  x.fillStyle = bg;
  x.fillRect(0, 0, 64, 64);
  x.strokeStyle = fg;
  x.lineWidth = 12;
  for (let k = -64; k < 128; k += 32) {
    x.beginPath();
    x.moveTo(k, 64);
    x.lineTo(k + 64, 0);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
