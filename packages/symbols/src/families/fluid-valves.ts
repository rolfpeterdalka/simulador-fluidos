/** Válvulas de fluxo, de bloqueio e de pressão, pneumáticas e hidráulicas (ISO 1219-1). */
import { Sym } from '../draw.ts';
import { adjustable, blocked, checkLine, pilotLine, spring, throttle, triangle } from '../iso1219.ts';
import type { SymbolRegistry } from '../registry.ts';
import { M, type SymbolDef } from '../types.ts';
import { domainOf, inline, port, solid, type FluidDomain } from './fluid-kit.ts';

type Restriction = 'throttle' | 'orifice';

function restrictionMark(s: Sym, cx: number, cy: number, kind: Restriction): void {
  if (kind === 'throttle') throttle(s, cx, cy);
  else {
    s.line(cx - 5, cy - 2, cx - 1.5, cy - 2).line(cx + 1.5, cy - 2, cx + 5, cy - 2);
    s.line(cx - 5, cy + 2, cx - 1.5, cy + 2).line(cx + 1.5, cy + 2, cx + 5, cy + 2);
  }
}

/** Estrangulamento (arcos) ou placa de orifício (traços), fixo ou regulável. */
function restriction(d: FluidDomain, kind: Restriction, variable: boolean, inlet = 'A', outlet = 'B'): SymbolDef {
  return inline(d, inlet, outlet, (s, cx) => {
    s.line(cx, M, cx, 5 * M);
    restrictionMark(s, cx, 3 * M, kind);
    if (variable) adjustable(s, cx, 3 * M, 3 * M);
  }).done();
}

/** Retenção com passagem livre de B (embaixo) para A (em cima), como no núcleo. */
function checkValve(d: FluidDomain, opts: { spring?: boolean; pilot?: 'open' | 'close' } = {}): SymbolDef {
  const pilot = !!opts.pilot;
  return inline(
    d,
    'B',
    'A',
    (s, cx) => {
      const cy = 3 * M;
      if (opts.spring) {
        checkLine(s, cx, cy - 4.5, 5 * M, 'n');
        spring(s, cx - 3, cy - 11.5, 6, 7, true);
        s.line(cx, cy - 11.5, cx, M);
      } else checkLine(s, cx, M, 5 * M, 'n');
      if (pilot) {
        const fx = cx - 2 * M + 2;
        s.rect(fx, M + 3, 4 * M - 4, 4 * M - 6, { dash: 'dash', width: 0.6 });
        port(s, d, 'X', fx, 4 * M, 'w', 'X', fx);
        const ty = opts.pilot === 'open' ? cy + 5 : cy - 6;
        pilotLine(s, [cx - 2 * M + 2, 4 * M, cx - 7, 4 * M, cx - 7, ty, cx - 2, ty]);
      }
    },
    { w: pilot ? 5 * M : 4 * M, cx: pilot ? 3 * M : 2 * M, dIn: d === 'pneumatic' ? '1' : 'B', dOut: d === 'pneumatic' ? '2' : 'A' },
  ).done();
}

/**
 * Válvula de eficiência de vácuo (D124): retenção com mola que a mantém
 * aberta, fechando com a vazão de C1 (ventosa) para C2 (gerador), e
 * estrangulamento em paralelo (a vazão mínima).
 */
function efficiencyValve(): SymbolDef {
  return inline(
    'pneumatic',
    'C1',
    'C2',
    (s, cx) => {
      const cy = 3 * M;
      checkLine(s, cx, M, 5 * M, 's');
      spring(s, cx - 2 * M + 2, cy - 3, M - 2, 6);
      const bx = cx + 2 * M;
      s.path([cx, 1.5 * M, bx, 1.5 * M, bx, 4.5 * M, cx, 4.5 * M]);
      throttle(s, bx, cy, 4, 1);
      s.when('Closed', { v: 'PIC_x', op: '>', value: 0.5 });
      s.circle(cx, cy + 1.5, 3, { fill: '#0060ff', color: 'transparent' });
    },
    { w: 5 * M, cx: 2 * M, dIn: '1', dOut: '2' },
  ).done();
}

/** Reguladora unidirecional: estrangulamento regulável na linha e retenção em paralelo, livre de B para A. */
function throttleCheck(d: FluidDomain): SymbolDef {
  return inline(
    d,
    'B',
    'A',
    (s, cx) => {
      const kx = cx + 2 * M;
      s.rect(cx - 1.5 * M, 1.5 * M, 4.5 * M, 3 * M, { dash: 'dash', width: 0.6 });
      s.line(cx, M, cx, 5 * M);
      throttle(s, cx, 3 * M);
      adjustable(s, cx, 3 * M, 2.5 * M);
      s.path([cx, 2 * M, kx, 2 * M]).path([cx, 4 * M, kx, 4 * M]);
      checkLine(s, kx, 2 * M, 4 * M, 'n', 2.5);
    },
    { w: 5 * M, cx: 2 * M },
  ).done();
}

/**
 * Válvula de pressão (caixa com seta). Fechada em repouso: seta deslocada de
 * 1 M; aberta: alinhada. A seta anda com `x` (abertura 0 a 1).
 */
export interface PressureOpts {
  inlet: string;
  outlet: string;
  dIn?: string;
  dOut?: string;
  normallyOpen: boolean;
  /** Pilotagem: da entrada, da saída ou externa (nome do conector). */
  pilot: 'inlet' | 'outlet' | { name: string; designation?: string };
  /** Segunda pilotagem externa, do mesmo lado, acima (contrabalanço). */
  pilot2?: { name: string; designation?: string };
  variable: boolean;
  /** Conector de escape ou dreno (embaixo, à direita). */
  drain?: { name: string; designation?: string };
  /** Pilotagem do lado da mola (compensadoras). */
  springPilot?: { name: string; designation?: string };
  x?: string;
  gauge?: boolean;
  /** Retenção em paralelo, livre da saída para a entrada. */
  bypassCheck?: boolean;
  frame?: boolean;
  /** Escape para a atmosfera (redutora com alívio). */
  exhaust?: boolean;
  /** Solenoide proporcional no lugar da mola, com o rótulo deste nome. */
  solenoid?: string;
  /** Saída mostrada à direita (pressão de ajuste, em bar). */
  setDisplay?: string;
}

/** Solenoide proporcional (seta inclinada) de (x, cy − M), rótulo à direita. */
export function propSolenoid(s: Sym, x: number, cy: number, name: string): void {
  s.rect(x, cy - M, 1.5 * M, 2 * M);
  s.line(x, cy + M, x + 1.5 * M, cy - M);
  s.line(x + 0.2 * M, cy - 0.6 * M, x + 1.3 * M, cy + 0.6 * M, { end: 'arrow', width: 0.7 });
  s.label(name, 'prop-electric-label', x + 2 * M, cy, 'e');
}

export function pressureValve(d: FluidDomain, o: PressureOpts): SymbolDef {
  const s = new Sym((o.springPilot ? 10 : 8) * M + (o.bypassCheck ? 2 * M : 0), 6 * M);
  const bx = 2 * M;
  const cx = 4 * M;
  const top = M;
  const cy = 3 * M;
  if (o.frame) s.rect(M - 2, 2, 7 * M + 4, 6 * M - 4, { dash: 'dash', width: 0.6 });
  s.rect(bx, top, 4 * M, 4 * M);
  port(s, d, o.inlet, cx, 5 * M, 's', o.dIn);
  port(s, d, o.outlet, cx, M, 'n', o.dOut);
  // Mola (ou solenoide proporcional) à direita.
  if (o.solenoid) propSolenoid(s, bx + 4 * M, cy, o.solenoid);
  else spring(s, bx + 4 * M, cy - 4, 2 * M, 8);
  if (o.variable) adjustable(s, bx + 5 * M, cy, 2.5 * M);
  if (o.setDisplay) s.display({ v: o.setDisplay, x: bx + 4 * M, y: 6 * M, size: 4, scale: 1e-5, decimals: 1, suffix: ' bar', align: 'left' });
  // Pilotagem pela esquerda.
  const lx = M;
  if (o.pilot === 'inlet') pilotLine(s, [cx, 5.5 * M, lx, 5.5 * M, lx, cy, bx, cy]);
  else if (o.pilot === 'outlet') pilotLine(s, [cx, 0.5 * M, lx, 0.5 * M, lx, cy, bx, cy]);
  else {
    pilotLine(s, [lx, cy, bx, cy]);
    port(s, d, o.pilot.name, lx, cy, 'w', o.pilot.designation, M);
  }
  triangle(s, bx + 3, cy, 4, 'e', solid(d));
  if (o.pilot2) {
    pilotLine(s, [lx, 2 * M, bx, 2 * M]);
    port(s, d, o.pilot2.name, lx, 2 * M, 'w', o.pilot2.designation, M);
    triangle(s, bx + 3, 2 * M, 4, 'e', solid(d));
  }
  if (o.springPilot) {
    const rx = bx + 6 * M;
    pilotLine(s, [bx + 4 * M, cy + 6, rx + M, cy + 6]);
    port(s, d, o.springPilot.name, rx + M, cy + 6, 'e', o.springPilot.designation, M);
  }
  if (o.drain) {
    const dx = cx + M;
    s.path([dx, 5 * M, dx, 5 * M + 3]);
    port(s, d, o.drain.name, dx, 5 * M, 's', o.drain.designation);
  }
  if (o.bypassCheck) {
    const kx = 9 * M;
    s.path([cx, 5.5 * M, kx, 5.5 * M, kx, 4 * M]).path([kx, 2 * M, kx, 0.5 * M, cx, 0.5 * M]);
    checkLine(s, kx, 2 * M, 4 * M, 's', 2.5);
  }
  if (o.exhaust) {
    s.line(cx + M, 5 * M, cx + M, 5 * M + 2);
    triangle(s, cx + M, 5 * M + 4.5, 5, 's', false);
  }
  if (o.gauge) {
    s.line(cx, 0.5 * M, cx + 2 * M, 0.5 * M);
    s.circle(cx + 2.8 * M, 0.5 * M, 0.8 * M);
    s.display({ v: 'p', x: cx + 2.8 * M, y: -0.8 * M, size: 4, scale: 1e-5, decimals: 1, suffix: ' bar' });
  }
  // Seta interna móvel.
  const v = o.x ?? 'PIC_x';
  s.layer('Spool', { move: { x: { v, k: -M, base: 1 } } });
  s.restValue(v, o.normallyOpen ? 1 : 0);
  s.line(cx, top + 4 * M, cx, top, { end: 'arrow' });
  if (o.drain && !o.normallyOpen) blocked(s, cx + M, top + 4 * M, 'n');
  return s.done();
}

/**
 * Alternadora, simultaneidade e escape rápido: corpo horizontal, entradas nas
 * pontas, saída em cima. `names` e `des`: conectores esquerda, saída e direita.
 */
export function logicValve(
  kind: 'or' | 'and' | 'exhaust',
  d: FluidDomain = 'pneumatic',
  names: [string, string, string] = ['C1', 'C2', 'C3'],
  des: [string, string, string] = ['1', '2', '1'],
): SymbolDef {
  const s = new Sym(8 * M, 5 * M);
  const cy = 3 * M;
  s.rect(2 * M, cy - M, 4 * M, 2 * M);
  port(s, d, names[0], 2 * M, cy, 'w', des[0], M);
  port(s, d, names[1], 4 * M, cy - M, 'n', des[1], 2 * M);
  if (kind === 'exhaust') {
    triangle(s, 6 * M + 4, cy, 6, 'e', false);
    s.line(6 * M, cy, 6 * M + 1.5, cy);
    s.circle(3 * M, cy, 3);
    s.line(4 * M, cy - M, 4 * M, cy + M);
  } else {
    port(s, d, names[2], 6 * M, cy, 'e', des[2], M);
    if (kind === 'or') {
      s.path([2 * M + 3, cy - 5, 2 * M + 7, cy, 2 * M + 3, cy + 5]);
      s.path([6 * M - 3, cy - 5, 6 * M - 7, cy, 6 * M - 3, cy + 5]);
      s.circle(4 * M, cy, 3.5);
    } else {
      s.rect(3 * M + 2, cy - 4, 2 * M - 4, 8);
      s.line(2 * M, cy, 3 * M + 2, cy).line(5 * M - 2, cy, 6 * M, cy);
    }
  }
  return s.done();
}

/**
 * Temporizador: válvula 3/2 com retardo (estrangulamento, retenção e volume)
 * na pilotagem. `group`: versão de grupo (D123), pilotada pela própria
 * alimentação C1, sem PL nem mostrador do tempo.
 */
function timer(normallyOpen: boolean, group = false): SymbolDef {
  const s = new Sym(15 * M, 8 * M);
  s.rect(M - 2, 1, 14 * M, 7 * M + 2, { dash: 'dash', width: 0.6 });
  // Válvula 3/2 com mola à direita, posição normal na caixa da direita.
  const bx = 7 * M;
  const W = 4 * M;
  const top = 2 * M;
  port(s, 'pneumatic', 'C2', bx + W + M, top, 'n', '2', 2 * M);
  port(s, 'pneumatic', 'C1', bx + W + M, top + W, 's', '1', 2 * M);
  port(s, 'pneumatic', 'C3', bx + W + 3 * M, top + W, 's', '3', 2 * M);
  // Comutada (1): a caixa da esquerda passa para baixo dos conectores.
  s.layer('Spool', { move: { x: { v: group ? 'PIC_DV_x' : 'PIC_x', k: W } } });
  for (let k = 0; k < 2; k++) {
    const x = bx + k * W;
    s.rect(x, top, W, W);
    const open12 = normallyOpen ? k === 1 : k === 0;
    if (open12) {
      s.line(x + M, top + W, x + M, top, { end: 'arrow' });
      blocked(s, x + 3 * M, top + W, 'n');
    } else {
      s.line(x + M, top, x + 3 * M, top + W, { end: 'arrow' });
      blocked(s, x + M, top + W, 'n');
    }
  }
  spring(s, bx + 2 * W, top + M, 2 * M, 2 * M);
  triangle(s, bx - 3, top + 2 * M, 5, 'e', false);
  s.on('StaticLayer');
  // Pilotagem com retardo: volume, retenção e estrangulamento.
  s.circle(4 * M, top + 4.2 * M, 1.2 * M);
  pilotLine(s, [4 * M, top + 3 * M, 4 * M, top + 2 * M, bx - 6, top + 2 * M]);
  s.line(2 * M, top + 2 * M, 2 * M, top + 4 * M);
  throttle(s, 2 * M, top + 3 * M, 3, 0.8);
  adjustable(s, 2 * M, top + 3 * M, 2 * M);
  if (normallyOpen && !group) {
    port(s, 'pneumatic', 'PL', 2 * M, top + 4 * M, 's', '10', 2 * M);
  } else {
    s.path([2 * M, top + 4 * M, 2 * M, top + 6 * M, bx + W + M, top + 6 * M], { dash: 'dash' });
  }
  s.line(2 * M, top + 2 * M, 4 * M, top + 2 * M, { dash: 'dash' });
  if (!group) s.display({ v: 'switchingTimeRel', x: 4 * M, y: top + 0.5 * M, size: 4, decimals: 1, suffix: ' s', abs: true });
  return s.done();
}

/** Contador pneumático: válvula 3/2 com contagem regressiva; C3 conta, C4 repõe. */
function counter(): SymbolDef {
  const s = new Sym(12 * M, 9 * M);
  s.rect(M, M, 10 * M, 7 * M);
  s.text(6 * M, 3 * M, '0 0 0', 6, { bold: true });
  port(s, 'pneumatic', 'C2', 8 * M, M, 'n', '2');
  port(s, 'pneumatic', 'C1', 8 * M, 8 * M, 's', '1');
  port(s, 'pneumatic', 'C3', M, 4 * M, 'w', '12');
  port(s, 'pneumatic', 'C4', M, 6 * M, 'w', '10');
  s.line(7 * M, 7 * M, 9 * M, 5 * M, { end: 'arrow' });
  s.display({ v: 'counterOut', x: 6 * M, y: 3 * M, size: 6, decimals: 0 });
  return s.done();
}

/** Reguladora de fluxo de 2 vias com compensador (seta inclinada sobre o estrangulamento). */
function flowControl(d: FluidDomain, inlet: string, outlet: string, withCheck: boolean): SymbolDef {
  return inline(
    d,
    inlet,
    outlet,
    (s, cx) => {
      s.rect(cx - 1.5 * M, 1.5 * M, 3 * M, 3 * M);
      s.line(cx, M, cx, 5 * M);
      throttle(s, cx, 3 * M, 4, 1);
      adjustable(s, cx, 3 * M, 2.5 * M);
      s.line(cx + M, 1.8 * M, cx + M, 2.6 * M, { end: 'arrow' });
      if (withCheck) {
        const kx = cx + 2.5 * M;
        s.path([cx, 0.5 * M + 3, kx, 0.5 * M + 3, kx, 2 * M]).path([kx, 4 * M, kx, 5.5 * M - 3, cx, 5.5 * M - 3]);
        checkLine(s, kx, 2 * M, 4 * M, 's', 2.5);
      }
    },
    { w: withCheck ? 6 * M : 4 * M, cx: 2 * M, dIn: inlet, dOut: outlet },
  ).done();
}

export function registerFluidValves(r: SymbolRegistry): void {
  const both = (pneu: string[], hyd: string[]) => [...pneu.map((x) => `Pneu.${x}`), ...hyd.map((x) => `Hyd.${x}`)];
  r.register(both(['FlowValve.Nozzle01'], ['FlowValve.Orifice01']), (c) => restriction(domainOf(c.classId), 'throttle', false));
  r.register(both(['FlowValve.Nozzle02'], ['FlowValve.Orifice02']), (c) => restriction(domainOf(c.classId), 'orifice', false));
  r.register(both(['FlowValve.NozzleVariable01'], ['FlowValve.ThrottleValve']), (c) => restriction(domainOf(c.classId), 'throttle', true));
  r.register(both(['FlowValve.NozzleVariable02'], ['FlowValve.ThrottleValve02']), (c) => restriction(domainOf(c.classId), 'orifice', true));
  r.register(both(['FlowValve.ThrottleCheckValve'], ['FlowValve.ThrottleCheckValve']), (c) => throttleCheck(domainOf(c.classId)));
  r.register('Hyd.FlowValve.FlowControlValve2Way01', () => flowControl('hydraulic', 'P', 'A', false));
  r.register('Hyd.FlowValve.FlowControlValve2Way02', () => flowControl('hydraulic', 'A', 'B', true));
  r.register('Hyd.FlowValve.FlowControlValve3Way01', () => {
    const s = inline(
      'hydraulic',
      'A',
      'B',
      (s, cx) => {
        s.rect(cx - 1.5 * M, 1.5 * M, 3 * M, 3 * M);
        s.line(cx, M, cx, 5 * M);
        throttle(s, cx, 3 * M, 4, 1);
        adjustable(s, cx, 3 * M, 2.5 * M);
        s.line(cx, 4 * M, cx + 2 * M, 4 * M);
        port(s, 'hydraulic', 'C', cx + 2 * M, 4 * M, 's', 'C');
      },
      { w: 6 * M, cx: 2 * M, dIn: 'A', dOut: 'B' },
    );
    return s.done();
  });
  r.register('Hyd.FlowValve.ShutoffValve', () =>
    inline(
      'hydraulic',
      'A',
      'B',
      (s, cx) => {
        s.line(cx, M, cx, 2 * M).line(cx, 4 * M, cx, 5 * M);
        s.poly([cx - 4, 2 * M, cx + 4, 2 * M, cx - 4, 4 * M, cx + 4, 4 * M]);
        s.line(cx + 4, 3 * M, cx + 2 * M, 3 * M);
        s.line(cx + 2 * M, 3 * M - 4, cx + 2 * M, 3 * M + 4);
      },
      { w: 5 * M, cx: 2 * M },
    ).done(),
  );

  r.register(both(['ShutoffValve.CheckValve01'], ['ShutoffValve.CheckValve01']), (c) => checkValve(domainOf(c.classId)));
  r.register(both(['ShutoffValve.CheckValve02'], ['ShutoffValve.CheckValve02']), (c) => checkValve(domainOf(c.classId), { spring: true }));
  r.register(both(['ShutoffValve.CheckValvePilotToClose01', 'ShutoffValve.CheckValvePilotToClose02'], ['ShutoffValve.CheckValvePilotToClose01', 'ShutoffValve.CheckValvePilotToClose02']), (c) =>
    checkValve(domainOf(c.classId), { pilot: 'close', spring: c.classId.endsWith('02') }),
  );
  r.register(
    both(['ShutoffValve.CheckValvePilotToOpen01', 'ShutoffValve.CheckValvePilotToOpen01FS4', 'ShutoffValve.CheckValvePilotToOpen02'], ['ShutoffValve.CheckValvePilotToOpen01', 'ShutoffValve.CheckValvePilotToOpen02']),
    (c) => checkValve(domainOf(c.classId), { pilot: 'open', spring: c.classId.endsWith('02') }),
  );
  r.register('Pneu.ShutoffValve.ShuttleValve', () => logicValve('or'));
  r.register('Pneu.ShutoffValve.TwoPressureValve', () => logicValve('and'));
  r.register('Pneu.ShutoffValve.QuickExhaust', () => logicValve('exhaust'));
  r.register('Pneu.ShutoffValve.Timer1', () => timer(false));
  r.register('Pneu.ShutoffValve.Timer2', () => timer(true));
  r.register('Pneu.ValveGroup.Timer3', () => timer(false, true));
  r.register('Pneu.ValveGroup.Timer4', () => timer(true, true));
  r.register('Pneu.ShutoffValve.PneumaticCounter', () => counter());

  // Pneumática: B é a entrada (1) e A a saída (2) nas redutoras e compensadoras.
  const pIn = { inlet: 'B', outlet: 'A', dIn: '1', dOut: '2' };
  r.register(['Pneu.PressureValve.PressureRegulator2Way01', 'Pneu.PressureValve.PressureRegulator2Way02'], (c) =>
    pressureValve('pneumatic', { ...pIn, normallyOpen: true, pilot: 'outlet', variable: c.classId.endsWith('02') }),
  );
  r.register(['Pneu.PressureValve.PressureReducingValve01', 'Pneu.PressureValve.PressureReducingValve02', 'Pneu.PressureValve.PressureReducingValve03'], (c) =>
    pressureValve('pneumatic', { ...pIn, normallyOpen: true, pilot: 'outlet', variable: !c.classId.endsWith('01'), gauge: c.classId.endsWith('03'), exhaust: true }),
  );
  r.register(['Pneu.PressureValve.PressureCompensatorOpener01', 'Pneu.PressureValve.PressureCompensatorOpener02'], (c) =>
    pressureValve('pneumatic', { ...pIn, normallyOpen: false, pilot: { name: 'X', designation: 'X' }, springPilot: { name: 'XS' }, variable: c.classId.endsWith('02') }),
  );
  r.register(['Pneu.PressureValve.PressureCompensatorCloser01', 'Pneu.PressureValve.PressureCompensatorCloser02'], (c) =>
    pressureValve('pneumatic', { ...pIn, normallyOpen: true, pilot: { name: 'X', designation: 'X' }, springPilot: { name: 'XS' }, variable: c.classId.endsWith('02') }),
  );
  // Válvula de vácuo: a parte de pressão da sequência pilotada pelo vácuo em C3 (D124).
  r.register('Pneu.Vacuum.VacuumActuator', () =>
    pressureValve('pneumatic', { inlet: 'C1', outlet: 'C2', dIn: '1', dOut: '2', normallyOpen: false, pilot: { name: 'C3', designation: '1v' }, variable: true, x: 'PIC_DV_x', frame: true }),
  );
  r.register('Pneu.Vacuum.VacuumEfficiencyValve', () => efficiencyValve());
  r.register('Pneu.PressureValve.PressureSequenceValve', () =>
    pressureValve('pneumatic', { inlet: 'C1', outlet: 'C2', dIn: '1', dOut: '2', normallyOpen: false, pilot: { name: 'C12', designation: '12' }, variable: true, x: 'PIC_DV_x', frame: true }),
  );

  const hIn = { inlet: 'P', outlet: 'T', dIn: 'P', dOut: 'T' };
  r.register('Hyd.PressureValve.PressureReliefValve01', () => pressureValve('hydraulic', { ...hIn, normallyOpen: false, pilot: 'inlet', variable: true }));
  r.register('Hyd.PressureValve.PressureReliefValve02', () =>
    pressureValve('hydraulic', { ...hIn, normallyOpen: false, pilot: 'inlet', variable: true, x: 'PIC_PV_x', bypassCheck: true }),
  );
  r.register('Hyd.PressureValve.PressureReliefValvePiloted01', () =>
    pressureValve('hydraulic', { inlet: 'A', outlet: 'B', dIn: 'A', dOut: 'B', normallyOpen: false, pilot: 'inlet', variable: true, frame: true }),
  );
  r.register('Hyd.PressureValve.PressureReliefValvePiloted02', () =>
    pressureValve('hydraulic', { inlet: 'A', outlet: 'B', dIn: 'A', dOut: 'B', normallyOpen: false, pilot: { name: 'X', designation: 'X' }, variable: true, frame: true }),
  );
  r.register('Hyd.PressureValve.PressureReliefValvePiloted03', () =>
    pressureValve('hydraulic', { ...hIn, normallyOpen: false, pilot: { name: 'X', designation: 'X' }, drain: { name: 'Y', designation: 'Y' }, variable: true, frame: true }),
  );
  r.register(['Hyd.PressureValve.PressureSequenceValve01', 'Hyd.PressureValve.PressureSequenceValve02'], () =>
    pressureValve('hydraulic', { inlet: 'P', outlet: 'A', dIn: 'P', dOut: 'A', normallyOpen: false, pilot: { name: 'X', designation: 'X' }, variable: true }),
  );
  r.register(['Hyd.PressureValve.PressureRegulator2Way01', 'Hyd.PressureValve.PressureRegulator2Way02'], (c) =>
    pressureValve('hydraulic', { inlet: 'B', outlet: 'A', dIn: 'B', dOut: 'A', normallyOpen: true, pilot: 'outlet', variable: c.classId.endsWith('02') }),
  );
  r.register('Hyd.PressureValve.PressureRegulator3Way', () =>
    pressureValve('hydraulic', { inlet: 'P', outlet: 'A', dIn: 'P', dOut: 'A', normallyOpen: true, pilot: 'outlet', variable: true, drain: { name: 'T', designation: 'T' } }),
  );
}
