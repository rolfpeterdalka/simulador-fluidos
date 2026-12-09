/**
 * Saltos de linha (Aparência do projeto, 4.8): onde um trecho horizontal
 * cruza um trecho vertical de outra linha sem junção, o horizontal passa por
 * cima num meio círculo. Cruzamentos nas pontas dos trechos (junções,
 * cantos) não saltam.
 */
import type { Point } from '../geometry.ts';
import type { LineItem, Scene } from '../scene.ts';

/** Raio do salto, em unidades (0,75 mm). */
export const JUMP_R = 3;

/** Abscissas dos saltos de cada trecho horizontal: linha → índice do trecho → x crescentes no sentido do trecho. */
export type Jumps = ReadonlyMap<string, ReadonlyMap<number, readonly number[]>>;

const memo = new WeakMap<Scene, Jumps>();

export function lineJumps(scene: Scene): Jumps {
  const hit = memo.get(scene);
  if (hit) return hit;
  const lines = scene.items.filter((i): i is LineItem => i.kind === 'line' && !scene.hidden.has(i.ident));
  const verticals: { ident: string; x: number; y0: number; y1: number }[] = [];
  for (const l of lines)
    for (let i = 1; i < l.points.length; i++) {
      const a = l.points[i - 1] as Point;
      const b = l.points[i] as Point;
      if (a.x === b.x && a.y !== b.y) verticals.push({ ident: l.ident, x: a.x, y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) });
    }
  const out = new Map<string, Map<number, number[]>>();
  for (const l of lines)
    for (let i = 1; i < l.points.length; i++) {
      const a = l.points[i - 1] as Point;
      const b = l.points[i] as Point;
      if (a.y !== b.y || a.x === b.x) continue;
      const x0 = Math.min(a.x, b.x) + JUMP_R;
      const x1 = Math.max(a.x, b.x) - JUMP_R;
      const xs = verticals.filter((v) => v.ident !== l.ident && v.x > x0 && v.x < x1 && v.y0 + JUMP_R < a.y && v.y1 - JUMP_R > a.y).map((v) => v.x);
      if (!xs.length) continue;
      const sorted = [...new Set(xs)].sort((p, q) => (b.x > a.x ? p - q : q - p));
      // Saltos que se sobrepõem viram um só.
      const kept = sorted.filter((x, j) => j === 0 || Math.abs(x - (sorted[j - 1] as number)) >= 2 * JUMP_R);
      let m = out.get(l.ident);
      if (!m) out.set(l.ident, (m = new Map()));
      m.set(i, kept);
    }
  memo.set(scene, out);
  return out;
}

/** Traça a polilinha com os saltos dados (o chamador faz `beginPath` e `stroke`). */
export function traceWithJumps(g: CanvasRenderingContext2D, points: readonly Point[], jumps: ReadonlyMap<number, readonly number[]> | undefined): void {
  const p0 = points[0] as Point;
  g.moveTo(p0.x, p0.y);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] as Point;
    const b = points[i] as Point;
    const xs = jumps?.get(i);
    if (xs) {
      const dir = b.x > a.x ? 1 : -1;
      for (const x of xs) {
        g.lineTo(x - dir * JUMP_R, a.y);
        // Meio círculo por cima (y menor).
        g.arc(x, a.y, JUMP_R, dir > 0 ? Math.PI : 0, dir > 0 ? 0 : Math.PI, dir < 0);
      }
    }
    g.lineTo(b.x, b.y);
  }
}
