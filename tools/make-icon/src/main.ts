/**
 * Ícone do aplicativo, desenhado do zero (D112): um quadrado azul com o
 * símbolo de fonte de energia de ISO 1219-1 (círculo com o triângulo cheio
 * encostado na borda, apontando para a linha de saída). Uma só geometria
 * gera o SVG da página e o ICO do executável (PNG de 16 a 256 pixels, com
 * suavização por 4 × 4 amostras por pixel). Uso: npm run icon
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

// Geometria numa grade de 100 × 100.
const BG = { x: 3, y: 3, size: 94, radius: 20, color: [0x15, 0x65, 0xc0] as const };
const RING = { cx: 50, cy: 57, r: 27, width: 7 };
const TRIANGLE: readonly (readonly [number, number])[] = [
  [50, 33.5],
  [62, 52],
  [38, 52],
];
const PORT = { x: 46.5, y: 9, width: 7, height: 18.5 };

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect x="${BG.x}" y="${BG.y}" width="${BG.size}" height="${BG.size}" rx="${BG.radius}" fill="#${BG.color.map((c) => c.toString(16).padStart(2, '0')).join('')}"/>
  <circle cx="${RING.cx}" cy="${RING.cy}" r="${RING.r}" fill="none" stroke="#fff" stroke-width="${RING.width}"/>
  <path d="M${TRIANGLE.map(([x, y]) => `${x} ${y}`).join(' L')} Z" fill="#fff"/>
  <rect x="${PORT.x}" y="${PORT.y}" width="${PORT.width}" height="${PORT.height}" fill="#fff"/>
</svg>
`;

function inRoundedSquare(x: number, y: number): boolean {
  const { x: x0, y: y0, size, radius } = BG;
  const qx = Math.max(Math.abs(x - (x0 + size / 2)) - (size / 2 - radius), 0);
  const qy = Math.max(Math.abs(y - (y0 + size / 2)) - (size / 2 - radius), 0);
  return Math.abs(x - (x0 + size / 2)) <= size / 2 && Math.abs(y - (y0 + size / 2)) <= size / 2 && qx * qx + qy * qy <= radius * radius;
}

function inTriangle(x: number, y: number): boolean {
  const s = TRIANGLE.map(([ax, ay], i) => {
    const [bx, by] = TRIANGLE[(i + 1) % 3] as readonly [number, number];
    return (bx - ax) * (y - ay) - (by - ay) * (x - ax);
  });
  return s.every((v) => v >= 0) || s.every((v) => v <= 0);
}

function white(x: number, y: number): boolean {
  const d = Math.hypot(x - RING.cx, y - RING.cy);
  if (Math.abs(d - RING.r) <= RING.width / 2) return true;
  if (x >= PORT.x && x <= PORT.x + PORT.width && y >= PORT.y && y <= PORT.y + PORT.height) return true;
  return inTriangle(x, y);
}

/** RGBA sem pré-multiplicação, linha a linha. */
function raster(size: number): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  const n = 4;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < n; sy++) {
        for (let sx = 0; sx < n; sx++) {
          const x = ((px + (sx + 0.5) / n) / size) * 100;
          const y = ((py + (sy + 0.5) / n) / size) * 100;
          if (!inRoundedSquare(x, y)) continue;
          const c = white(x, y) ? [255, 255, 255] : BG.color;
          r += c[0] as number;
          g += c[1] as number;
          b += c[2] as number;
          a++;
        }
      }
      const i = (py * size + px) * 4;
      if (a) {
        out[i] = Math.round(r / a);
        out[i + 1] = Math.round(g / a);
        out[i + 2] = Math.round(b / a);
        out[i + 3] = Math.round((a / (n * n)) * 255);
      }
    }
  }
  return out;
}

function png(size: number): Uint8Array {
  const rgba = raster(size);
  const rows = new Uint8Array(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) rows.set(rgba.subarray(y * size * 4, (y + 1) * size * 4), y * (size * 4 + 1) + 1);
  const chunk = (type: string, data: Uint8Array) => {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(data.length, 0);
    head.write(type, 4, 'latin1');
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
    return Buffer.concat([head, data, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', new Uint8Array())]);
}

/** ICO com imagens PNG (aceitas pelo Windows desde o Vista). */
function ico(sizes: readonly number[]): Uint8Array {
  const images = sizes.map(png);
  const head = Buffer.alloc(6 + 16 * sizes.length);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(sizes.length, 4);
  let offset = head.length;
  sizes.forEach((s, i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(s >= 256 ? 0 : s, e);
    head.writeUInt8(s >= 256 ? 0 : s, e + 1);
    head.writeUInt16LE(1, e + 4);
    head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE((images[i] as Uint8Array).length, e + 8);
    head.writeUInt32LE(offset, e + 12);
    offset += (images[i] as Uint8Array).length;
  });
  return Buffer.concat([head, ...images]);
}

const desktop = join(root, 'apps', 'desktop');
mkdirSync(join(desktop, 'build'), { recursive: true });
mkdirSync(join(desktop, 'public'), { recursive: true });
writeFileSync(join(desktop, 'public', 'icone.svg'), svg);
writeFileSync(join(desktop, 'build', 'icon.ico'), ico([16, 24, 32, 48, 64, 128, 256]));
writeFileSync(join(desktop, 'build', 'icon.png'), png(512));
console.log('ícone gravado em apps/desktop/build/ e apps/desktop/public/');
