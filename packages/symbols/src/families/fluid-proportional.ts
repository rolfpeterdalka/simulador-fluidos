/**
 * Válvulas contínuas (proporcionais) pneumáticas, ISO 1219-1: caixas de posição entre duas linhas
 * paralelas (posições intermediárias infinitas) e solenoide proporcional (14.15, D125).
 */
import { Sym } from '../draw.ts';
import { blocked, dot, pilotLine, spring } from '../iso1219.ts';
import type { SymbolRegistry } from '../registry.ts';
import { M, type SymbolDef } from '../types.ts';
import { port } from './fluid-kit.ts';

const W = 4 * M;
const TOP = M;
const BOTTOM = 5 * M;

/** Seta de passagem de (x1, y1) para (x2, y2) dentro de uma caixa. */
function passage(s: Sym, x1: number, y1: number, x2: number, y2: number): void {
  s.line(x1, y1, x2, y2, { end: 'arrow' });
}

/**
 * 5/3 proporcional com centro fechado: caixa da esquerda (x > 0) 1→2 e 4→5, centro tudo bloqueado,
 * caixa da direita (x < 0) 1→4 e 2→3. Em cima 4 e 2, embaixo 5, 1 e 3.
 */
function proportional53(): SymbolDef {
  const s = new Sym(18 * M, 6 * M);
  const center = 7 * M;
  for (const [name, x, y, dir, des] of [
    ['C4', center + M, TOP, 'n', '4'],
    ['C2', center + 3 * M, TOP, 'n', '2'],
    ['C5', center + M, BOTTOM, 's', '5'],
    ['C1', center + 2 * M, BOTTOM, 's', '1'],
    ['C3', center + 3 * M, BOTTOM, 's', '3'],
  ] as const) {
    port(s, 'pneumatic', name, x, y, dir, des);
  }
  // Linhas paralelas da válvula contínua.
  s.line(3 * M, TOP - 2, 15 * M, TOP - 2, { width: 0.6 });
  s.line(3 * M, BOTTOM + 2, 15 * M, BOTTOM + 2, { width: 0.6 });
  // Solenoide proporcional (seta inclinada) com a eletrônica de posição; mola de centragem.
  s.rect(M, 2 * M, 2 * M, 2 * M);
  s.line(M, 4 * M, 3 * M, 2 * M);
  s.line(1.2 * M, 2.4 * M, 2.8 * M, 3.6 * M, { end: 'arrow', width: 0.7 });
  s.label('S', 'prop-electric-label', M, 3 * M, 'w');
  spring(s, 15 * M, 2.2 * M, 2 * M, 1.6 * M);

  s.layer('Spool', { move: { x: { v: 'PIC_DV_x', k: W } } });
  const box = (x0: number) => s.rect(x0, TOP, W, BOTTOM - TOP);
  const [left, mid, right] = [3 * M, center, 11 * M];
  box(left);
  box(mid);
  box(right);
  passage(s, left + 2 * M, BOTTOM, left + 3 * M, TOP);
  passage(s, left + M, TOP, left + M, BOTTOM);
  blocked(s, left + 3 * M, BOTTOM, 'n');
  for (const [x, y, dir] of [
    [mid + M, TOP, 's'],
    [mid + 3 * M, TOP, 's'],
    [mid + M, BOTTOM, 'n'],
    [mid + 2 * M, BOTTOM, 'n'],
    [mid + 3 * M, BOTTOM, 'n'],
  ] as const) {
    blocked(s, x, y, dir);
  }
  passage(s, right + 2 * M, BOTTOM, right + M, TOP);
  passage(s, right + 3 * M, TOP, right + 3 * M, BOTTOM);
  blocked(s, right + M, BOTTOM, 'n');
  return s.done();
}

/**
 * Reguladora de pressão proporcional de três vias (D127): caixa única com a
 * passagem 1→2 e o alívio 2→3 entre as linhas da válvula contínua,
 * solenoide proporcional à esquerda (S por rótulo) e o retorno da pressão
 * de saída à direita; mostra a pressão ajustada.
 */
function proportionalRegulator(): SymbolDef {
  const s = new Sym(10 * M, 8 * M);
  const [x0, top, bottom] = [3 * M, 2 * M, 6 * M];
  s.rect(x0, top, W, bottom - top);
  s.line(x0, top - 2, x0 + W, top - 2, { width: 0.6 });
  s.line(x0, bottom + 2, x0 + W, bottom + 2, { width: 0.6 });
  // Saída 2 com a designação à esquerda: a direita fica para o retorno da pressão.
  s.line(5 * M, top, 5 * M, M);
  s.text(5 * M - 1.5, 1.5 * M, '2', 5, { align: 'right' });
  s.pin('C2', 'pneumatic', 5 * M, M, 'n', '2');
  port(s, 'pneumatic', 'C1', 4 * M, bottom, 's', '1');
  port(s, 'pneumatic', 'C3', 6 * M, bottom, 's', '3');
  passage(s, 4 * M, bottom, 4.6 * M, top + 3);
  s.line(4.6 * M, top + 3, 5 * M, top);
  passage(s, 5.2 * M, 3.5 * M, 6 * M, bottom);
  // Solenoide proporcional.
  s.rect(M, 3 * M, 2 * M, 2 * M);
  s.line(M, 5 * M, 3 * M, 3 * M);
  s.line(1.2 * M, 3.4 * M, 2.8 * M, 4.6 * M, { end: 'arrow', width: 0.7 });
  s.label('S', 'prop-electric-label', M, 4 * M, 'w');
  // Retorno da pressão de saída para o lado direito.
  dot(s, 5 * M, 1.5 * M);
  pilotLine(s, [5 * M, 1.5 * M, 8 * M, 1.5 * M, 8 * M, 4 * M, x0 + W, 4 * M]);
  s.display({ v: 'p_set', x: 8.2 * M, y: 6 * M, size: 4, scale: 1e-5, decimals: 2, suffix: ' bar', align: 'left' });
  return s.done();
}

export function registerFluidProportional(r: SymbolRegistry): void {
  r.register('Pneu.Proportional.MPYE', proportional53);
  r.register('Pneu.Proportional.PressureRegulator', proportionalRegulator);
}
