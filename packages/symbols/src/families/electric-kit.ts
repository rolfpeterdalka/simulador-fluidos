/**
 * Auxiliares dos símbolos elétricos (IEC 60617). Componentes de dois polos
 * em pé: 4 M × 6 M, polo de cima em (2 M, 0) e de baixo em (2 M, 6 M).
 * Variantes de diagrama em escada (ladder, NEMA) ficam deitadas: polos à
 * esquerda e à direita.
 */
import { Sym } from '../draw.ts';
import { M, type ConnectorType } from '../types.ts';

export const TEXT = 5;
export const ACTIVE = '#d00000';

/** Dois polos em pé: desenha os traços até o corpo (de `top` a `bottom`) e os conectores. */
export function upright(
  a: string,
  b: string,
  top: number,
  bottom: number,
  opts: { w?: number; h?: number; dA?: string; dB?: string; type?: ConnectorType } = {},
): Sym {
  const w = opts.w ?? 4 * M;
  const h = opts.h ?? 6 * M;
  const cx = 2 * M;
  const type = opts.type ?? 'electric';
  const s = new Sym(w, h);
  s.line(cx, 0, cx, top).line(cx, bottom, cx, h);
  s.pin(a, type, cx, 0, 'n', opts.dA).pin(b, type, cx, h, 's', opts.dB);
  if (opts.dA) s.text(cx - 1.5, 3, opts.dA, TEXT, { align: 'right' });
  if (opts.dB) s.text(cx - 1.5, h - 3, opts.dB, TEXT, { align: 'right' });
  return s;
}

/** Dois polos deitados (escada): polo esquerdo em (0, 2 M) e direito em (w, 2 M). */
export function lying(a: string, b: string, left: number, right: number, opts: { w?: number; h?: number; dA?: string; dB?: string } = {}): Sym {
  const w = opts.w ?? 6 * M;
  const h = opts.h ?? 4 * M;
  const cy = 2 * M;
  const s = new Sym(w, h);
  s.line(0, cy, left, cy).line(right, cy, w, cy);
  s.pin(a, 'electric', 0, cy, 'w', opts.dA).pin(b, 'electric', w, cy, 'e', opts.dB);
  if (opts.dA) s.text(3, cy - 3.5, opts.dA, TEXT);
  if (opts.dB) s.text(w - 3, cy - 3.5, opts.dB, TEXT);
  return s;
}

/** Lâmpada (IEC): círculo com X. */
export function lampX(s: Sym, cx: number, cy: number, r: number): void {
  s.circle(cx, cy, r);
  const q = r * 0.707;
  s.line(cx - q, cy - q, cx + q, cy + q).line(cx - q, cy + q, cx + q, cy - q);
}

/** Diodo: triângulo apontando para `dir` com barra na ponta. */
export function diode(s: Sym, cx: number, cy: number, size: number, filled = false): void {
  const h = size * 0.866;
  s.poly([cx - size / 2, cy - h / 2, cx + size / 2, cy - h / 2, cx, cy + h / 2], filled ? { fill: 'stroke' } : {});
  s.line(cx - size / 2, cy + h / 2, cx + size / 2, cy + h / 2);
}

/** Linha de comando mecânico tracejada (ligação entre acionamento e contato). */
export function linkage(s: Sym, x1: number, y: number, x2: number): void {
  s.line(x1, y, x2, y, { dash: 'dash', width: 0.7 });
}
