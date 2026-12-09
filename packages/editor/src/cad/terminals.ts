/**
 * Borne numa linha elétrica (6.6): o borne fica centrado no ponto clicado,
 * alinhado com o trecho (vertical sem giro, horizontal girado 90°), e a
 * linha é cortada em duas, uma até cada lado do borne.
 */
import { M } from '@sf/symbols';
import { type Point } from '../geometry.ts';
import { LinePlan, styleOf } from '../lines/plan.ts';
import { axisOf } from '../lines/polyline.ts';
import type { LineItem } from '../scene.ts';

/** Meio comprimento do borne: do centro a cada conector. */
export const TERMINAL_HALF = 2 * M;

/** Posição do borne no trecho `index` da linha, ou undefined se não cabe (trecho oblíquo ou curto demais). */
export function terminalPlace(line: LineItem, index: number, at: Point): { x1: number; y1: number; width: number; height: number; rotation?: number } | undefined {
  const a = line.points[index] as Point;
  const b = line.points[index + 1] as Point;
  const axis = axisOf(a, b);
  if (!axis) return undefined;
  const along = axis === 'h' ? [a.x, b.x, at.x] : [a.y, b.y, at.y];
  const [lo, hi] = [Math.min(along[0] as number, along[1] as number), Math.max(along[0] as number, along[1] as number)];
  const v = along[2] as number;
  if (v - TERMINAL_HALF < lo - 1e-6 || v + TERMINAL_HALF > hi + 1e-6) return undefined;
  return axis === 'v'
    ? { x1: at.x - M, y1: at.y - TERMINAL_HALF, width: 2 * M, height: 4 * M }
    : { x1: at.x - TERMINAL_HALF, y1: at.y - M, width: 4 * M, height: 2 * M, rotation: 90 };
}

/**
 * Corta a linha no trecho `index` entre as pontas do borne: o primeiro
 * pedaço vai da ponta con1 até o conector mais próximo dela, o segundo sai do
 * outro conector até a ponta con2.
 */
export function splitForTerminal(line: LineItem, index: number, ends: readonly { key: string; at: Point }[]): LinePlan {
  const plan = new LinePlan();
  const start = line.points[index] as Point;
  const [near, far] = [...ends].sort((p, q) => Math.hypot(p.at.x - start.x, p.at.y - start.y) - Math.hypot(q.at.x - start.x, q.at.y - start.y)) as [
    { key: string; at: Point },
    { key: string; at: Point },
  ];
  const keep = styleOf(line.object);
  plan.remove.add(line.ident);
  plan.add.push({ con1: line.ends[0], con2: near.key, points: [...line.points.slice(0, index + 1), near.at], keep });
  plan.add.push({ con1: far.key, con2: line.ends[1], points: [far.at, ...line.points.slice(index + 1)], keep });
  return plan;
}
