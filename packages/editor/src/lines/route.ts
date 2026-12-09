/**
 * Roteador de linhas ortogonais (5.2, RECOMENDADO): gera caminhos em linha
 * reta, em L e em Z (o Z também dá a volta pelo lado de fora, em U), com ou
 * sem um trecho inicial de M saindo do conector no sentido dele, e escolhe o
 * de menor custo: atravessar símbolos ou correr por cima de outra linha custa
 * muito, sair ou chegar pelo lado errado custa, cada dobra e cada passo de
 * comprimento custam pouco.
 */
import type { Direction } from '@sf/symbols';
import { boundsOf, inflate, intersects, type Point, type Rect, rectFrom, snap } from '../geometry.ts';
import { directionOf, length, simplify, VECTOR } from './polyline.ts';

export interface RouteEnd {
  at: Point;
  /** Sentido em que a linha sai do conector; ausente nas derivações e pontos livres. */
  dir?: Direction;
  /** Sentido proibido (voltar por cima do segmento anterior, num vértice clicado). */
  avoid?: Direction;
}

const CROSS = 1000;
const OVERLAP = 500;
const BACKWARDS = 300;
const SIDEWAYS = 30;
const BEND = 10;

export const OPPOSITE: Record<Direction, Direction> = { n: 's', s: 'n', e: 'w', w: 'e' };

/** O segmento passa pelo interior do retângulo (as bordas não contam). */
export function crosses(a: Point, b: Point, r: Rect): boolean {
  const e = 1e-6;
  const x0 = r.x + e;
  const x1 = r.x + r.w - e;
  const y0 = r.y + e;
  const y1 = r.y + r.h - e;
  if (x1 <= x0 || y1 <= y0) return false;
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const sides: [number, number][] = [
    [-dx, a.x - x0],
    [dx, x1 - a.x],
    [-dy, a.y - y0],
    [dy, y1 - a.y],
  ];
  for (const [p, q] of sides) {
    if (p === 0) {
      if (q <= 0) return false;
      continue;
    }
    const t = q / p;
    if (p < 0) {
      if (t > t1) return false;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return false;
      if (t < t1) t1 = t;
    }
  }
  return t1 - t0 > 1e-9;
}

type Segment = readonly [Point, Point];

/** Dois segmentos na mesma reta horizontal ou vertical que se sobrepõem por um trecho. */
export function overlaps(a: Point, b: Point, p: Point, q: Point): boolean {
  const e = 1e-6;
  const span = (u0: number, u1: number, v0: number, v1: number) => Math.min(Math.max(u0, u1), Math.max(v0, v1)) - Math.max(Math.min(u0, u1), Math.min(v0, v1)) > e;
  if (Math.abs(a.y - b.y) < e && Math.abs(p.y - q.y) < e && Math.abs(a.y - p.y) < e) return span(a.x, b.x, p.x, q.x);
  if (Math.abs(a.x - b.x) < e && Math.abs(p.x - q.x) < e && Math.abs(a.x - p.x) < e) return span(a.y, b.y, p.y, q.y);
  return false;
}

function sideCost(actual: Direction | undefined, e: RouteEnd): number {
  if (!actual) return 0;
  if (actual === e.avoid) return BACKWARDS;
  if (!e.dir || actual === e.dir) return 0;
  return actual === OPPOSITE[e.dir] ? BACKWARDS : SIDEWAYS;
}

/** Custo de um caminho (menor é melhor). */
export function routeCost(path: readonly Point[], a: RouteEnd, b: RouteEnd, obstacles: readonly Rect[], grid: number, segments: readonly Segment[] = []): number {
  let cost = 0;
  for (let i = 0; i + 1 < path.length; i++) {
    const [p, q] = [path[i] as Point, path[i + 1] as Point];
    for (const r of obstacles) if (crosses(p, q, r)) cost += CROSS;
    for (const [u, v] of segments) if (overlaps(p, q, u, v)) cost += OVERLAP;
  }
  const n = path.length - 1;
  if (n >= 1) {
    cost += sideCost(directionOf(path[0] as Point, path[1] as Point), a);
    cost += sideCost(directionOf(path[n] as Point, path[n - 1] as Point), b);
  }
  return cost + Math.max(0, n - 1) * BEND + length(path) / grid;
}

function stubOf(e: RouteEnd, grid: number): Point | undefined {
  if (!e.dir) return undefined;
  const v = VECTOR[e.dir];
  return { x: e.at.x + v.x * grid, y: e.at.y + v.y * grid };
}

/** Linha ortogonal de a até b, desviando dos retângulos e sem correr por cima das linhas dadas, sempre que possível. */
export function route(a: RouteEnd, b: RouteEnd, obstacles: readonly Rect[], grid: number, lines: readonly (readonly Point[])[] = []): Point[] {
  const sa = stubOf(a, grid);
  const sb = stubOf(b, grid);
  const region = inflate(rectFrom(a.at, b.at), 4 * grid);
  const near = obstacles.filter((r) => intersects(r, region));
  const segments: Segment[] = [];
  for (const l of lines) {
    const r = boundsOf(l);
    if (!r || !intersects(r, region)) continue;
    for (let i = 0; i + 1 < l.length; i++) segments.push([l[i] as Point, l[i + 1] as Point]);
  }
  const xs = new Set<number>([snap((a.at.x + b.at.x) / 2, grid)]);
  const ys = new Set<number>([snap((a.at.y + b.at.y) / 2, grid)]);
  for (const p of [a.at, b.at, sa, sb]) {
    if (!p) continue;
    xs.add(p.x);
    ys.add(p.y);
  }
  for (const r of near) {
    xs.add(snap(r.x, grid) - grid).add(snap(r.x + r.w, grid) + grid);
    ys.add(snap(r.y, grid) - grid).add(snap(r.y + r.h, grid) + grid);
  }
  const heads: Point[][] = sa ? [[a.at], [a.at, sa]] : [[a.at]];
  const tails: Point[][] = sb ? [[b.at], [sb, b.at]] : [[b.at]];
  let best: Point[] = [a.at, b.at];
  let bestCost = Infinity;
  const consider = (path: Point[]) => {
    const p = simplify(path);
    const cost = routeCost(p, a, b, near, grid, segments);
    if (cost < bestCost) {
      best = p;
      bestCost = cost;
    }
  };
  for (const head of heads) {
    for (const tail of tails) {
      const p = head[head.length - 1] as Point;
      const q = tail[0] as Point;
      const mids: Point[][] = [[], [{ x: q.x, y: p.y }], [{ x: p.x, y: q.y }]];
      for (const x of xs) mids.push([{ x, y: p.y }, { x, y: q.y }]);
      for (const y of ys) mids.push([{ x: p.x, y }, { x: q.x, y }]);
      for (const mid of mids) {
        const path = [...head, ...mid, ...tail];
        if (path.every((v, i) => i === 0 || v.x === (path[i - 1] as Point).x || v.y === (path[i - 1] as Point).y)) consider(path);
      }
    }
  }
  return best;
}
