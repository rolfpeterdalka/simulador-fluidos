/**
 * Alimentação hidráulica fora do núcleo mínimo (ISO 1219-1, D134): bombas
 * variáveis, proporcionais e reversíveis, grupos Load Sensing, bloco de
 * bomba, acumulador com bloco de segurança, bomba de pistão pneumática,
 * bomba de retorno dupla e direção hidráulica.
 */
import { Sym } from '../draw.ts';
import { adjustable, blocked, check, checkLine, pilotLine, rotation, spring, tank, triangle } from '../iso1219.ts';
import type { SymbolRegistry } from '../registry.ts';
import { M, type SymbolDef } from '../types.ts';
import { port } from './fluid-kit.ts';
import { generator } from './fluid-supply.ts';
import { propSolenoid } from './fluid-valves.ts';

const HYD = 'hydraulic';
const BAR = 1e-5;

/** Círculo de bomba com a saída para cima (e para baixo, se `both`), seta de ajuste e eixo à esquerda. */
function pumpBody(s: Sym, cx: number, cy: number, r: number, o: { variable?: boolean; both?: boolean; shaft?: boolean } = {}): void {
  s.circle(cx, cy, r);
  triangle(s, cx, cy - r + 3.5, 5, 'n', true);
  if (o.both) triangle(s, cx, cy + r - 3.5, 5, 's', true);
  if (o.variable) adjustable(s, cx, cy, 2.2 * r);
  if (o.shaft !== false) {
    s.line(cx - r, cy - 1.2, cx - r - M, cy - 1.2).line(cx - r, cy + 1.2, cx - r - M, cy + 1.2);
    rotation(s, cx - r - 3, cy, 5, 120, 240);
  }
}

/** Válvula de alívio vertical em `x`, da linha `y0` (pressão) para `y1` (tanque, com o símbolo se `ownTank`). */
function reliefDown(s: Sym, x: number, y0: number, y1: number, ownTank = false): void {
  const top = y0 + 0.5 * M;
  s.line(x, y0, x, top).line(x, top + 2 * M, x, y1);
  if (ownTank) tank(s, x - 0.6 * M, y1, 1.2 * M, 0.6 * M);
  s.rect(x - 0.6 * M, top, 1.2 * M, 2 * M);
  s.line(x - 2, top + 2, x - 2, top + 2 * M - 2, { end: 'arrow' });
  spring(s, x + 0.6 * M, top + 1.2 * M, 0.8 * M, 0.8 * M);
  pilotLine(s, [x, y0 + 0.25 * M, x - 1.1 * M, y0 + 0.25 * M, x - 1.1 * M, top + 0.5 * M, x - 0.6 * M, top + 0.5 * M]);
}

/** Bloco de bomba FS4: bomba com motor e tanque interno; P, T e Ts em cima. */
function pumpBlockFs4(): SymbolDef {
  const s = new Sym(11 * M, 9 * M);
  s.rect(M, M, 9 * M, 7 * M, { dash: 'dash' });
  pumpBody(s, 3 * M, 5 * M, 1.5 * M, { shaft: false });
  s.line(3 * M, 3.5 * M, 3 * M, M).line(3 * M, 6.5 * M, 3 * M, 7 * M + 2);
  tank(s, 2 * M, 7 * M - 3, 2 * M, M);
  for (const [name, x, des] of [
    ['P', 3, '1'],
    ['T', 6, '2'],
    ['Ts', 9, '3'],
  ] as const) {
    if (name !== 'P') {
      s.line(x * M, M, x * M, 7 * M + 2);
      tank(s, (x - 1) * M, 7 * M - 3, 2 * M, M);
    }
    port(s, HYD, name, x * M, M, 'n', des);
  }
  s.when('Bypass', { v: 'PIC_x', op: '>', value: 0.5 });
  s.text(4.5 * M, 2.5 * M, 'p max', 4, { align: 'left' });
  return s.done();
}

/**
 * Acumulador de diafragma com bloco de segurança: acumulador em cima; no
 * bloco tracejado, a válvula de esfera (gira com PIC_DV_x) e a válvula de
 * segurança para T. `fs4`: designações na ordem T, P.
 */
function accumulatorBlock(fs4: boolean): SymbolDef {
  const s = new Sym(9 * M, 13 * M);
  const ax = 3 * M;
  // Acumulador de diafragma: cápsula com a membrana e o gás em cima.
  s.arc(ax, 2.5 * M, 1.5 * M, 180, 360);
  s.arc(ax, 3.5 * M, 1.5 * M, 0, 180);
  s.line(ax - 1.5 * M, 2.5 * M, ax - 1.5 * M, 3.5 * M).line(ax + 1.5 * M, 2.5 * M, ax + 1.5 * M, 3.5 * M);
  s.line(ax - 1.5 * M, 3 * M, ax + 1.5 * M, 3 * M);
  triangle(s, ax, 2 * M, 4, 'n', true);
  s.display({ v: 'p', x: ax + 2 * M, y: 2.5 * M, size: 4, scale: BAR, decimals: 1, suffix: ' bar', align: 'left' });
  s.rect(M, 6 * M, 7 * M, 5 * M, { dash: 'dash' });
  s.line(ax, 5 * M, ax, 9.4 * M).line(ax, 10.6 * M, ax, 11 * M);
  // Esfera de bloqueio: o traço passa a linha com a esfera aberta.
  s.circle(ax, 10 * M, 0.6 * M);
  s.layer('Ball', { ref: { x: ax, y: 10 * M }, rotate: { v: 'PIC_DV_x', k: 180 } });
  s.restValue('PIC_DV_x', 0.5);
  s.line(ax - 0.6 * M, 10 * M, ax + 0.6 * M, 10 * M, { width: 1.5 });
  s.on('StaticLayer');
  // Segurança e descarga para T.
  s.line(ax, 7 * M, 6 * M, 7 * M);
  reliefDown(s, 6 * M, 7 * M, 11 * M);
  const [dp, dt] = fs4 ? ['2', '1'] : ['1', '2'];
  port(s, HYD, 'P', ax, 11 * M, 's', dp);
  port(s, HYD, 'T', 6 * M, 11 * M, 's', dt);
  return s.done();
}

/**
 * Grupo Load Sensing: motor (M) no eixo das duas bombas, a variável com o
 * regulador pilotado por LS (tracejado) e a fixa, alívios e tanque interno
 * com os retornos T1..T6 embaixo.
 */
function lsPowerPack(v2: boolean): SymbolDef {
  const s = new Sym(15 * M, 14 * M);
  s.rect(M, M, 13 * M, 12 * M, { dash: 'dash' });
  const [x1, x2, cy] = [5 * M, 10 * M, 7.5 * M];
  pumpBody(s, x1, cy, 1.5 * M, { variable: true, shaft: false });
  pumpBody(s, x2, cy, 1.5 * M, { shaft: false });
  // Eixo comum e motor elétrico.
  s.line(x1 + 1.5 * M, cy, x2 - 1.5 * M, cy, { width: 1.2 });
  s.circle(7.5 * M, 10.5 * M, M);
  s.text(7.5 * M, 10.5 * M, 'M', 6);
  s.line(7.5 * M, cy, 7.5 * M, 9.5 * M, { width: 1.2 });
  // Saídas.
  s.line(x1, cy - 1.5 * M, x1, M).line(x2, cy - 1.5 * M, x2, M);
  port(s, HYD, 'LS', 2 * M, M, 'n', '1');
  port(s, HYD, 'P1', x1, M, 'n', '2');
  port(s, HYD, 'P2', x2, M, 'n', '3');
  // Regulador LS (e corte de pressão no grupo 2): mola e pilotagens.
  s.rect(2 * M, 6.5 * M, 1.5 * M, 2 * M);
  spring(s, 2.75 * M - 3, 8.5 * M, 6, M, true);
  pilotLine(s, [2 * M, M, 2 * M, 2 * M, 2.75 * M, 2 * M, 2.75 * M, 6.5 * M]);
  pilotLine(s, [3.5 * M, cy, x1 - 1.5 * M, cy]);
  s.layer('Regulator', { move: { y: { v: 'PIC_DV_x', k: 0.5 * M } } });
  s.restValue('PIC_DV_x', 0);
  s.line(2.2 * M, cy, 3.3 * M, cy, { end: 'arrow', width: 0.8 });
  s.on('StaticLayer');
  // Alívios para o tanque (no grupo 2, só o da fixa).
  if (!v2) {
    s.line(x1, 2 * M, x1 + 2 * M, 2 * M);
    reliefDown(s, x1 + 2 * M, 2 * M, 5 * M, true);
  }
  s.line(x2, 2 * M, x2 + 2 * M, 2 * M);
  reliefDown(s, x2 + 2 * M, 2 * M, 5 * M, true);
  // Tanque interno e retornos.
  tank(s, 2 * M, 11 * M, 11 * M, 1.5 * M);
  s.line(x1, cy + 1.5 * M, x1, 11.5 * M).line(x2, cy + 1.5 * M, x2, 11.5 * M);
  for (let k = 1; k <= 6; k++) port(s, HYD, `T${k}`, 2 * k * M, 13 * M, 's', `${k + 3}`);
  s.display({ v: 'p1', x: x1 - 0.5 * M, y: 5 * M, size: 3.5, scale: BAR, decimals: 1, align: 'right' });
  s.display({ v: 'p2', x: x2 - 0.5 * M, y: 5 * M, size: 3.5, scale: BAR, decimals: 1, align: 'right' });
  return s.done();
}

/**
 * Bomba de óleo de dois estágios: bomba variável de T para P com o anel de
 * regulação pilotado por C1 e C2 (tracejados, à esquerda) contra a mola e o
 * dreno RD; a marca do eixo gira com PIC_phi.
 */
function oilPump(): SymbolDef {
  const s = new Sym(10 * M, 9 * M);
  const [cx, cy, r] = [5 * M, 4.5 * M, 2 * M];
  pumpBody(s, cx, cy, r, { variable: true, shaft: false });
  port(s, HYD, 'P', cx, cy - r, 'n', '2', 1.5 * M);
  port(s, HYD, 'T', cx, cy + r, 's', '1', 1.5 * M);
  pilotLine(s, [M, 3 * M, 2.5 * M, 3 * M, 2.5 * M, cy - 2, cx - r, cy - 2]);
  pilotLine(s, [M, 6 * M, 2.5 * M, 6 * M, 2.5 * M, cy + 2, cx - r, cy + 2]);
  s.pin('C1', HYD, M, 3 * M, 'w', '3');
  s.pin('C2', HYD, M, 6 * M, 'w', '4');
  spring(s, cx + r, cy - 3, M, 6);
  pilotLine(s, [cx + 1.2 * M, cy + 1.6 * M, 8 * M, 6 * M, 9 * M, 6 * M]);
  s.pin('RD', HYD, 9 * M, 6 * M, 'e', '5');
  s.layer('Shaft', { ref: { x: cx, y: cy }, rotate: { v: 'PIC_phi', k: 180 / Math.PI } });
  s.line(cx, cy, cx + 0.8 * M, cy, { width: 1.2 });
  return s.done();
}

/**
 * Bomba de pistão pneumática: cilindro de ar (P1 avanço, P4 escape) com o
 * êmbolo de óleo no corpo à direita, retenções da sucção S e da saída P2;
 * a ruptura aparece em vermelho na saída.
 */
function airPistonPump(): SymbolDef {
  const s = new Sym(14 * M, 9 * M);
  const [cy, bx] = [4.5 * M, 9 * M];
  s.rect(M, 2 * M, 7 * M, 5 * M);
  s.rect(8 * M, cy - M, 3 * M, 2 * M);
  port(s, 'pneumatic', 'P1', 2 * M, 7 * M, 's', '1');
  port(s, 'pneumatic', 'P4', 7 * M, 7 * M, 's', '2');
  s.layer('Piston', { move: { x: { v: 'PIC_CYL_x', k: 2 * M } } });
  s.restValue('PIC_CYL_x', 0);
  s.rect(2.5 * M, 2 * M + 0.5, 3, 5 * M - 1, { fill: 'stroke' });
  s.rect(2.5 * M + 3, cy - 0.5 * M, 6 * M - 3, M, { fill: 'stroke' });
  s.on('StaticLayer');
  // Retenções: sucção por baixo (para cima), saída por cima.
  s.line(11 * M, cy, 12 * M, cy);
  checkLine(s, 12 * M, M, cy, 'n', 2.5);
  checkLine(s, bx, cy + M, 8 * M, 'n', 2.5);
  s.pin('S', HYD, bx, 8 * M, 's', '3');
  s.pin('P2', HYD, 12 * M, M, 'n', '4');
  s.text(12.4 * M, 2 * M, '4', 4, { align: 'left' });
  s.text(bx + 0.4 * M, 7.5 * M, '3', 4, { align: 'left' });
  s.text(4.5 * M, 1.4 * M, `1:28`, 4);
  s.when('Burst', { v: 'isBurst', op: '>', value: 0.5 });
  s.path([11.4 * M, 2.4 * M, 12.6 * M, 2 * M, 11.6 * M, 1.6 * M, 12.8 * M, 1.2 * M], { color: '#d00000', width: 1.5 });
  return s.done();
}

/** Bomba/motor reversível: duas saídas, ajuste, dreno L tracejado e rotação nos dois sentidos. */
function pumpMotor(): SymbolDef {
  const s = new Sym(9 * M, 8 * M);
  const [cx, cy, r] = [4 * M, 4 * M, 2 * M];
  pumpBody(s, cx, cy, r, { variable: true, both: true, shaft: false });
  port(s, HYD, 'A', cx, cy - r, 'n', '1', 2 * M);
  port(s, HYD, 'B', cx, cy + r, 's', '2', 2 * M);
  pilotLine(s, [cx + 1.4 * M, cy + 1.4 * M, 7 * M, 6 * M, 8 * M, 6 * M]);
  s.pin('L', HYD, 8 * M, 6 * M, 'e', '3');
  s.line(cx - r, cy - 1.2, cx - r - M, cy - 1.2).line(cx - r, cy + 1.2, cx - r - M, cy + 1.2);
  rotation(s, cx - r - 3, cy, 5, 120, 240);
  s.layer('Shaft', { ref: { x: cx, y: cy }, rotate: { v: 'PIC_phi', k: 180 / Math.PI } });
  s.line(cx, cy, cx + 0.8 * M, cy, { width: 1.2 });
  return s.done();
}

/** Bomba proporcional: bomba variável com solenoide proporcional (rótulo S). */
function proportionalPump(): SymbolDef {
  const s = new Sym(11 * M, 7 * M);
  const [cx, cy, r] = [3 * M, 3.5 * M, 2 * M];
  pumpBody(s, cx, cy, r, { variable: true, shaft: false });
  port(s, HYD, 'A', cx, cy - r, 'n', '1', 1.5 * M);
  port(s, HYD, 'B', cx, cy + r, 's', '2', 1.5 * M);
  s.line(cx + r, cy, 6 * M, cy);
  propSolenoid(s, 6 * M, cy, 'S');
  return s.done();
}

/** Bomba de retorno dupla: dois elementos no mesmo eixo, eixo MRI embaixo. */
function returnPump(): SymbolDef {
  const s = new Sym(12 * M, 10 * M);
  const cy = 4 * M;
  for (const [x, p, t, dp, dt] of [
    [3 * M, 'PL', 'TL', '1', '2'],
    [9 * M, 'PR', 'TR', '3', '4'],
  ] as const) {
    pumpBody(s, x, cy, 1.5 * M, { shaft: false });
    port(s, HYD, p, x, cy - 1.5 * M, 'n', dp, 1.5 * M);
    port(s, HYD, t, x, cy + 1.5 * M, 's', dt, 1.5 * M);
  }
  s.line(4.5 * M, cy, 7.5 * M, cy, { width: 1.2 });
  s.line(6 * M - 1.2, cy, 6 * M - 1.2, 9 * M).line(6 * M + 1.2, cy, 6 * M + 1.2, 9 * M);
  s.pin('MRI', 'rotational', 6 * M, 9 * M, 's', 'MRI');
  s.when('Turning', { v: 'showRotationLayer', op: '>', value: 0.5 });
  rotation(s, 6 * M, 6.5 * M, 5, 200, 340);
  s.on('StaticLayer');
  s.layer('Shaft', { ref: { x: 3 * M, y: cy }, rotate: { v: 'PIC_phi', k: 180 / Math.PI } });
  s.line(3 * M, cy, 3.8 * M, cy, { width: 1.2 });
  return s.done();
}

/**
 * Direção hidráulica: volante (gira com CTRL_x) sobre a válvula de três
 * caixas que anda com o desvio do carretel; centro aberto de P para E,
 * caixas laterais P → L, R → T e P → R, L → T. A variante 1 tem a retenção
 * na entrada P.
 */
function steeringUnit(v2: boolean): SymbolDef {
  const s = new Sym(14 * M, v2 ? 7 * M : 8 * M);
  const [top, bot] = [3 * M, 6 * M];
  // Volante.
  s.circle(2 * M, 1.5 * M, M);
  s.layer('Wheel', { ref: { x: 2 * M, y: 1.5 * M }, rotate: { v: 'CTRL_x', k: 720 } });
  s.restValue('CTRL_x', 0);
  s.line(2 * M, 0.5 * M, 2 * M, 2.5 * M).line(M, 1.5 * M, 3 * M, 1.5 * M);
  s.on('StaticLayer');
  s.line(2 * M, 2.5 * M, 2 * M, top);
  port(s, HYD, 'L', 6 * M, top, 'n', '4');
  port(s, HYD, 'R', 8 * M, top, 'n', '5');
  port(s, HYD, 'P', 6 * M, bot, 's', '1', v2 ? M : 2 * M);
  if (!v2) check(s, 6 * M, bot + M, 'n', 2.5);
  port(s, HYD, 'E', 7 * M, bot, 's', '2');
  port(s, HYD, 'T', 8 * M, bot, 's', '3');
  s.layer('Spool', { move: { x: { v: v2 ? 'PIC_d' : 'PIC_DV_x', k: 4 * M } } });
  s.restValue(v2 ? 'PIC_d' : 'PIC_DV_x', 0);
  // Caixa esquerda (desvio positivo): P → L, R → T.
  s.rect(M, top, 4 * M, 3 * M);
  s.line(2 * M, bot, 2 * M, top, { end: 'arrow' }).line(4 * M, top, 4 * M, bot, { end: 'arrow' });
  blocked(s, 3 * M, bot, 'n');
  // Centro: P → E, L, R e T bloqueados.
  s.rect(5 * M, top, 4 * M, 3 * M);
  s.path([6 * M, bot, 6 * M, 5 * M, 7 * M, 5 * M, 7 * M, bot], { end: 'arrow' });
  blocked(s, 6 * M, top, 's');
  blocked(s, 8 * M, top, 's');
  blocked(s, 8 * M, bot, 'n');
  // Caixa direita (desvio negativo): P → R, L → T.
  s.rect(9 * M, top, 4 * M, 3 * M);
  s.line(10 * M, bot, 12 * M, top, { end: 'arrow' }).line(10 * M, top, 12 * M, bot, { end: 'arrow' });
  blocked(s, 11 * M, bot, 'n');
  return s.done();
}

/**
 * Bomba de palhetas compensada pilotada: bomba variável de S para P com a
 * mola do compensador e a pilotagem pela saída; dreno L tracejado. Variante
 * 2: válvula piloto (PIC_DV_x) entre a saída e o compensador.
 */
function vanePump(v2: boolean): SymbolDef {
  const s = new Sym(11 * M, 8 * M);
  const [cx, cy, r] = [4 * M, 4 * M, 2 * M];
  pumpBody(s, cx, cy, r, { variable: true, shaft: false });
  port(s, HYD, 'P', cx, cy - r, 'n', '1', 2 * M);
  port(s, HYD, 'S', cx, cy + r, 's', '2', 2 * M);
  spring(s, cx - r - M, cy - 3, M, 6);
  if (v2) {
    s.rect(7 * M, M, 2 * M, 2 * M);
    s.layer('Pilot', { move: { y: { v: 'PIC_DV_x', k: 0.5 * M } } });
    s.restValue('PIC_DV_x', 0);
    s.line(7.3 * M, 2.5 * M, 8.7 * M, 1.5 * M, { end: 'arrow', width: 0.8 });
    s.on('StaticLayer');
    pilotLine(s, [cx, M, 7 * M, M]);
    pilotLine(s, [8 * M, 3 * M, 8 * M, cy, cx + r, cy]);
  } else {
    pilotLine(s, [cx, M, 7 * M, M, 7 * M, cy, cx + r, cy]);
  }
  pilotLine(s, [cx + 1.4 * M, cy + 1.4 * M, 9 * M, 6 * M, 10 * M, 6 * M]);
  s.pin('L', HYD, 10 * M, 6 * M, 'e', '3');
  s.display({ v: 'p', x: cx + r + 2, y: cy + r + 2, size: 3.5, scale: BAR, decimals: 1, suffix: ' bar', align: 'left' });
  return s.done();
}

export function registerFluidHydSupply(r: SymbolRegistry): void {
  r.register('Hyd.Supply.Pump02', (c) => generator(c.classId, { suction: 'B', variable: true }));
  r.register('Hyd.Supply.PumpBlockFS4', pumpBlockFs4);
  r.register('Hyd.Supply.AccumulatorWithShutoffBlock', () => accumulatorBlock(false));
  r.register('Hyd.Supply.AccumulatorWithShutoffBlockFS4', () => accumulatorBlock(true));
  r.register('Hyd.Supply.LoadSensingPumpUnit', () => lsPowerPack(false));
  r.register('Hyd.Supply.LoadSensingPumpUnit2', () => lsPowerPack(true));
  r.register('Hyd.Supply.LS_PumpSimple2Stages', oilPump);
  r.register('Hyd.Supply.PistonPump01', airPistonPump);
  r.register('Hyd.Supply.PumpMotorExternalLeakage', pumpMotor);
  r.register('Hyd.Supply.PumpProportional', proportionalPump);
  r.register('Hyd.Supply.ReturnPump', returnPump);
  r.register('Hyd.Supply.SteeringUnit_1', () => steeringUnit(false));
  r.register('Hyd.Supply.SteeringUnit_2', () => steeringUnit(true));
  r.register('Hyd.Supply.VariableVanePumpPilotOperated01', () => vanePump(false));
  r.register('Hyd.Supply.VariableVanePumpPilotOperated02', () => vanePump(true));
}
