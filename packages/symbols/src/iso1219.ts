/**
 * Elementos da simbologia fluídica (ISO 1219-1), desenhados do zero com o
 * construtor. Medidas em unidades; `M` = 6 unidades.
 */
import type { Sym } from './draw.ts';
import { M, type Direction, type Style } from './types.ts';

const DX: Record<Direction, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

export function step(dir: Direction, len: number): [number, number] {
  const [dx, dy] = DX[dir];
  return [dx * len, dy * len];
}

/** Triângulo com a ponta no sentido `dir`, centrado em (cx, cy). Cheio na hidráulica, vazado na pneumática. */
export function triangle(s: Sym, cx: number, cy: number, size: number, dir: Direction, filled: boolean): void {
  const h = size * 0.866;
  const [dx, dy] = DX[dir];
  const [px, py] = [-dy, dx];
  const tip = [cx + (dx * h) / 2, cy + (dy * h) / 2];
  const b1 = [cx - (dx * h) / 2 + (px * size) / 2, cy - (dy * h) / 2 + (py * size) / 2];
  const b2 = [cx - (dx * h) / 2 - (px * size) / 2, cy - (dy * h) / 2 - (py * size) / 2];
  s.poly([...tip, ...b1, ...b2], filled ? { fill: 'stroke' } : {});
}

/** Mola em zigue-zague no retângulo (x, y, w, h), ao longo de x (ou de y se `vertical`). */
export function spring(s: Sym, x: number, y: number, w: number, h: number, vertical = false, style: Style = {}): void {
  const pts: number[] = [];
  const n = 4;
  for (let i = 0; i <= 2 * n; i++) {
    const t = i / (2 * n);
    const side = i === 0 || i === 2 * n ? 0 : i % 2 === 1 ? -0.5 : 0.5;
    if (vertical) pts.push(x + w / 2 + side * w, y + t * h);
    else pts.push(x + t * w, y + h / 2 + side * h);
  }
  s.path(pts, style);
}

/** Via bloqueada dentro de uma caixa: traço a partir da borda e barra transversal. */
export function blocked(s: Sym, x: number, y: number, inward: Direction, len = 4, bar = 3): void {
  const [dx, dy] = step(inward, len);
  s.line(x, y, x + dx, y + dy);
  if (dx === 0) s.line(x - bar, y + dy, x + bar, y + dy);
  else s.line(x + dx, y - bar, x + dx, y + bar);
}

/** Restrição (estrangulamento): dois arcos simétricos em torno de uma linha vertical em cx. */
export function throttle(s: Sym, cx: number, cy: number, r = 5, gap = 1.2): void {
  const d = r + gap;
  s.arc(cx - d, cy, r, -60, 60);
  s.arc(cx + d, cy, r, 120, 240);
}

/** Seta inclinada de ajuste (elemento regulável) centrada em (cx, cy). */
export function adjustable(s: Sym, cx: number, cy: number, len = 2.5 * M): void {
  const h = len / 2;
  s.line(cx - h, cy + h, cx + h, cy - h, { end: 'arrow' });
}

/**
 * Retenção: esfera assentada num V. A passagem livre vai do vértice do V
 * para a esfera; `dir` é esse sentido.
 */
export function check(s: Sym, cx: number, cy: number, dir: Direction, r = 3): void {
  const [dx, dy] = DX[dir];
  const [px, py] = [-dy, dx];
  // Esfera um pouco à frente do centro; V atrás dela, abrindo para o sentido livre.
  s.circle(cx + dx * 1.5, cy + dy * 1.5, r);
  const apex = [cx - dx * 4.5, cy - dy * 4.5];
  const a1 = [cx + dx * 1.5 + px * (r + 2.5), cy + dy * 1.5 + py * (r + 2.5)];
  const a2 = [cx + dx * 1.5 - px * (r + 2.5), cy + dy * 1.5 - py * (r + 2.5)];
  s.path([...a1, ...apex, ...a2]);
}

/** Manômetro: círculo com ponteiro. A camada do ponteiro pode girar. */
export function gaugeDial(s: Sym, cx: number, cy: number, r: number): void {
  s.circle(cx, cy, r);
}

export function gaugeNeedle(s: Sym, cx: number, cy: number, r: number): void {
  s.line(cx - r * 0.55, cy + r * 0.55, cx + r * 0.7, cy - r * 0.7, { end: 'arrow' });
}

/** Filtro: losango com o elemento filtrante tracejado. */
export function filter(s: Sym, cx: number, cy: number, half: number): void {
  s.poly([cx, cy - half, cx + half, cy, cx, cy + half, cx - half, cy]);
  s.line(cx, cy - half, cx, cy + half, { dash: 'dash' });
}

/** Dreno: triângulo cheio no vértice inferior do losango. */
export function drain(s: Sym, cx: number, y: number, manual: boolean): void {
  s.line(cx, y, cx, y + 3);
  triangle(s, cx, y + 5, 4, 's', true);
  if (manual) s.line(cx - 4, y + 9, cx + 4, y + 9);
}

/** Linha de pilotagem (tracejada). */
export function pilotLine(s: Sym, points: number[]): void {
  s.path(points, { dash: 'dash' });
}

/** Tanque aberto (hidráulica): U com a boca para cima. */
export function tank(s: Sym, x: number, y: number, w: number, h: number): void {
  s.path([x, y, x, y + h, x + w, y + h, x + w, y]);
}

/** Seta curva de rotação em torno de (cx, cy). */
export function rotation(s: Sym, cx: number, cy: number, r: number, from = 200, to = 330): void {
  s.arc(cx, cy, r, from, to);
  const a = (to * Math.PI) / 180;
  const ex = cx + r * Math.cos(a);
  const ey = cy - r * Math.sin(a);
  // Ponta de seta tangente ao arco, no fim.
  const tx = -Math.sin(a);
  const ty = -Math.cos(a);
  const nx = -ty;
  const ny = tx;
  s.poly([ex + tx * 2.5, ey + ty * 2.5, ex - tx * 1.5 + nx * 2, ey - ty * 1.5 + ny * 2, ex - tx * 1.5 - nx * 2, ey - ty * 1.5 - ny * 2], {
    fill: 'stroke',
  });
}

/** Silenciador: retângulo estreito com faixas, na ponta de um conector. */
export function silencer(s: Sym, cx: number, y: number): void {
  s.rect(cx - 5, y, 10, 6);
  for (const x of [-2.5, 0, 2.5]) s.line(cx + x, y + 1, cx + x, y + 5, { width: 0.6 });
}

/** Cruz de conexão ou ponto de junção. */
export function dot(s: Sym, cx: number, cy: number, r = 1.5): void {
  s.circle(cx, cy, r, { fill: 'stroke' });
}

/**
 * Retenção numa linha vertical entre `yTop` e `yBottom`, com passagem livre
 * no sentido `dir`; a linha é interrompida pela esfera e pelo assento.
 */
export function checkLine(s: Sym, x: number, yTop: number, yBottom: number, dir: 'n' | 's', r = 3): void {
  const cy = (yTop + yBottom) / 2;
  const sg = dir === 'n' ? -1 : 1;
  const apex = cy - sg * 4.5;
  const far = cy + sg * (1.5 + r);
  if (dir === 'n') s.line(x, yBottom, x, apex).line(x, far, x, yTop);
  else s.line(x, yTop, x, apex).line(x, far, x, yBottom);
  check(s, x, cy, dir, r);
}
