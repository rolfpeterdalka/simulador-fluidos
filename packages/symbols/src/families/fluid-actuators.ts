/** Atuadores e válvulas direcionais configuráveis, vácuo e régua de distância (ruler.ts). */
import { cylinderSymbol } from '../cylinder.ts';
import { rulerSymbol } from '../ruler.ts';
import { Sym } from '../draw.ts';
import { check, rotation, silencer, triangle } from '../iso1219.ts';
import type { SymbolRegistry } from '../registry.ts';
import { M, type SymbolDef } from '../types.ts';
import { valveSymbol } from '../valve.ts';
import { domainOf, port, solid, type FluidDomain } from './fluid-kit.ts';

/** Motor de fluido: círculo com triângulos de entrada nos dois conectores, eixo e seta de rotação. */
function motor(d: FluidDomain, pulses = false): SymbolDef {
  const s = new Sym(7 * M, 6 * M);
  // Sensor óptico: pulsos por rótulo (D133).
  if (pulses) s.label('S', 'mechanical-label', M, M);
  const c = 3 * M;
  const r = 2 * M;
  s.circle(c, c, r);
  port(s, d, 'A', c, c + r, 's', d === 'hydraulic' ? 'A' : undefined);
  port(s, d, 'B', c, c - r, 'n', d === 'hydraulic' ? 'B' : undefined);
  triangle(s, c, c + r - 4, 6, 'n', solid(d));
  triangle(s, c, c - r + 4, 6, 's', solid(d));
  s.line(c + r, c - 1.5, c + r + M, c - 1.5).line(c + r, c + 1.5, c + r + M, c + 1.5);
  rotation(s, c + r + 3, c, 6, 120, 240);
  s.display({ v: 'rpm', x: c + r + 2, y: c + r + 3, size: 4, decimals: 0, suffix: ' 1/min', align: 'left' });
  return s.done();
}

/**
 * Atuador semi-rotativo: cúpula com as entradas A e B na base e um ponteiro
 * que gira de 150° (recuado) a 30° (girado); S1 e S2 ligam por rótulo nas
 * posições finais.
 */
function semiRotary(marks = 2, d: FluidDomain = 'pneumatic'): SymbolDef {
  const s = new Sym(6 * M, 6 * M);
  const [c, base, r] = [3 * M, 4 * M, 2.5 * M];
  s.arc(c, base, r, 0, 180);
  s.line(c - r, base, c + r, base);
  const hyd = d === 'hydraulic';
  port(s, d, 'A', M, base, 's', hyd ? 'A' : undefined, 2 * M);
  port(s, d, 'B', 5 * M, base, 's', hyd ? 'B' : undefined, 2 * M);
  triangle(s, M, base - 2.5, 4, 'n', hyd);
  triangle(s, 5 * M, base - 2.5, 4, 'n', hyd);
  s.label('S1', 'mechanical-label', M, M);
  s.label('S2', 'mechanical-label', 5 * M, M);
  // Variante 2: terceira marca no meio do curso (D127).
  if (marks > 2) s.label('S3', 'mechanical-label', 3 * M, 0.5 * M);
  s.circle(c, base, 1.5, { fill: 'stroke' });
  s.layer('Shaft', { ref: { x: c, y: base }, rotate: { v: 'PIC_x', k: 120 } });
  s.restValue('PIC_x', 0);
  const a = (150 * Math.PI) / 180;
  s.line(c, base, c + 2 * M * Math.cos(a), base - 2 * M * Math.sin(a), { width: 1.2, end: 'arrow' });
  return s.done();
}

/**
 * Motor pneumático com exaustão intermediária (D127): o motor de
 * fluido com a exaustão EX (3) à direita, o eixo à esquerda com a marca
 * que gira com PIC_phi e o sinal de pulsos S por rótulo.
 */
function midExhaustMotor(): SymbolDef {
  const s = new Sym(8 * M, 6 * M);
  const [cx, cy, r] = [4 * M, 3 * M, 2 * M];
  s.circle(cx, cy, r);
  port(s, 'pneumatic', 'A', cx, cy + r, 's', '1');
  port(s, 'pneumatic', 'B', cx, cy - r, 'n', '2');
  port(s, 'pneumatic', 'EX', cx + r, cy, 'e', '3', 2 * M);
  triangle(s, cx, cy + r - 4, 6, 'n', false);
  triangle(s, cx, cy - r + 4, 6, 's', false);
  s.line(cx - r, cy - 1.5, cx - r - M, cy - 1.5).line(cx - r, cy + 1.5, cx - r - M, cy + 1.5);
  rotation(s, cx - r - 3, cy, 6, -60, 60);
  s.label('S', 'mechanical-label', M, M);
  s.display({ v: 'rpm', x: cx + r + 2, y: cy + r + 3, size: 4, decimals: 0, suffix: ' 1/min', align: 'left' });
  s.layer('Shaft', { ref: { x: cx, y: cy }, rotate: { v: 'PIC_phi', k: 180 / Math.PI } });
  s.line(cx, cy, cx, cy - r + 5, { width: 1.2 });
  s.circle(cx, cy, 1.2, { fill: 'stroke' });
  return s.done();
}

/** Camisa dos atuadores de êmbolos em série e do telescópico: 4 M de altura a partir de 1 M. */
const TUBE_TOP = M;
const TUBE_H = 4 * M;
const TUBE_CY = TUBE_TOP + TUBE_H / 2;
const PISTON = 3;
const WALL_GAP = 4;

/**
 * Êmbolos em série num tubo (D127, Modelo proposto): conectores embaixo a
 * cada 4 M, do primeiro (atrás) ao último (na frente), batentes entre eles;
 * cada êmbolo anda com o seu PIC no curso total e o último leva a haste.
 */
function pistonChain(ports: string[], pics: string[]): SymbolDef {
  const n = pics.length;
  const len = (4 * (ports.length - 1) + 2) * M;
  const s = new Sym(len + M, TUBE_H + 2 * M);
  s.rect(0, TUBE_TOP, len, TUBE_H);
  s.label('M', 'mechanical', 0, TUBE_TOP, 'n');
  ports.forEach((name, k) => port(s, 'pneumatic', name, M + 4 * k * M, TUBE_TOP + TUBE_H, 's'));
  // Batentes intermediários: ressaltos nas paredes entre os conectores.
  for (let k = 1; k < ports.length - 1; k++) {
    const x = M + 4 * k * M - 2 * M;
    s.poly([x, TUBE_TOP, x + 3, TUBE_TOP, x + 3, TUBE_TOP + 3]).poly([x, TUBE_TOP + TUBE_H, x + 3, TUBE_TOP + TUBE_H, x + 3, TUBE_TOP + TUBE_H - 3]);
  }
  const travel = len - 2 * WALL_GAP - n * PISTON - (n - 1);
  pics.forEach((v, k) => {
    s.layer(`Piston${k + 1}`, { move: { x: { v, k: travel } } });
    s.restValue(v, 0);
    const pl = WALL_GAP + k * (PISTON + 1);
    s.rect(pl, TUBE_TOP + 0.5, PISTON, TUBE_H - 1, { fill: 'stroke' });
    if (k === n - 1) s.rect(pl + PISTON, TUBE_CY - 1.5, len + M - pl - PISTON, 3);
  });
  return s.done();
}

/**
 * Cilindro telescópico de dois estágios (D127): camisa de 12 M, estágio 1
 * (haste oca) com PIC_x1 em meio curso do desenho e estágio 2 com PIC_x2 no
 * curso total.
 */
function telescopic(): SymbolDef {
  const len = 12 * M;
  const s = new Sym(len + 2 * M, TUBE_H + 2 * M);
  s.rect(0, TUBE_TOP, len, TUBE_H);
  s.label('M', 'mechanical', 0, TUBE_TOP, 'n');
  port(s, 'pneumatic', 'A', M, TUBE_TOP + TUBE_H, 's');
  port(s, 'pneumatic', 'B', len - M, TUBE_TOP + TUBE_H, 's');
  const travel = len - 2 * WALL_GAP - PISTON;
  const pl = WALL_GAP;
  s.layer('Stage1', { move: { x: { v: 'PIC_x1', k: travel / 2 } } });
  s.restValue('PIC_x1', 0);
  s.rect(pl, TUBE_TOP + 0.5, PISTON, TUBE_H - 1, { fill: 'stroke' });
  s.rect(pl + PISTON, TUBE_CY - 5, len + M - pl - PISTON, 10);
  s.layer('Stage2', { move: { x: { v: 'PIC_x2', k: travel } } });
  s.restValue('PIC_x2', 0);
  s.rect(pl + PISTON + 1, TUBE_CY - 4, 2, 8, { fill: 'stroke' });
  s.rect(pl + PISTON + 3, TUBE_CY - 1.5, len + 2 * M - pl - PISTON - 3, 3);
  return s.done();
}

/** Tramas do músculo: losangos entre x0 e x1, de altura 2 M em torno de `cy`. */
function muscleBody(s: Sym, x0: number, x1: number, cy: number): void {
  s.rect(x0, cy - M, x1 - x0, 2 * M);
  const pts: number[] = [];
  for (let x = x0, up = true; x <= x1 + 0.01; x += M / 2, up = !up) pts.push(x, up ? cy - M : cy + M);
  s.path(pts, { width: 0.6 });
  const back: number[] = [];
  for (let x = x0, up = false; x <= x1 + 0.01; x += M / 2, up = !up) back.push(x, up ? cy - M : cy + M);
  s.path(back, { width: 0.6 });
}

/** Cilindro de dupla ação com a haste para a esquerda até `rodTip`; êmbolo na camada da barra. */
function couplingCylinder(s: Sym, x0: number, top: number, a: string, b: string): void {
  const h = 3 * M;
  s.rect(x0, top, 9 * M, h);
  port(s, 'pneumatic', b, x0 + M, top + h, 's');
  port(s, 'pneumatic', a, x0 + 8 * M, top + h, 's');
}

/**
 * Músculo pneumático (D127): tubo trançado preso à parede da esquerda que
 * encurta até 25 % com PIC_x (o desenho usa os 25 % do comprimento); com
 * cilindros, a barra de acoplamento à direita liga a ponta do músculo às
 * hastes, e os êmbolos andam com ela (PIC_COUP_x). S1..S6 por rótulo.
 */
function muscle(cylinders: 0 | 1 | 2): SymbolDef {
  const body = 10 * M;
  const x0 = 2 * M;
  const x1 = x0 + body;
  const shrink = -0.25 * body;
  if (cylinders === 0) {
    const s = new Sym(15 * M, 5 * M);
    const cy = 2 * M;
    s.line(M, cy - 1.5 * M, M, cy + 1.5 * M, { width: 1.2 });
    s.line(M, cy, x0, cy);
    port(s, 'pneumatic', 'A', x0, cy + M, 's', undefined, 2 * M);
    for (let k = 1; k <= 6; k++) s.label(`S${k}`, 'mechanical-label', x0 + (k + 1) * M, 0);
    s.layer('Muscle', { ref: { x: x0, y: cy }, scale: { x: { v: 'PIC_x', k: -0.25 } } });
    s.restValue('PIC_x', 0);
    muscleBody(s, x0, x1, cy);
    s.layer('End', { move: { x: { v: 'PIC_x', k: shrink } } });
    s.rect(x1, cy - 1.2 * M, 3, 2.4 * M, { fill: 'stroke' });
    s.line(x1 + 3, cy, x1 + 2 * M, cy).circle(x1 + 2 * M + 3, cy, 3);
    return s.done();
  }
  const s = new Sym(25 * M, cylinders === 2 ? 15 * M : 10 * M);
  const cy = 7 * M;
  s.line(M, cy - 1.5 * M, M, cy + 1.5 * M, { width: 1.2 });
  s.line(M, cy, x0, cy);
  port(s, 'pneumatic', 'AM', x0, cy + M, 's', undefined, 2 * M);
  for (let k = 1; k <= 6; k++) s.label(`S${k}`, 'mechanical-label', x0 + (k + 1) * M, cy - 1.5 * M);
  couplingCylinder(s, 15 * M, M, 'AC', 'BC');
  if (cylinders === 2) couplingCylinder(s, 15 * M, 10 * M, 'AC2', 'BC2');
  s.layer('Muscle', { ref: { x: x0, y: cy }, scale: { x: { v: 'PIC_MUS_x', k: -0.25 } } });
  s.restValue('PIC_MUS_x', 0);
  muscleBody(s, x0, x1, cy);
  s.layer('Coupling', { move: { x: { v: 'PIC_COUP_x', k: shrink } } });
  s.restValue('PIC_COUP_x', 0);
  const barBottom = cylinders === 2 ? 11.5 * M : cy + M;
  s.rect(x1, 2.5 * M - 2, 3, barBottom - 2.5 * M + 4, { fill: 'stroke' });
  for (const rowCy of cylinders === 2 ? [2.5 * M, 11.5 * M] : [2.5 * M]) {
    s.rect(x1 + 3, rowCy - 1.5, 7 * M - 3, 3);
    s.rect(x1 + 7 * M, rowCy - 1.5 * M + 0.5, PISTON, 3 * M - 1, { fill: 'stroke' });
  }
  return s.done();
}

/** Gerador de vácuo (ejetor): C1 alimentação, C2 vácuo, escape com silenciador. */
/** Ejetor; `pulse`: com expulsor (reservatório que descarrega pelo conector de vácuo, D124). */
function ejector(pulse = false): SymbolDef {
  const s = new Sym(9 * M, 5 * M);
  const cy = 2 * M;
  s.rect(M, M, 6 * M, 2 * M);
  s.path([2 * M, cy, 3.5 * M, cy - 3, 3.5 * M, cy + 3, 2 * M, cy]);
  s.line(M, cy, 2 * M, cy);
  s.path([4 * M, cy - 3, 6 * M, cy - 5]).path([4 * M, cy + 3, 6 * M, cy + 5]);
  port(s, 'pneumatic', 'C1', M, cy, 'w', '1', M);
  port(s, 'pneumatic', 'C2', 4 * M, 3 * M, 's', '2', M);
  s.line(7 * M, cy, 7 * M + 3, cy);

  silencer(s, 7 * M + 6, cy - 3);
  if (pulse) {
    const ry = 3.5 * M;
    s.line(4 * M, ry, 5.5 * M, ry);
    check(s, 4.8 * M, ry, 'w', 2.5);
    s.circle(6.5 * M, ry, 0.7 * M);
    s.when('Pulse', { v: 'PIC_x', op: '>', value: 0.5 });
    s.line(5.8 * M, ry + 4, 4.3 * M, ry + 4, { end: 'arrow', color: '#0060ff', width: 0.8 });
  }
  return s.done();
}

/** Ventosa: campânula invertida com o conector em cima; `part`: mostra a peça presa. */
function suctionCup(part = true): SymbolDef {
  const s = new Sym(6 * M, 4 * M);
  s.pin('A', 'pneumatic', 3 * M, 0, 'n');
  s.line(3 * M, 0, 3 * M, M);
  s.path([2 * M, M, 4 * M, M, 5 * M, 3 * M, M, 3 * M, 2 * M, M]);
  if (part) {
    s.when('Part', { v: 'PIC_x2', op: '>', value: 0.5 });
    s.rect(0.5 * M, 3 * M, 5 * M, 0.8 * M, { fill: '#c0c0c0' });
  }
  return s.done();
}

export function registerFluidActuators(r: SymbolRegistry): void {
  r.register(['Pneu.Actuator.CYL_CONF', 'Hyd.Actuator.CYL_CONF'], (c) => cylinderSymbol(c.classId, c.params, c.config));
  const valves = ['TwoPins', 'ThreePins', 'FourPins', 'FivePins', 'SixPins', 'SevenPins', 'EightPins'];
  r.register(
    [...valves.filter((v) => v !== 'SevenPins').map((v) => `Pneu.DirectionalValve.${v}`), ...valves.map((v) => `Hyd.DirectionalValve.${v}`)],
    (c) => valveSymbol(c.classId, c.config),
  );
  r.register(['Pneu.Actuator.RotaryMotor', 'Pneu.Actuator.RotaryMotorFS4', 'Hyd.Actuator.RotaryMotor', 'Hyd.Actuator.RotaryMotorFS4'], (c) => motor(domainOf(c.classId)));
  r.register('Pneu.Actuator.SemiRotaryMotor', () => semiRotary());
  r.register('Hyd.Actuator.SemiRotaryMotor', () => semiRotary(2, 'hydraulic'));
  r.register('Hyd.Actuator.MotorWithOpticalSensor', () => motor('hydraulic', true));
  r.register('Pneu.Actuator.SemiRotaryMotor2', () => semiRotary(3));
  r.register('Pneu.Actuator.MotorWithMidExhaust', () => midExhaustMotor());
  for (let n = 2; n <= 5; n++) {
    const ports = Array.from({ length: n + 1 }, (_, k) => `P${k + 1}`);
    r.register(`Pneu.Actuator.MPositionCylinder${n}x`, () => pistonChain(ports, Array.from({ length: n }, (_, k) => `PIC_x${k + 1}`)));
  }
  r.register(['Pneu.Actuator.MultiPositionCylinder', 'Pneu.Actuator.MultiPositionCylinderFS4'], () => pistonChain(['C1', 'C2', 'C3'], ['PIC_x1', 'PIC_x']));
  r.register('Pneu.Actuator.TelescopicCylinder2Stages', () => telescopic());
  r.register('Pneu.Actuator.FluidicMuscle1', () => muscle(0));
  r.register('Pneu.Actuator.FluidicMuscle2', () => muscle(1));
  r.register('Pneu.Actuator.FluidicMuscle3', () => muscle(2));
  r.register(['Pneu.Vacuum.VacuumGenerator_05H', 'Pneu.Vacuum.VacuumGenerator_05L'], () => ejector());
  r.register('Pneu.Vacuum.VacuumSuctionCup', () => suctionCup());
  r.register('Pneu.Vacuum.VacuumSuctionCupFS4', () => suctionCup(false));
  r.register('Pneu.Vacuum.VacuumGeneratorEjectorPulseValve', () => ejector(true));
  r.register('Mech.FS3.DistanceRule', () => rulerSymbol());
}
