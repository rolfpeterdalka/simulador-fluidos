/**
 * Atuadores hidráulicos especiais (ISO 1219-1, D133): cilindros de dupla
 * função, unidades de carga e intensificador de pressão.
 */
import { Sym } from '../draw.ts';
import { checkLine, pilotLine, spring, triangle } from '../iso1219.ts';
import type { SymbolRegistry } from '../registry.ts';
import { M, type SymbolDef } from '../types.ts';
import { port } from './fluid-kit.ts';

const TOP = M;
const H = 4 * M;
const CY = TOP + H / 2;
const PISTON = 3;
const WALL = 4;
const HYD = 'hydraulic';

/**
 * Cilindro de dupla função (D133): tubo com C1 atrás do êmbolo 1, C2 entre
 * os êmbolos e C3 na frente do êmbolo 2; drenos das gaxetas em cima. Hastes
 * por variante: 01 a do êmbolo 2 para a direita; 02 a de empurrar do êmbolo
 * 1; 03 a de empurrar e a da esquerda do êmbolo 1; 04 a da esquerda do
 * êmbolo 1 e a da direita do 2. Os êmbolos andam com PIC_x1 e PIC_x.
 */
function dualCylinder(variant: 1 | 2 | 3 | 4): SymbolDef {
  const x0 = 2 * M;
  const len = 14 * M;
  const width = x0 + len + 2 * M;
  const s = new Sym(width, TOP + H + 2 * M);
  s.rect(x0, TOP, len, H);
  s.label('M', 'mechanical', x0 + len, TOP, 'n');
  port(s, HYD, 'C1', x0 + M, TOP + H, 's', '1');
  port(s, HYD, 'C2', x0 + 7 * M, TOP + H, 's', '2');
  port(s, HYD, 'C3', x0 + 13 * M, TOP + H, 's', '3');
  if (variant >= 3) {
    port(s, HYD, 'TL', x0 + M, TOP, 'n', '4');
    port(s, HYD, 'TR', x0 + 13 * M, TOP, 'n', '5');
  } else {
    port(s, HYD, 'T', x0 + (variant === 1 ? 13 : 7) * M, TOP, 'n', '4');
  }
  const push = variant === 2 || variant === 3;
  const gap = push ? 1.5 * M : 1;
  const travel = len - 2 * WALL - 2 * PISTON - gap;
  const pl1 = x0 + WALL;
  const pl2 = pl1 + PISTON + gap;
  s.layer('Piston1', { move: { x: { v: 'PIC_x1', k: travel } } });
  s.restValue('PIC_x1', 0);
  s.rect(pl1, TOP + 0.5, PISTON, H - 1, { fill: 'stroke' });
  if (variant >= 3) s.rect(0, CY - 1.5, pl1, 3);
  if (push) s.rect(pl1 + PISTON, CY - 1, gap, 2);
  s.layer('Piston2', { move: { x: { v: 'PIC_x', k: travel } } });
  s.restValue('PIC_x', 0);
  s.rect(pl2, TOP + 0.5, PISTON, H - 1, { fill: 'stroke' });
  if (variant === 1 || variant === 4) s.rect(pl2 + PISTON, CY - 1.5, width - pl2 - PISTON, 3);
  return s.done();
}

/**
 * Ramo de válvula de alívio vertical em `x`, de `y0` (câmara) a `y1`: caixa
 * com a seta para baixo, mola à direita e pilotagem pela câmara.
 */
function reliefBranch(s: Sym, x: number, y0: number, y1: number): void {
  const top = y0 + M;
  const box = 2 * M;
  s.line(x, y0, x, top).line(x, top + box, x, y1);
  s.rect(x - 0.6 * M, top, 1.2 * M, box);
  s.line(x - 2, top + 2, x - 2, top + box - 2, { end: 'arrow' });
  spring(s, x + 0.6 * M, top + 0.5 * M, 0.8 * M, M);
  pilotLine(s, [x, y0 + 0.5 * M, x - 1.2 * M, y0 + 0.5 * M, x - 1.2 * M, top + 0.5 * M, x - 0.6 * M, top + 0.5 * M]);
}

/**
 * Unidade de carga (D133): cilindro de haste simples, A11 e A21 em cima nas
 * câmaras; A12 e A22 embaixo, direto nas câmaras (sem válvulas) ou por uma
 * retenção (enchimento) em paralelo com uma válvula de alívio (saída).
 */
function loadingUnit(valves: boolean): SymbolDef {
  const x0 = M;
  const len = 12 * M;
  const width = x0 + len + 2 * M;
  const y0 = TOP + H;
  const s = new Sym(width, y0 + (valves ? 6 : 1) * M);
  s.rect(x0, TOP, len, H);
  const chambers: [number, string, string, string, string][] = [
    [2 * M, 'A11', 'A12', '1', '2'],
    [12 * M, 'A21', 'A22', '3', '4'],
  ];
  for (const [cx, inner, outer, di, dout] of chambers) {
    port(s, HYD, inner, cx, TOP, 'n', di);
    if (!valves) {
      port(s, HYD, outer, cx, y0, 's', dout);
      continue;
    }
    const [ya, yb] = [y0 + M, y0 + 5 * M];
    s.line(cx, y0, cx, ya).line(cx - M, ya, cx + M, ya).line(cx - M, yb, cx + M, yb);
    checkLine(s, cx - M, ya, yb, 'n');
    reliefBranch(s, cx + M, ya, yb);
    port(s, HYD, outer, cx, yb, 's', dout);
  }
  const travel = len - 2 * WALL - PISTON;
  const pl = x0 + WALL;
  s.layer('Piston', { move: { x: { v: 'PIC_x', k: travel } } });
  s.restValue('PIC_x', 0);
  s.rect(pl, TOP + 0.5, PISTON, H - 1, { fill: 'stroke' });
  s.rect(pl + PISTON, CY - 1.5, width - pl - PISTON, 3);
  return s.done();
}

/**
 * Intensificador de pressão (D133): cilindro de baixa (IN atrás, R na
 * frente) ligado ao de alta (H); o êmbolo duplo anda com PIC_CYL_x e a
 * seta da saída mostra o sentido do ganho de pressão.
 */
function intensifier(): SymbolDef {
  const s = new Sym(14 * M, 7 * M);
  const [bx, bw, sx, sw] = [2 * M, 6 * M, 8 * M, 4 * M];
  const cy = 3 * M;
  s.rect(bx, M, bw, 4 * M);
  s.rect(sx, cy - M, sw, 2 * M);
  port(s, HYD, 'IN', bx, cy, 'w', '1');
  port(s, HYD, 'R', 7 * M, 5 * M, 's', '2');
  port(s, HYD, 'H', sx + sw, cy, 'e', '3');
  triangle(s, sx + sw - 4, cy - M - 4, 5, 'e', true);
  const travel = 2 * M;
  s.layer('Piston', { move: { x: { v: 'PIC_CYL_x', k: travel } } });
  s.restValue('PIC_CYL_x', 0);
  s.rect(bx + WALL, M + 0.5, PISTON, 4 * M - 1, { fill: 'stroke' });
  s.rect(bx + WALL + PISTON, cy - 0.6 * M, sx - bx - WALL - PISTON + 0.5 * M, 1.2 * M, { fill: 'stroke' });
  return s.done();
}

export function registerFluidHydActuators(r: SymbolRegistry): void {
  for (const n of [1, 2, 3, 4] as const) r.register(`Hyd.Actuator.DualFunctionCylinder0${n}`, () => dualCylinder(n));
  r.register('Hyd.Actuator.LoadingUnit_1', () => loadingUnit(true));
  r.register('Hyd.Actuator.LoadingUnit_2', () => loadingUnit(false));
  r.register('Hyd.Actuator.PressureIntensifier01', intensifier);
}
