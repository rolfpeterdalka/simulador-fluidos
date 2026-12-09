/**
 * Válvulas hidráulicas fora do núcleo mínimo (ISO 1219-1, D131):
 * compensadoras, cartuchos, contrabalanço, prioritária LS, alívios
 * especiais, retenções geminadas e com dreno, alternadora, simultaneidade,
 * válvula de descarga e divisoras de fluxo.
 */
import { STATIC, Sym } from '../draw.ts';
import { adjustable, blocked, check, checkLine, pilotLine, spring, triangle } from '../iso1219.ts';
import type { SymbolRegistry } from '../registry.ts';
import { M, type SymbolDef } from '../types.ts';
import { port } from './fluid-kit.ts';
import { logicValve, pressureValve } from './fluid-valves.ts';

const H = 'hydraulic';
const FRAME = { dash: 'dash', width: 0.6 } as const;

/**
 * Válvula cartucho (X em cima, A embaixo, B ao lado): assento entre A e B e
 * cone com mola, que sobe com PIC_x. Na de fechamento a mola fica embaixo do
 * cone (normalmente aberta); nas de abertura, a marca da relação de áreas.
 */
function cartridge(closer: boolean, ratio: string): SymbolDef {
  const s = new Sym(6 * M, 8 * M);
  s.rect(M, 2 * M, 4 * M, 4 * M);
  port(s, H, 'X', 3 * M, 2 * M, 'n', 'X', 2 * M);
  port(s, H, 'A', 3 * M, 6 * M, 's', 'A', 2 * M);
  port(s, H, 'B', 5 * M, 4 * M, 'e', 'B', M);
  const seat = 4.7 * M;
  s.line(3 * M, 6 * M, 3 * M, seat + 2);
  s.line(M, seat, 2.4 * M, seat).line(3.6 * M, seat, 5 * M, seat);
  if (ratio) s.text(1.6 * M, 5.5 * M, ratio, 4);
  spring(s, 3 * M - 3, 2 * M + 1, 6, M - 2, true);
  s.layer('Poppet', { move: { y: { v: 'PIC_x', k: -0.6 * M } } });
  s.restValue('PIC_x', closer ? 1 : 0);
  s.rect(2.4 * M, 3 * M, 1.2 * M, 1.1 * M);
  s.poly([2.4 * M, 4.1 * M, 3.6 * M, 4.1 * M, 3 * M, seat]);
  return s.done();
}

/**
 * Prioritária LS: duas caixas (P→CF à esquerda, P→EF à direita), piloto de
 * CF à esquerda, mola e piloto LS à direita; o carretel anda com PIC_x.
 */
function priorityValve(): SymbolDef {
  const s = new Sym(13 * M, 7 * M);
  port(s, H, 'P', 3 * M, 5 * M, 's', 'P', M);
  port(s, H, 'CF', 3 * M, 2 * M, 'n', 'CF', M);
  port(s, H, 'EF', 5 * M, 2 * M, 'n', 'EF', M);
  pilotLine(s, [3 * M, 1.5 * M, M, 1.5 * M, M, 3.5 * M, 2 * M, 3.5 * M]);
  triangle(s, 2 * M + 3, 3.5 * M, 4, 'e', true);
  spring(s, 10 * M, 2.4 * M, 1.5 * M, 8);
  port(s, H, 'LS', 12 * M, 2 * M, 'n', 'LS', M);
  pilotLine(s, [12 * M, 2 * M, 12 * M, 4.2 * M, 10 * M, 4.2 * M]);
  triangle(s, 10 * M - 3, 4.2 * M, 4, 'w', true);
  s.layer('Spool', { move: { x: { v: 'PIC_x', k: -4 * M } } });
  s.restValue('PIC_x', 0);
  for (const bx of [2 * M, 6 * M]) {
    s.rect(bx, 2 * M, 4 * M, 3 * M);
    s.line(bx, 2 * M - 2, bx + 4 * M, 2 * M - 2).line(bx, 5 * M + 2, bx + 4 * M, 5 * M + 2);
  }
  s.line(3 * M, 5 * M, 3 * M, 2 * M, { end: 'arrow' });
  blocked(s, 5 * M, 2 * M, 's');
  s.line(7 * M, 5 * M, 9 * M, 2 * M, { end: 'arrow' });
  blocked(s, 7 * M, 2 * M, 's');
  return s.done();
}

/** Alívio bidirecional: pilotos de A e de B, seta nos dois sentidos. */
function biDirectional(): SymbolDef {
  const s = new Sym(8 * M, 6 * M);
  const bx = 2 * M;
  s.rect(bx, M, 4 * M, 4 * M);
  port(s, H, 'A', 4 * M, 5 * M, 's', 'A');
  port(s, H, 'B', 4 * M, M, 'n', 'B');
  spring(s, bx + 4 * M, 3 * M - 4, 2 * M, 8);
  adjustable(s, bx + 5 * M, 3 * M, 2.5 * M);
  pilotLine(s, [4 * M, 5.5 * M, M, 5.5 * M, M, 3.6 * M, bx, 3.6 * M]);
  triangle(s, bx + 3, 3.6 * M, 4, 'e', true);
  pilotLine(s, [4 * M, 0.5 * M, M, 0.5 * M, M, 2.4 * M, bx, 2.4 * M]);
  triangle(s, bx + 3, 2.4 * M, 4, 'e', true);
  s.layer('Spool', { move: { x: { v: 'PIC_x', k: -M, base: 1 } } });
  s.restValue('PIC_x', 0);
  s.line(4 * M, 3 * M, 4 * M, M, { end: 'arrow' }).line(4 * M, 3 * M, 4 * M, 5 * M, { end: 'arrow' });
  return s.done();
}

/**
 * Anticavitação e golpe: linhas A1–A2 (esquerda) e B1–B2 (direita); cada
 * uma alivia para T por uma válvula de pressão e é reposta de T por uma
 * retenção.
 */
function shockValve(): SymbolDef {
  const s = new Sym(12 * M, 10 * M);
  s.rect(M, M + 2, 10 * M, 8 * M - 4, FRAME);
  port(s, H, 'A1', 2 * M, 9 * M, 's', 'A1');
  port(s, H, 'A2', 2 * M, M, 'n', 'A2');
  port(s, H, 'B1', 10 * M, 9 * M, 's', 'B1');
  port(s, H, 'B2', 10 * M, M, 'n', 'B2');
  port(s, H, 'T', 6 * M, 9 * M, 's', 'T');
  s.line(2 * M, M, 2 * M, 9 * M).line(10 * M, M, 10 * M, 9 * M);
  s.line(6 * M, 9 * M, 6 * M, 3 * M);
  // Retenções de reposição, livres de T para a linha.
  s.line(6 * M, 7 * M, 4.6 * M, 7 * M).line(3.4 * M, 7 * M, 2 * M, 7 * M);
  check(s, 4 * M, 7 * M, 'w');
  s.line(6 * M, 7 * M, 7.4 * M, 7 * M).line(8.6 * M, 7 * M, 10 * M, 7 * M);
  check(s, 8 * M, 7 * M, 'e');
  // Válvulas de alívio, da linha para T, com mola em cima.
  const relief = (bx: number, from: number, to: number, v: string, dir: 1 | -1) => {
    s.on(STATIC);
    s.rect(bx, 3.5 * M, 2 * M, 2 * M);
    s.line(from, 4.5 * M, bx + (dir > 0 ? 0 : 2 * M), 4.5 * M).line(bx + (dir > 0 ? 2 * M : 0), 4.5 * M, to, 4.5 * M);
    spring(s, bx + M - 3, 2.2 * M, 6, 1.3 * M, true);
    pilotLine(s, [from + dir * 3, 4.5 * M, from + dir * 3, 6 * M, bx + M, 6 * M, bx + M, 5.5 * M]);
    s.layer(`Relief${v}`, { move: { y: { v, k: -M, base: 1 } } });
    s.restValue(v, 0);
    s.line(bx + (dir > 0 ? 0 : 2 * M), 4.5 * M, bx + (dir > 0 ? 2 * M : 0), 4.5 * M, { end: 'arrow' });
  };
  relief(3 * M, 2 * M, 6 * M, 'PIC_PV1_x', 1);
  relief(7 * M, 10 * M, 6 * M, 'PIC_PV2_x', -1);
  return s.done();
}

/**
 * Retenção pilotada para abrir com dreno externo: livre de A (embaixo)
 * para B (em cima), mola, êmbolo de pilotagem em X e dreno Y.
 */
function ventedCheck(): SymbolDef {
  const s = new Sym(6 * M, 6 * M);
  const cx = 3 * M;
  const cy = 3 * M;
  port(s, H, 'A', cx, 5 * M, 's', 'A');
  port(s, H, 'B', cx, M, 'n', 'B');
  checkLine(s, cx, cy - 4.5, 5 * M, 'n');
  spring(s, cx - 3, cy - 11.5, 6, 7, true);
  s.line(cx, cy - 11.5, cx, M);
  const fx = M + 2;
  s.rect(fx, M + 3, 4 * M - 4, 4 * M - 6, FRAME);
  port(s, H, 'X', fx, 4 * M, 'w', 'X', fx);
  pilotLine(s, [fx, 4 * M, cx - 7, 4 * M, cx - 7, cy + 5, cx - 2, cy + 5]);
  port(s, H, 'Y', 5 * M - 2, 2 * M, 'e', 'Y', M + 2);
  pilotLine(s, [cx + 3, 2 * M, 5 * M - 2, 2 * M]);
  return s.done();
}

/**
 * Retenção geminada desbloqueável: A1→B1 à esquerda e A2→B2 à direita; a
 * pressão de cada entrada abre a retenção da outra (pilotos cruzados).
 */
function doubleCheck(withSpring: boolean): SymbolDef {
  const s = new Sym(8 * M, 8 * M);
  s.rect(M, M + 2, 6 * M, 6 * M - 4, FRAME);
  for (const [x, a, b] of [
    [2 * M, 'A1', 'B1'],
    [6 * M, 'A2', 'B2'],
  ] as const) {
    port(s, H, a, x, 7 * M, 's', a);
    port(s, H, b, x, M, 'n', b);
    checkLine(s, x, M, 7 * M, 'n');
    if (withSpring) spring(s, x - 3, 2 * M, 6, 0.8 * M, true);
  }
  pilotLine(s, [6 * M, 6 * M, 2 * M + 5, 4.6 * M]);
  pilotLine(s, [2 * M, 6 * M, 6 * M - 5, 4.6 * M]);
  return s.done();
}

/**
 * Válvula de descarga com limitadora: carretel de 3 posições pilotado por A
 * (esquerda) e B (direita), com molas de centragem; a linha de menor
 * pressão vai pela limitadora a T.
 */
function flushValve(): SymbolDef {
  const s = new Sym(15 * M, 9 * M);
  port(s, H, 'A', 7 * M, 2 * M, 'n', 'A', M);
  port(s, H, 'B', 8 * M, 2 * M, 'n', 'B', M);
  pilotLine(s, [7 * M, 1.5 * M, 2 * M, 1.5 * M, 2 * M, 2.5 * M, 3 * M, 2.5 * M]);
  triangle(s, 3 * M - 3, 2.5 * M, 4, 'e', true);
  pilotLine(s, [8 * M, 1.5 * M, 13 * M, 1.5 * M, 13 * M, 2.5 * M, 12 * M, 2.5 * M]);
  triangle(s, 12 * M + 3, 2.5 * M, 4, 'w', true);
  spring(s, 1.5 * M, 3.2 * M, 1.5 * M, 0.6 * M);
  spring(s, 12 * M, 3.2 * M, 1.5 * M, 0.6 * M);
  // Limitadora entre o carretel e T.
  s.line(8 * M, 4 * M, 8 * M, 5 * M);
  s.rect(7 * M, 5 * M, 2 * M, 2 * M);
  spring(s, 9 * M, 6 * M - 3, M, 6);
  pilotLine(s, [8 * M, 4.6 * M, 6.5 * M, 4.6 * M, 6.5 * M, 6 * M, 7 * M, 6 * M]);
  triangle(s, 7 * M + 3, 6 * M, 4, 'e', true);
  port(s, H, 'T', 8 * M, 7 * M, 's', 'T', 2 * M);
  s.layer('Relief', { move: { x: { v: 'PIC_PV_x', k: -0.6 * M, base: 1 } } });
  s.restValue('PIC_PV_x', 0);
  s.line(8 * M, 7 * M, 8 * M, 5 * M, { end: 'arrow' });
  s.layer('Spool', { move: { x: { v: 'PIC_DV_x', k: 3 * M } } });
  s.restValue('PIC_DV_x', 0);
  for (const bx of [3 * M, 6 * M, 9 * M]) s.rect(bx, 2 * M, 3 * M, 2 * M);
  // Esquerda (A maior): B drena; A bloqueada.
  s.line(5 * M, 2 * M, 5 * M, 4 * M, { end: 'arrow' });
  blocked(s, 4 * M, 2 * M, 's');
  // Centro: tudo bloqueado.
  blocked(s, 7 * M, 2 * M, 's');
  blocked(s, 8 * M, 2 * M, 's');
  blocked(s, 8 * M, 4 * M, 'n');
  // Direita (B maior): A drena; B bloqueada.
  s.line(10 * M, 2 * M, 11 * M, 4 * M, { end: 'arrow' });
  blocked(s, 11 * M, 2 * M, 's', 3);
  return s.done();
}

/**
 * Divisora de fluxo: P embaixo, A e B em cima, setas que se dividem; a
 * divisora-combinadora tem setas nos dois sentidos e a de sincronização,
 * as retenções de fim de curso.
 */
function divider(combiner: boolean, sync: boolean): SymbolDef {
  const s = new Sym(8 * M, 8 * M);
  s.rect(M + 3, 2 * M, 6 * M - 6, 4 * M);
  port(s, H, 'P', 4 * M, 6 * M, 's', 'P', 2 * M);
  port(s, H, 'A', 2 * M, 2 * M, 'n', 'A', 2 * M);
  port(s, H, 'B', 6 * M, 2 * M, 'n', 'B', 2 * M);
  const cap = combiner ? { start: 'arrow' as const, end: 'arrow' as const } : { end: 'arrow' as const };
  s.line(4 * M, 6 * M, 4 * M, 4.5 * M);
  s.line(4 * M, 4.5 * M, 2 * M, 2 * M + 2, cap).line(4 * M, 4.5 * M, 6 * M, 2 * M + 2, cap);
  // Orifícios de medição nos dois ramos.
  for (const x of [2.9 * M, 5.1 * M]) s.line(x - 3, 3.6 * M, x + 3, 3.6 * M);
  if (sync) {
    check(s, 2 * M + 4, 5 * M, 'n', 2);
    check(s, 6 * M - 4, 5 * M, 'n', 2);
  }
  return s.done();
}

export function registerFluidHydValves(r: SymbolRegistry): void {
  const pre = 'Hyd.PressureValve.';
  const xs = { name: 'XS', designation: 'XS' };
  const x = { name: 'X', designation: 'X' };
  r.register([`${pre}PressureCompensatorCloser01`, `${pre}PressureCompensatorCloser02`], (c) =>
    pressureValve(H, { inlet: 'B', outlet: 'A', dIn: 'B', dOut: 'A', normallyOpen: true, pilot: x, springPilot: xs, variable: c.classId.endsWith('02') }),
  );
  r.register([`${pre}PressureCompensatorOpener01`, `${pre}PressureCompensatorOpener02`], (c) =>
    pressureValve(H, { inlet: 'B', outlet: 'A', dIn: 'B', dOut: 'A', normallyOpen: false, pilot: x, springPilot: xs, variable: c.classId.endsWith('02') }),
  );
  r.register(`${pre}PressureCompensatorCloser03`, () =>
    pressureValve(H, { inlet: 'C1', outlet: 'C2', dIn: '1', dOut: '2', normallyOpen: true, pilot: { name: 'C3', designation: '3' }, variable: false }),
  );
  r.register([`${pre}PressureCompensatorUpstream_1`, `${pre}PressureCompensatorUpstream_2`], (c) =>
    pressureValve(H, { inlet: 'P', outlet: 'A', dIn: 'P', dOut: 'A', normallyOpen: true, pilot: 'outlet', springPilot: x, variable: c.classId.endsWith('2') }),
  );
  r.register([`${pre}PressureCompensatorDownstream_1`, `${pre}PressureCompensatorDownstream_2`], (c) =>
    pressureValve(H, { inlet: 'P', outlet: 'A', dIn: 'P', dOut: 'A', normallyOpen: false, pilot: 'inlet', springPilot: x, variable: c.classId.endsWith('2') }),
  );
  r.register([`${pre}PressureCompensatorOpenerLS_1`, `${pre}PressureCompensatorOpenerLS_2`], (c) =>
    pressureValve(H, { inlet: 'P', outlet: 'T', dIn: 'P', dOut: 'T', normallyOpen: false, pilot: 'inlet', springPilot: x, variable: c.classId.endsWith('2') }),
  );
  r.register(`${pre}CartridgeValveCloser01`, () => cartridge(true, ''));
  r.register(`${pre}CartridgeValveOpener01`, () => cartridge(false, '2:1'));
  r.register(`${pre}CartridgeValveOpener02`, () => cartridge(false, '1:1'));
  r.register([`${pre}CounterbalanceValve`, `${pre}CounterbalanceValve2`], () =>
    pressureValve(H, { inlet: 'P', outlet: 'T', dIn: 'P', dOut: 'T', normallyOpen: false, pilot: 'inlet', pilot2: x, variable: true, x: 'PIC_PV_x', bypassCheck: true }),
  );
  r.register('Hyd.Proportional.PriorityValveLS', () => priorityValve());
  r.register(`${pre}PressureReliefValveBalanced`, () =>
    pressureValve(H, { inlet: 'P', outlet: 'T', dIn: 'P', dOut: 'T', normallyOpen: false, pilot: 'inlet', variable: true, x: 'PIC_PV_x', bypassCheck: true, frame: true }),
  );
  r.register(`${pre}PressureReliefValveBiDirectional`, () => biDirectional());
  r.register(`${pre}ShockAndAntiCavitationValve`, () => shockValve());
  r.register(`${pre}PressureReducingValve3WayPiloted`, () =>
    pressureValve(H, { inlet: 'P', outlet: 'A', dIn: 'P', dOut: 'A', normallyOpen: true, pilot: 'outlet', variable: true, drain: { name: 'T', designation: 'T' }, frame: true }),
  );

  const shut = 'Hyd.ShutoffValve.';
  r.register(`${shut}CheckValveVentedPilotToOpen`, () => ventedCheck());
  r.register(`${shut}DoubleNonReturnValve01`, () => doubleCheck(false));
  r.register(`${shut}DoubleNonReturnValve02`, () => doubleCheck(true));
  r.register(`${shut}ShuttleValve`, () => logicValve('or', H, ['A1', 'B', 'A2'], ['A1', 'B', 'A2']));
  r.register(`${shut}TwoPressureValve`, () => logicValve('and', H, ['C1', 'C2', 'C3'], ['1', '2', '3']));
  r.register(`${shut}FlushValveWithPRV`, () => flushValve());

  r.register('Hyd.FlowValve.FlowDivider', () => divider(false, false));
  r.register('Hyd.FlowValve.FlowDividerCombiner', () => divider(true, false));
  r.register('Hyd.FlowValve.FlowDividerCombinerSync', () => divider(true, true));
}
