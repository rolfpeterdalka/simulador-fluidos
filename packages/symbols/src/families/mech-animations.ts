/**
 * Mecânica e animações (D136): inércia rotacional, acoplamento de dois
 * flanges, junta rígida linear (acoplada por rótulo, como a haste dos
 * cilindros) e os módulos de esteira vistos de cima, com a peça, as marcas
 * da correia, o desviador e os sensores acendendo.
 */
import { above, flag, Sym } from '../draw.ts';
import type { SymbolRegistry } from '../registry.ts';
import { M, type SymbolContext, type SymbolDef } from '../types.ts';
import { ACTIVE } from './electric-kit.ts';

const TINY = 3;
const LIT = { fill: 'rgba(208,0,0,0.3)', color: 'transparent' };

/** Eixo duplo horizontal de x1 a x2 na altura y. */
function shaft(s: Sym, x1: number, x2: number, y: number): void {
  s.line(x1, y - 1.2, x2, y - 1.2).line(x1, y + 1.2, x2, y + 1.2);
}

/** Seta curva pequena acima de (cx, y), no sentido horário (`cw`) ou anti-horário. */
function turn(s: Sym, cx: number, y: number, cw: boolean): void {
  const r = 0.6 * M;
  s.arc(cx, y, r, 30, 150);
  const a = ((cw ? 30 : 150) * Math.PI) / 180;
  const ex = cx + r * Math.cos(a);
  const ey = y - r * Math.sin(a);
  const d = cw ? 1 : -1;
  s.poly([ex + d * 1.5, ey + 2.5, ex - d * 2, ey + 0.5, ex + d * 1, ey - 1.5], { fill: 'stroke' });
}

/** Inércia: disco no eixo de A. */
function rotational(): SymbolDef {
  const s = new Sym(6 * M, 4 * M);
  shaft(s, 0, 2.5 * M, 2 * M);
  s.pin('A', 'rotational', 0, 2 * M, 'w', 'A');
  s.rect(2.5 * M, 0.4 * M, 1.2 * M, 3.2 * M);
  for (let k = 1; k < 4; k++) s.line(2.5 * M, 0.4 * M + 0.8 * M * k, 3.7 * M, 0.4 * M + 0.8 * M * (k - 1), { width: 0.5 });
  s.text(4.8 * M, 2 * M, 'J', 5, { bold: true });
  return s.done();
}

/** Acoplamento: dois flanges aparafusados; a seta de B segue ou inverte a de A. */
function flanges(c: SymbolContext): SymbolDef {
  const reverse = flag(c.params, 'reverseRotationDirection', true);
  const s = new Sym(8 * M, 4 * M);
  shaft(s, 0, 3.4 * M, 2 * M);
  shaft(s, 4.6 * M, 8 * M, 2 * M);
  s.pin('A', 'rotational', 0, 2 * M, 'w', 'A').pin('B', 'rotational', 8 * M, 2 * M, 'e', 'B');
  s.rect(3.4 * M, 0.8 * M, 0.5 * M, 2.4 * M).rect(4.1 * M, 0.8 * M, 0.5 * M, 2.4 * M);
  s.line(3.3 * M, 1.2 * M, 4.7 * M, 1.2 * M, { width: 0.7 }).line(3.3 * M, 2.8 * M, 4.7 * M, 2.8 * M, { width: 0.7 });
  turn(s, 1.5 * M, 1.2 * M, true);
  turn(s, 6.5 * M, 1.2 * M, !reverse);
  return s.done();
}

/** Junta rígida: barra entre os rótulos A e B; as setas mostram o sentido de B. */
function rigidJoint(c: SymbolContext): SymbolDef {
  const reverse = flag(c.params, 'reverseActingDirection', true);
  const s = new Sym(8 * M, 2 * M);
  s.line(0, M, 8 * M, M, { width: 2 });
  s.circle(0.4 * M, M, 2, { fill: 'stroke' }).circle(7.6 * M, M, 2, { fill: 'stroke' });
  s.label('A', 'mechanical', 0, M, 'w').label('B', 'mechanical', 8 * M, M, 'e');
  s.line(1.5 * M, 0.4 * M, 3 * M, 0.4 * M, { end: 'arrow', width: 0.7 });
  if (reverse) s.line(6.5 * M, 0.4 * M, 5 * M, 0.4 * M, { end: 'arrow', width: 0.7 });
  else s.line(5 * M, 0.4 * M, 6.5 * M, 0.4 * M, { end: 'arrow', width: 0.7 });
  return s.done();
}

// ---------------------------------------------------------------------------
// Esteiras: correia de x = 3 M a 17 M; a peça anda 13 M de 0 a 0,30 m.

const BELT_X = 3 * M;
const BELT_W = 14 * M;
const BELT_Y = 2 * M;
const BELT_H = 2 * M;
const PIECE = 1.2 * M;

/** Sensor difuso: caixa acesa por `v`, com o conector na ponta do terminal. */
function sensor(s: Sym, name: string, cx: number, y: number, pinY: number): void {
  s.when(`Lit${name}`, above(`${name}_on`, 0.5));
  s.rect(cx - 0.6 * M, y, 1.2 * M, M, LIT);
  s.on('StaticLayer');
  s.rect(cx - 0.6 * M, y, 1.2 * M, M);
  s.text(cx, y + 0.5 * M, name, 2.4);
  const edge = pinY < y ? y : y + M;
  s.line(cx, pinY, cx, edge).pin(name, 'electric', cx, pinY, pinY < y ? 'n' : 's', name);
}

function conveyor(separator: boolean): SymbolDef {
  const s = new Sym(18 * M, 8 * M);
  // Correia com os rolos nas pontas e as marcas andando com `PIC_X_B`.
  s.rect(BELT_X, BELT_Y, BELT_W, BELT_H);
  s.line(BELT_X + 0.4 * M, BELT_Y, BELT_X + 0.4 * M, BELT_Y + BELT_H, { width: 0.5 });
  s.line(BELT_X + BELT_W - 0.4 * M, BELT_Y, BELT_X + BELT_W - 0.4 * M, BELT_Y + BELT_H, { width: 0.5 });
  s.layer('Belt', { move: { x: { v: 'PIC_X_B', k: 2 * M } } });
  for (let k = 0; k < 7; k++) s.line(BELT_X + 2 * M * k, BELT_Y + 0.3 * M, BELT_X + 2 * M * k, BELT_Y + BELT_H - 0.3 * M, { width: 0.5 });
  s.on('StaticLayer');
  if (separator) {
    // Eixo de acionamento MRI no rolo da esquerda.
    s.line(0, 3 * M - 1.2, BELT_X, 3 * M - 1.2).line(0, 3 * M + 1.2, BELT_X, 3 * M + 1.2);
    s.pin('MRI', 'rotational', 0, 3 * M, 'w', 'MRI');
    // Calha do desviador, no meio da correia.
    s.path([9.3 * M, BELT_Y + BELT_H, 9.3 * M, 7 * M, 10.7 * M, 7 * M, 10.7 * M, BELT_Y + BELT_H]);
    // Desviador: paralelo à borda em repouso, atravessando a correia com MB.
    s.layer('Flap', { ref: { x: 11 * M, y: BELT_Y + 1 }, rotate: { v: 'PIC_PHI_SEP', k: -40 } });
    s.line(11 * M, BELT_Y + 1, 9 * M, BELT_Y + 1, { width: 2, color: ACTIVE });
    s.on('StaticLayer');
    s.circle(11 * M, BELT_Y + 1, 1.5, { fill: 'stroke' });
    // Ímã do desviador.
    s.rect(11.4 * M, 0.5 * M, 1.2 * M, M);
    s.line(12 * M, 0, 12 * M, 0.5 * M).pin('MB', 'electric', 12 * M, 0, 'n', 'MB');
    s.text(12 * M, M, 'MB', 2.4);
    s.line(11.4 * M, M, 11 * M, BELT_Y, { dash: 'dash', width: 0.7 });
    sensor(s, 'BG3', 12 * M, 5.8 * M, 8 * M);
  } else {
    // Motor próprio no rolo da esquerda, alimentado por QAI.
    s.circle(2 * M, 3 * M, 0.9 * M);
    s.text(2 * M, 3 * M, 'M', 4, { bold: true });
    s.line(2 * M, 3.9 * M, 2 * M, 8 * M).pin('QAI', 'electric', 2 * M, 8 * M, 's', 'QAI');
  }
  sensor(s, 'BG1', 5 * M, 0.7 * M, 0);
  sensor(s, 'BG2', 16 * M, 0.7 * M, 0);
  // Peça: some com `PIC_X_WP` = −1; anda pela correia e desce a calha.
  s.when('Piece', above('PIC_X_WP', -0.5), {
    move: { x: { v: 'PIC_X_WP', k: 13 * M }, y: { v: 'PIC_Y_WP', k: 3 * M } },
  });
  s.rect(3.5 * M - PIECE / 2, BELT_Y + BELT_H / 2 - PIECE / 2, PIECE, PIECE, { fill: 'rgba(0,120,212,0.6)' });
  s.restValue('PIC_X_WP', -1);
  return s.done();
}

export function registerMechAnimations(r: SymbolRegistry): void {
  r.register('Mech.RotationalComponent', rotational);
  r.register('Mech.RotationalComponent2Flanges', flanges);
  r.register('Mech.Translational.Components.RigidJoint1D', rigidJoint);
  r.register('Animations.ConveyorModule', () => conveyor(true));
  r.register('Animations.ConveyorModule2', () => conveyor(false));
  r.register('Animations.ConveyorModule3', () => conveyor(false));
}
