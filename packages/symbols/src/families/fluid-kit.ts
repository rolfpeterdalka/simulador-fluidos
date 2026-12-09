/** Auxiliares comuns aos símbolos pneumáticos e hidráulicos. */
import { Sym } from '../draw.ts';
import { M, type Direction } from '../types.ts';

export type FluidDomain = 'pneumatic' | 'hydraulic';

export const domainOf = (classId: string): FluidDomain => (classId.startsWith('Hyd.') ? 'hydraulic' : 'pneumatic');

/** Triângulo cheio na hidráulica, vazado na pneumática (ISO 1219-1). */
export const solid = (d: FluidDomain): boolean => d === 'hydraulic';

export const TEXT = 5;

const STEP: Record<Direction, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

/**
 * Conector com traço de 1 M a partir da borda (x, y) no sentido `dir`;
 * a designação fica ao lado do traço.
 */
export function port(s: Sym, d: FluidDomain, name: string, x: number, y: number, dir: Direction, designation?: string, len = M): void {
  const [dx, dy] = STEP[dir];
  const cx = x + dx * len;
  const cy = y + dy * len;
  s.line(x, y, cx, cy);
  if (designation) {
    if (dx === 0) s.text(x + 1.5, (y + cy) / 2, designation, TEXT, { align: 'left' });
    else s.text((x + cx) / 2, y - 3, designation, TEXT);
  }
  s.pin(name, d, cx, cy, dir, designation);
}

/** Componente em linha, vertical: entrada embaixo, saída em cima, corpo entre 1 M e h − 1 M. */
export function inline(
  d: FluidDomain,
  inlet: string,
  outlet: string,
  draw: (s: Sym, cx: number) => void,
  opts: { w?: number; h?: number; dIn?: string; dOut?: string; cx?: number } = {},
): Sym {
  const w = opts.w ?? 4 * M;
  const h = opts.h ?? 6 * M;
  const cx = opts.cx ?? w / 2;
  const s = new Sym(w, h);
  port(s, d, inlet, cx, h - M, 's', opts.dIn);
  port(s, d, outlet, cx, M, 'n', opts.dOut);
  draw(s, cx);
  return s;
}
