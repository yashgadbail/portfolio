import * as THREE from 'three';

/** Neon palette used across the city */
export const NEON = ['#ff2d95', '#00f0ff', '#ffe600', '#9d4dff', '#ff7a1a', '#39ff88'];

/**
 * Canvas-rendered neon sign. Returns a CanvasTexture.
 * `lines` = array of strings; each drawn centred.
 */
export function signTexture({
  lines,
  color = '#00f0ff',
  bg = 'rgba(4,4,12,0.92)',
  width = 512,
  height = 256,
  font = '800 110px Syne, Arial, sans-serif',
  subFont = '500 40px "JetBrains Mono", monospace',
  border = true,
  glow = true,
}) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const x = c.getContext('2d');
  x.fillStyle = bg;
  x.fillRect(0, 0, width, height);
  if (border) {
    x.strokeStyle = color;
    x.lineWidth = 8;
    x.shadowColor = color;
    x.shadowBlur = glow ? 28 : 0;
    x.strokeRect(14, 14, width - 28, height - 28);
  }
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((t, i) => {
    const big = i === 0;
    x.font = big ? font : subFont;
    x.fillStyle = big ? color : '#ffffff';
    x.shadowColor = color;
    x.shadowBlur = glow ? 30 : 0;
    const y = n === 1 ? height / 2 : (height / (n + 1)) * (i + 1);
    // auto-fit width
    let size = parseInt(x.font.match(/(\d+)px/)[1], 10);
    while (x.measureText(t).width > width - 80 && size > 18) {
      size -= 4;
      x.font = x.font.replace(/\d+px/, `${size}px`);
    }
    x.fillText(t, width / 2, y);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Soft radial gradient (for under-glow, light pools, pads) */
export function radialTexture(color = '#00f0ff', size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, color);
  g.addColorStop(0.35, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Ring texture for landing pads */
export function ringTexture(color = '#00f0ff', size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  x.translate(size / 2, size / 2);
  x.strokeStyle = color;
  x.shadowColor = color;
  x.shadowBlur = 24;
  x.lineWidth = 14;
  x.beginPath(); x.arc(0, 0, size * 0.44, 0, Math.PI * 2); x.stroke();
  x.lineWidth = 5;
  x.setLineDash([40, 22]);
  x.beginPath(); x.arc(0, 0, size * 0.34, 0, Math.PI * 2); x.stroke();
  x.setLineDash([]);
  x.lineWidth = 3;
  x.beginPath(); x.arc(0, 0, size * 0.2, 0, Math.PI * 2); x.stroke();
  // crosshair ticks
  for (let i = 0; i < 4; i++) {
    x.rotate(Math.PI / 2);
    x.beginPath(); x.moveTo(size * 0.2, 0); x.lineTo(size * 0.3, 0); x.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Headlight beam sprite */
export function beamTexture(size = 256) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.7)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}
