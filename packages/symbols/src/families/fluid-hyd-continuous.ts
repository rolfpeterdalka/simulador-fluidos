/**
 * Válvulas hidráulicas contínuas, solenoides de 2/2 vias e hidráulica móbil
 * (ISO 1219-1, D132): caixas entre linhas paralelas (posições intermediárias
 * infinitas), solenoides proporcionais, alavanca, bloco Load Sensing e
 * joystick de pilotagem.
 */
import { STATIC, Sym } from '../draw.ts';
import { blocked, checkLine, dot, pilotLine, spring, throttle, triangle } from '../iso1219.ts';
import type { SymbolRegistry } from '../registry.ts';
import { M, type SymbolDef } from '../types.ts';
import { port } from './fluid-kit.ts';
import { pressureValve, propSolenoid } from './fluid-valves.ts';

const H = 'hydraulic';
const W = 4 * M;
const FRAME = { dash: 'dash', width: 0.6 } as const;

/** Linhas paralelas da válvula contínua, de x1 a x2, acima de `top` e abaixo de `bottom`. */
function continuousLines(s: Sym, x1: number, x2: number, top: number, bottom: number): void {
  s.line(x1, top - 2, x2, top - 2, { width: 0.6 });
  s.line(x1, bottom + 2, x2, bottom + 2, { width: 0.6 });
}

/** Solenoide liga-desliga com rótulo elétrico à esquerda, de x − M a x. */
function onOffSolenoid(s: Sym, x: number, cy: number, name: string): void {
  s.rect(x - M, cy - M, M, 2 * M);
  s.line(x - M, cy + M, x, cy - M);
  s.label(name, 'electric-label', x - 1.5 * M, cy, 'w');
}

/** Solenoide proporcional à esquerda (rótulo a oeste), de x − 2M a x. */
function propSolenoidLeft(s: Sym, x: number, cy: number, name: string): void {
  s.rect(x - 2 * M, cy - M, 2 * M, 2 * M);
  s.line(x - 2 * M, cy + M, x, cy - M);
  s.line(x - 1.8 * M, cy - 0.6 * M, x - 0.2 * M, cy + 0.6 * M, { end: 'arrow', width: 0.7 });
  s.label(name, 'prop-electric-label', x - 2 * M, cy, 'w');
}

/**
 * 4/3 contínua: A e B em cima, P e T embaixo da caixa central. A caixa da
 * esquerda (x > 0) liga P→A e B→T; a da direita (x < 0) P→B e A→T.
 * Bobinas Y1 e Y2 (amplificador de dois canais) ou solenoide com regulação
 * de posição no rótulo S; na de sobreposições separadas o centro liga A e B
 * a T.
 */
function continuous43(kind: 'coils' | 'control' | 'split'): SymbolDef {
  const coils = kind !== 'control';
  const x0 = coils ? 5 * M : 3 * M;
  const s = new Sym(x0 + 3 * W + (coils ? 5 * M : 3 * M), 6 * M);
  const [top, bottom, cy] = [M, 5 * M, 3 * M];
  const mid = x0 + W;
  port(s, H, 'A', mid + M, top, 'n', 'A');
  port(s, H, 'B', mid + 3 * M, top, 'n', 'B');
  port(s, H, 'P', mid + M, bottom, 's', 'P');
  port(s, H, 'T', mid + 3 * M, bottom, 's', 'T');
  continuousLines(s, x0, x0 + 3 * W, top, bottom);
  const right = x0 + 3 * W;
  if (coils) {
    propSolenoidLeft(s, x0 - 2 * M, cy, 'Y1');
    spring(s, x0 - 2 * M, cy - 4, 2 * M, 8);
    spring(s, right, cy - 4, 2 * M, 8);
    propSolenoid(s, right + 2 * M, cy, 'Y2');
  } else {
    propSolenoidLeft(s, x0, cy, 'S');
    spring(s, right, cy - 4, 2 * M, 8);
  }
  s.layer('Spool', { move: { x: { v: 'PIC_x', k: W } } });
  s.restValue('PIC_x', 0);
  const [l, c, r] = [x0, mid, mid + W];
  for (const bx of [l, c, r]) s.rect(bx, top, W, bottom - top);
  s.line(l + M, bottom, l + M, top, { end: 'arrow' });
  s.line(l + 3 * M, top, l + 3 * M, bottom, { end: 'arrow' });
  blocked(s, c + M, bottom, 'n');
  if (kind === 'split') {
    s.path([c + M, top, c + M, 3.6 * M, c + 3 * M, 3.6 * M]);
    s.line(c + 3 * M, top, c + 3 * M, bottom);
    dot(s, c + 3 * M, 3.6 * M, 1.2);
  } else {
    blocked(s, c + M, top, 's');
    blocked(s, c + 3 * M, top, 's');
    blocked(s, c + 3 * M, bottom, 'n');
  }
  s.line(r + M, bottom, r + 3 * M, top, { end: 'arrow' });
  s.line(r + M, top, r + 3 * M, bottom, { end: 'arrow' });
  return s.done();
}

/** Estrangulador proporcional: caixa aberta (com estrangulamento) e fechada, solenoide S. */
function throttleValve(): SymbolDef {
  const s = new Sym(15 * M, 6 * M);
  const [top, bottom, cy, x0] = [M, 5 * M, 3 * M, 3 * M];
  const rest = x0 + W;
  port(s, H, 'A', rest + 2 * M, bottom, 's', 'A');
  port(s, H, 'B', rest + 2 * M, top, 'n', 'B');
  continuousLines(s, x0, x0 + 2 * W, top, bottom);
  propSolenoidLeft(s, x0, cy, 'S');
  spring(s, x0 + 2 * W, cy - 4, 2 * M, 8);
  s.layer('Spool', { move: { x: { v: 'PIC_x', k: W } } });
  s.restValue('PIC_x', 0);
  s.rect(x0, top, W, bottom - top).rect(rest, top, W, bottom - top);
  s.line(x0 + 2 * M, bottom, x0 + 2 * M, top, { end: 'arrow' });
  throttle(s, x0 + 2 * M, cy, 4);
  blocked(s, rest + 2 * M, bottom, 'n');
  blocked(s, rest + 2 * M, top, 's');
  return s.done();
}

/**
 * Solenoide de 2/2 vias: caixa acionada à esquerda, repouso à direita com
 * C1 embaixo e C2 em cima. Retenção livre de C2 para C1 na caixa fechada.
 */
function solenoid22(kind: 'closed' | 'closedCheck' | 'openCheck'): SymbolDef {
  const s = new Sym(14 * M, 6 * M);
  const [top, bottom, cy, x0] = [M, 5 * M, 3 * M, 3 * M];
  const rest = x0 + W;
  port(s, H, 'C1', rest + 2 * M, bottom, 's', '1');
  port(s, H, 'C2', rest + 2 * M, top, 'n', '2');
  onOffSolenoid(s, x0, cy, 'Y');
  spring(s, x0 + 2 * W, cy - 4, 2 * M, 8);
  s.layer('Spool', { move: { x: { v: 'PIC_x', k: W } } });
  s.restValue('PIC_x', 0);
  s.rect(x0, top, W, bottom - top).rect(rest, top, W, bottom - top);
  const open = (bx: number) => s.line(bx + 2 * M, bottom, bx + 2 * M, top, { start: 'arrow', end: 'arrow' });
  const closed = (bx: number) => {
    if (kind === 'closed') {
      blocked(s, bx + 2 * M, bottom, 'n');
      blocked(s, bx + 2 * M, top, 's');
    } else {
      checkLine(s, bx + 2 * M, top, bottom, 's', 2.5);
    }
  };
  if (kind === 'openCheck') {
    closed(x0);
    open(rest);
  } else {
    open(x0);
    closed(rest);
  }
  return s.done();
}

/**
 * Alavanca 6/3 de centro aberto: A e B em cima; P1, P2, T2 e T1 embaixo.
 * Centro: P1→T1 (canal aberto); esquerda (x > 0) P2→A e B→T2; direita P2→B
 * e A→T2. Retenção de carga na entrada P2.
 */
function lever63(): SymbolDef {
  const bw = 8 * M;
  const x0 = 4 * M;
  const s = new Sym(x0 + 3 * bw + 3 * M, 10 * M);
  const [top, bottom, cy] = [2 * M, 6 * M, 4 * M];
  const mid = x0 + bw;
  // Posições dentro de cada caixa: P1, A/P2, B/T2, T1.
  const [u1, u2, u3, u4] = [M, 3 * M, 5 * M, 7 * M];
  port(s, H, 'A', mid + u2, top, 'n', 'A', 2 * M);
  port(s, H, 'B', mid + u3, top, 'n', 'B', 2 * M);
  port(s, H, 'P1', mid + u1, bottom, 's', 'P1', 3 * M);
  port(s, H, 'T2', mid + u3, bottom, 's', 'T2', 3 * M);
  port(s, H, 'T1', mid + u4, bottom, 's', 'T1', 3 * M);
  s.line(mid + u2, bottom, mid + u2, bottom + 0.6 * M);
  checkLine(s, mid + u2, bottom + 0.6 * M, bottom + 2.4 * M, 'n', 2);
  port(s, H, 'P2', mid + u2, bottom + 2.4 * M, 's', 'P2', 0.6 * M);
  continuousLines(s, x0, x0 + 3 * bw, top, bottom);
  // Alavanca à esquerda, molas de centragem à direita.
  s.line(x0, cy, x0 - 2 * M, cy);
  s.line(x0 - 2 * M, cy, x0 - 3 * M, cy - 1.5 * M);
  s.circle(x0 - 2 * M, cy, 0.8, { fill: 'stroke' });
  spring(s, x0 + 3 * bw, cy - 4, 2 * M, 8);
  s.layer('Spool', { move: { x: { v: 'PIC_DV_x', k: bw } } });
  s.restValue('PIC_DV_x', 0);
  const [l, c, r] = [x0, mid, mid + bw];
  for (const bx of [l, c, r]) s.rect(bx, top, bw, bottom - top);
  // Esquerda: P2→A, B→T2; canal aberto fechado.
  s.line(l + u2, bottom, l + u2, top, { end: 'arrow' });
  s.line(l + u3, top, l + u3, bottom, { end: 'arrow' });
  blocked(s, l + u1, bottom, 'n');
  blocked(s, l + u4, bottom, 'n');
  // Centro: P1→T1 por cima; os demais bloqueados.
  s.path([c + u1, bottom, c + u1, cy, c + u4, cy, c + u4, bottom], { end: 'arrow' });
  for (const x of [u2, u3]) {
    blocked(s, c + x, top, 's');
    blocked(s, c + x, bottom, 'n', 3);
  }
  // Direita: P2→B, A→T2.
  s.line(r + u2, bottom, r + u3, top, { end: 'arrow' });
  s.line(r + u2, top, r + u3, bottom, { end: 'arrow' });
  blocked(s, r + u1, bottom, 'n');
  blocked(s, r + u4, bottom, 'n');
  return s.done();
}

/**
 * Bloco LS de duas seções: cada uma é uma 4/3 contínua pilotada por C (à
 * esquerda) e D (à direita), com a compensadora na descida de P; galerias
 * de P e T embaixo e o sinal LS tracejado das seções ao conector LS.
 */
function mobileBlock(): SymbolDef {
  const span = 18 * M;
  const s = new Sym(2 * M + 2 * span, 16 * M);
  const [top, bottom, cy] = [3 * M, 7 * M, 5 * M];
  const [gp, gt, gls] = [12 * M, 13 * M, 15 * M];
  s.rect(1.5 * M, 1.5 * M, 2 * span - M, 14 * M, FRAME);
  port(s, H, 'P', 2 * M, gp, 'w', 'P', M);
  port(s, H, 'T', 2 * M, gt, 'w', 'T', M);
  port(s, H, 'LS', 2 * M, gls, 'w', 'LS', M);
  s.line(2 * M, gp, 2 * span, gp).line(2 * M, gt, 2 * span, gt);
  pilotLine(s, [2 * M, gls, 2 * M + span + 12 * M, gls]);
  for (const k of [1, 2]) {
    const ox = 2 * M + (k - 1) * span;
    const [l, c, r] = [ox + 2 * M, ox + 6 * M, ox + 10 * M];
    port(s, H, `A${k}`, c + M, top, 'n', `A${k}`, 2 * M);
    port(s, H, `B${k}`, c + 3 * M, top, 'n', `B${k}`, 2 * M);
    port(s, H, `C${k}`, l, cy, 'w', `C${k}`, 2 * M);
    port(s, H, `D${k}`, r + W, cy, 'e', `D${k}`, 2 * M);
    triangle(s, l + 3, cy, 4, 'e', true);
    triangle(s, r + W - 3, cy, 4, 'w', true);
    continuousLines(s, l, r + W, top, bottom);
    // Descida de P pela compensadora; T direto à galeria.
    s.line(c + M, bottom, c + M, 8 * M).line(c + M, 10.5 * M, c + M, gp);
    dot(s, c + M, gp);
    s.line(c + 3 * M, bottom, c + 3 * M, gt);
    dot(s, c + 3 * M, gt);
    s.rect(c, 8 * M, 2 * M, 2.5 * M);
    spring(s, c + 2 * M, 8.9 * M, 1.2 * M, 6);
    // Sinal de carga da seção.
    pilotLine(s, [r + 2 * M, bottom, r + 2 * M, gls]);
    dot(s, r + 2 * M, gls);
    s.layer(`Compensator${k}`, { move: { x: { v: `PIC_PV${k}_x`, k: -0.6 * M, base: 1 } } });
    s.restValue(`PIC_PV${k}_x`, 0);
    s.line(c + M, 10.5 * M, c + M, 8 * M, { end: 'arrow' });
    s.layer(`Spool${k}`, { move: { x: { v: `PIC_DV${k}_x`, k: W } } });
    s.restValue(`PIC_DV${k}_x`, 0);
    for (const bx of [l, c, r]) s.rect(bx, top, W, bottom - top);
    s.line(l + M, bottom, l + M, top, { end: 'arrow' });
    s.line(l + 3 * M, top, l + 3 * M, bottom, { end: 'arrow' });
    for (const x of [M, 3 * M]) {
      blocked(s, c + x, top, 's');
      blocked(s, c + x, bottom, 'n');
    }
    s.line(r + M, bottom, r + 3 * M, top, { end: 'arrow' });
    s.line(r + M, top, r + 3 * M, bottom, { end: 'arrow' });
  }
  return s.done();
}

/**
 * Joystick de pilotagem 2×2: quatro redutoras (X11, X12, X21, X22 em cima)
 * alimentadas por P e drenadas em T embaixo; as alavancas giram com a
 * posição de cada lado.
 */
function joystick(): SymbolDef {
  const s = new Sym(27 * M, 12 * M);
  const [top, bottom] = [5 * M, 8 * M];
  const [gp, gt] = [10 * M, 11 * M];
  s.rect(M, 3.5 * M, 25 * M, 8.5 * M, FRAME);
  port(s, H, 'P', 1.5 * M, gp, 'w', 'P', 0.5 * M);
  port(s, H, 'T', 25.5 * M, gt, 'e', 'T', 0.5 * M);
  s.line(1.5 * M, gp, 21 * M, gp).line(4 * M, gt, 25.5 * M, gt);
  const names = ['X11', 'X12', 'X21', 'X22'];
  names.forEach((name, j) => {
    const bx = 2 * M + j * 6 * M;
    const cx = bx + M;
    port(s, H, name, cx, top, 'n', name, 2 * M);
    s.line(cx, bottom, cx, gp);
    dot(s, cx, gp);
    s.line(cx + M, bottom, cx + M, gt);
    dot(s, cx + M, gt);
    pilotLine(s, [cx, top - 0.6 * M, bx + 3.6 * M, top - 0.6 * M, bx + 3.6 * M, 6.5 * M, bx + 3 * M, 6.5 * M]);
    triangle(s, bx + 3 * M - 3, 6.5 * M, 4, 'w', true);
    s.layer(`Valve${j + 1}`, { move: { x: { v: `PIC_PV${j + 1}_x`, k: 0.5 * M } } });
    s.restValue(`PIC_PV${j + 1}_x`, 0);
    s.rect(bx, top, 3 * M, bottom - top);
    s.line(cx, bottom, cx, top, { end: 'arrow' });
  });
  // Alavancas: base em cima das redutoras de cada lado.
  for (const [i, side, n] of [
    [0, 'Left', '1'],
    [1, 'Right', '2'],
  ] as const) {
    const px = 6 * M + i * 12 * M;
    s.on(STATIC);
    s.arc(px, 2.6 * M, M, 180, 360);
    s.layer(`Lever${side}`, { ref: { x: px, y: 2.6 * M }, rotate: { v: `adjustment${side}Ani${n}`, k: 25 } });
    s.line(px, 2.6 * M, px, 0.4 * M).circle(px, 0.4 * M, 0.5 * M);
  }
  return s.done();
}

export function registerFluidHydContinuous(r: SymbolRegistry): void {
  r.register('Hyd.DirectionalValve2.DirectionalValve_01', () => solenoid22('closed'));
  r.register('Hyd.Emb0001.DFDA_1', () => solenoid22('closedCheck'));
  r.register('Hyd.Emb0001.DFDA_2', () => solenoid22('openCheck'));
  const pro = 'Hyd.Proportional.';
  r.register(`${pro}DirectionalValve43_01`, () => continuous43('coils'));
  r.register(`${pro}DirectionalValve43_02`, () => continuous43('control'));
  r.register(`${pro}DirectionalValve43_04`, () => continuous43('split'));
  r.register(`${pro}ThrottleValve`, throttleValve);
  r.register(`${pro}PressureReliefValve`, () =>
    pressureValve(H, { inlet: 'A', outlet: 'B', dIn: 'A', dOut: 'B', normallyOpen: false, pilot: 'inlet', variable: false, solenoid: 'S', setDisplay: 'p0_total' }),
  );
  r.register(`${pro}PressureReliefValvePiloted`, () =>
    pressureValve(H, {
      inlet: 'A',
      outlet: 'B',
      dIn: 'A',
      dOut: 'B',
      normallyOpen: false,
      pilot: 'inlet',
      variable: false,
      drain: { name: 'Y', designation: 'Y' },
      solenoid: 'S',
      setDisplay: 'p0_total',
      frame: true,
    }),
  );
  r.register(`${pro}PressureReducingValvePiloted`, () =>
    pressureValve(H, {
      inlet: 'B',
      outlet: 'A',
      dIn: 'B',
      dOut: 'A',
      normallyOpen: true,
      pilot: 'outlet',
      variable: false,
      drain: { name: 'X', designation: 'X' },
      solenoid: 'S',
      setDisplay: 'p0_total',
      frame: true,
    }),
  );
  r.register(`${pro}PressureReducingValve3Way`, () =>
    pressureValve(H, { inlet: 'P', outlet: 'A', dIn: 'P', dOut: 'A', normallyOpen: true, pilot: 'outlet', variable: false, drain: { name: 'T', designation: 'T' }, solenoid: 'S', setDisplay: 'p_set' }),
  );
  r.register(`${pro}DirectionalValve63WithHandLever`, lever63);
  r.register(`${pro}MobileValveBlockLS`, mobileBlock);
  r.register('Hyd.PressureValve.PilotValvesJoystick', joystick);
}
