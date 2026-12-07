// Renders the app icon (SVG) to the PNG sizes iOS/Android need.
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const out = new URL('../public/icons/', import.meta.url);
mkdirSync(out, { recursive: true });

function star(cx, cy, R, r) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? R : r;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}

function svg({ scale = 1 } = {}) {
  const t = `translate(256 256) scale(${scale}) translate(-256 -256)`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#231a52"/>
      <stop offset="0.55" stop-color="#121829"/>
      <stop offset="1" stop-color="#0b0f1a"/>
    </linearGradient>
    <linearGradient id="ln" x1="0" y1="1" x2="1" y2="0">
      <stop offset="0" stop-color="#7c5cff"/>
      <stop offset="1" stop-color="#ff7a45"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.74" cy="0.3" r="0.42">
      <stop offset="0" stop-color="#ffc53d" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#ffc53d" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  <g transform="${t}">
    <rect width="512" height="512" fill="url(#glow)"/>
    <g fill="#ffffff" fill-opacity="0.07">
      <rect x="104" y="330" width="56" height="90" rx="10"/>
      <rect x="184" y="282" width="56" height="138" rx="10"/>
      <rect x="264" y="300" width="56" height="120" rx="10"/>
      <rect x="344" y="214" width="56" height="206" rx="10"/>
    </g>
    <polyline points="112,352 200,268 276,310 372,196" fill="none" stroke="url(#ln)" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/>
    <polygon points="${star(372, 150, 62, 27)}" fill="#ffc53d" stroke="#ffe08a" stroke-width="6" stroke-linejoin="round"/>
  </g>
</svg>`;
}

const base = Buffer.from(svg());
const masked = Buffer.from(svg({ scale: 0.78 }));
writeFileSync(new URL('favicon.svg', out), svg());
await sharp(base).resize(192, 192).png().toFile(fileURLToPath(new URL('icon-192.png', out)));
await sharp(base).resize(512, 512).png().toFile(fileURLToPath(new URL('icon-512.png', out)));
await sharp(masked).resize(512, 512).png().toFile(fileURLToPath(new URL('icon-maskable-512.png', out)));
await sharp(base).resize(180, 180).flatten({ background: '#0b0f1a' }).png().toFile(fileURLToPath(new URL('apple-touch-icon.png', out)));
console.log('icons written');
