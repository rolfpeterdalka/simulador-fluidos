/**
 * Relés fora do núcleo mínimo (IEC 60617-07): bobinas AC, relé de impulso,
 * relés com contato próprio, injetor, temporizadores de três pinos, relé de
 * duas bobinas, pisca alerta, relé do limpador e limitador de partida.
 */
import { above, below, Sym } from '../draw.ts';
import type { SymbolRegistry } from '../registry.ts';
import { M, type Condition, type SymbolDef } from '../types.ts';
import { ACTIVE, TEXT } from './electric-kit.ts';

const LIT = { fill: 'rgba(208,0,0,0.25)', color: 'transparent' };
const PICKED: Condition = { or: [{ v: 'mode', op: '=', value: 1 }, { v: 'mode', op: '=', value: 2 }] };
const CLOSED: Condition = { v: 'mode', op: '=', value: 2 };
const OPEN: Condition = { v: 'mode', op: '!=', value: 2 };

type Delay = 'none' | 'on' | 'off';

/** Bobina retangular em pé entre (cx, 0) e (cx, h) com marca de retardo à direita. */
function coilBody(s: Sym, cx: number, a: string, b: string, delay: Delay, lit: Condition, mark = ''): void {
  const h = s.height;
  s.line(cx, 0, cx, 2 * M).line(cx, 4 * M, cx, h);
  s.pin(a, 'electric', cx, 0, 'n', a).pin(b, 'electric', cx, h, 's', b);
  s.text(cx - 1.5, 3, a, TEXT, { align: 'right' }).text(cx - 1.5, h - 3, b, TEXT, { align: 'right' });
  s.when(`Active${cx}`, lit);
  s.rect(cx - 1.5 * M, 2 * M, 3 * M, 2 * M, LIT);
  s.on('StaticLayer');
  s.rect(cx - 1.5 * M, 2 * M, 3 * M, 2 * M);
  if (mark) s.text(cx, 3 * M, mark, 6);
  if (delay !== 'none') {
    const bx = cx + 1.5 * M;
    s.rect(bx, 2 * M, 2 * M, 2 * M, delay === 'off' ? { fill: 'stroke' } : {});
    if (delay === 'on') s.line(bx, 2 * M, bx + 2 * M, 4 * M).line(bx, 4 * M, bx + 2 * M, 2 * M);
    s.display({ v: 'switchingTimeRel', x: bx + M, y: 5 * M, size: 4, decimals: 1, suffix: ' s', abs: true });
  }
}

/** Contato fechador ou abridor em pé de (x, top) a (x, bottom), pelo estado `mode` = 2. */
function blade(s: Sym, x: number, top: number, bottom: number, make: boolean, id: string): void {
  const y1 = top + 1.6 * M;
  const y2 = bottom - 1.6 * M;
  s.line(x, top, x, y1).line(x, y2, x, bottom);
  if (!make) s.line(x, y1, x + 4, y1);
  s.when(`${id}Open`, make ? OPEN : CLOSED).line(x, y2, x - 5, y1 + 1, { width: 1 });
  s.when(`${id}Closed`, make ? CLOSED : OPEN).line(x, y2, make ? x : x + 4, y1, { width: 1, color: ACTIVE });
  s.on('StaticLayer');
}

function acCoil(delay: Delay): SymbolDef {
  const s = new Sym(delay === 'none' ? 6 * M : 8 * M, 6 * M);
  coilBody(s, 2 * M, 'A1', 'A2', delay, PICKED, '~');
  s.display({ v: 'R', x: 2 * M + 2, y: 5 * M, size: 3.5, decimals: 0, suffix: ' Ω', align: 'left' });
  s.label('S', 'electric-label', s.width - M, 3 * M);
  return s.done();
}

/** Relé de impulso AC: bobina C1–C2 com a marca de impulso e o contato entre os dois C4. */
function pulseRelay(): SymbolDef {
  const s = new Sym(7 * M, 6 * M);
  coilBody(s, 2 * M, 'C1', 'C2', 'none', { v: 'mode', op: '=', value: 2 }, '');
  s.path([1.2 * M, 3.6 * M, 1.7 * M, 3.6 * M, 1.7 * M, 2.4 * M, 2.3 * M, 2.4 * M, 2.3 * M, 3.6 * M, 2.8 * M, 3.6 * M], { width: 0.6 });
  s.pin('C4', 'electric', 5 * M, 0, 'n', '3').pin('C4', 'electric', 5 * M, 6 * M, 's', '4');
  blade(s, 5 * M, 0, 6 * M, true, 'K');
  s.line(3.5 * M, 3 * M, 5 * M - 3, 3 * M, { dash: 'dash', width: 0.7 });
  return s.done();
}

/** Relé AC com retardo no desligamento e contato fechador próprio C3–C4. */
function delayOffRelay(): SymbolDef {
  const s = new Sym(10 * M, 6 * M);
  coilBody(s, 2 * M, 'L', 'N', 'off', PICKED, '~');
  s.pin('C3', 'electric', 8 * M, 0, 'n', 'C3').pin('C4', 'electric', 8 * M, 6 * M, 's', 'C4');
  blade(s, 8 * M, 0, 6 * M, true, 'K');
  s.line(5.5 * M, 3 * M, 8 * M - 3, 3 * M, { dash: 'dash', width: 0.7 });
  return s.done();
}

/** Relé com contato próprio: bobina C1–C2 à esquerda; contato C3 embaixo, C4 (e C5) em cima. */
function ownContactRelay(kind: 'make' | 'break' | 'changeover'): SymbolDef {
  const s = new Sym(8 * M, 6 * M);
  s.rect(0.3 * M, 0.8 * M, 7.4 * M, 4.4 * M, { dash: 'dash', width: 0.5 });
  coilBody(s, 2 * M, 'C1', 'C2', 'none', CLOSED, '');
  s.display({ v: 'i', x: 2 * M + 2, y: 5.6 * M, size: 3.5, decimals: 3, suffix: ' A', align: 'left' });
  s.pin('C3', 'electric', 5 * M, 6 * M, 's', 'C3');
  if (kind === 'changeover') {
    s.pin('C4', 'electric', 5 * M, 0, 'n', 'C4').pin('C5', 'electric', 7 * M, 0, 'n', 'C5');
    s.line(5 * M, 6 * M, 5 * M, 4 * M).line(5 * M, 0, 5 * M, 1.6 * M).line(7 * M, 0, 7 * M, 2 * M).line(7 * M, 2 * M, 5.6 * M, 2 * M);
    s.when('KOpen', OPEN).line(5 * M, 4 * M, 5.6 * M, 2 * M, { width: 1 });
    s.when('KClosed', CLOSED).line(5 * M, 4 * M, 5 * M, 1.6 * M, { width: 1, color: ACTIVE });
    s.on('StaticLayer');
  } else {
    s.pin('C4', 'electric', 5 * M, 0, 'n', 'C4');
    blade(s, 5 * M, 0, 6 * M, kind === 'make', 'K');
  }
  s.line(3.5 * M, 3 * M, 5 * M - 3, 3 * M, { dash: 'dash', width: 0.7 });
  return s.done();
}

/** Injetor: bobina com o bico pulverizando embaixo. */
function injector(): SymbolDef {
  const s = new Sym(6 * M, 6 * M);
  coilBody(s, 2 * M, 'p', 'n', 'none', CLOSED, '');
  s.poly([3.5 * M + 2, 2.4 * M, 5.5 * M, 2.4 * M, 4.5 * M + 1, 3.4 * M]);
  s.when('Spray', CLOSED);
  for (const dx of [-4, 0, 4]) s.line(4.5 * M + 1, 3.6 * M, 4.5 * M + 1 + dx, 4.8 * M, { width: 0.6, color: '#2060ff' });
  s.on('StaticLayer');
  return s.done();
}

/** Temporizador de três pinos: bobina A1–A2 com retardo e a entrada de comando B1. */
function timer3(delay: Delay): SymbolDef {
  const s = new Sym(8 * M, 6 * M);
  coilBody(s, 2 * M, 'A1', 'A2', delay, PICKED, '');
  s.path([6 * M, 0, 6 * M, M, 4.5 * M, M, 4.5 * M, 2 * M]).pin('B1', 'electric', 6 * M, 0, 'n', 'B1');
  s.text(6 * M + 1.5, 3, 'B1', TEXT, { align: 'left' });
  s.label('S', 'electric-label', 7 * M, 3 * M);
  return s.done();
}

/** Relé de duas bobinas (biestável): liga em A1–A2, desliga em B1–B2. */
function twoCoils(): SymbolDef {
  const s = new Sym(9 * M, 6 * M);
  coilBody(s, 2 * M, 'A1', 'A2', 'none', above('mode', 1.5), 'I');
  coilBody(s, 6 * M, 'B1', 'B2', 'none', below('mode', 1.5), '0');
  s.label('S', 'electric-label', 8.4 * M, 0.6 * M);
  return s.done();
}

/** Pisca alerta: caixa com 49 e 49a em cima e 31 embaixo, onda retangular dentro. */
function flasher(): SymbolDef {
  const s = new Sym(6 * M, 6 * M);
  s.rect(M, M, 4 * M, 4 * M);
  s.line(2 * M, 0, 2 * M, M).pin('P49', 'electric', 2 * M, 0, 'n', '49');
  s.line(4 * M, 0, 4 * M, M).pin('P49a', 'electric', 4 * M, 0, 'n', '49a');
  s.line(3 * M, 5 * M, 3 * M, 6 * M).pin('P31', 'electric', 3 * M, 6 * M, 's', '31');
  s.text(2 * M, 1.6 * M, '49', 3.5).text(4 * M, 1.6 * M, '49a', 3.5).text(3 * M, 4.4 * M, '31', 3.5);
  s.path([1.6 * M, 3.4 * M, 2.2 * M, 3.4 * M, 2.2 * M, 2.6 * M, 3 * M, 2.6 * M, 3 * M, 3.4 * M, 3.8 * M, 3.4 * M, 3.8 * M, 2.6 * M, 4.4 * M, 2.6 * M], { width: 0.7 });
  return s.done();
}

/** Relé de intervalo do limpador: caixa com I e T à esquerda, 15 em cima, 31 embaixo, 53M e 53S à direita. */
function wiperRelay(): SymbolDef {
  const s = new Sym(8 * M, 8 * M);
  s.rect(M, M, 6 * M, 6 * M);
  s.when('Active', above('mode', 0.5));
  s.rect(M + 1, M + 1, 6 * M - 2, 6 * M - 2, LIT);
  s.on('StaticLayer');
  const pins: [string, number, number, 'n' | 's' | 'e' | 'w', string][] = [
    ['PI', 0, 3 * M, 'w', 'I'],
    ['PT', 0, 5 * M, 'w', 'T'],
    ['P15', 4 * M, 0, 'n', '15'],
    ['P31', 4 * M, 8 * M, 's', '31'],
    ['P53M', 8 * M, 3 * M, 'e', '53M'],
    ['P53S', 8 * M, 5 * M, 'e', '53S'],
  ];
  for (const [name, x, y, dir, text] of pins) {
    const [x2, y2] = dir === 'w' ? [M, y] : dir === 'e' ? [7 * M, y] : dir === 'n' ? [x, M] : [x, 7 * M];
    s.line(x, y, x2, y2).pin(name, 'electric', x, y, dir, text);
    const [tx, ty, align] = dir === 'w' ? [M + 2, y, 'left'] : dir === 'e' ? [7 * M - 2, y, 'right'] : dir === 'n' ? [x, M + 4, 'center'] : [x, 7 * M - 4, 'center'];
    s.text(tx, ty, text, 3.5, { align: align as 'left' | 'right' | 'center' });
  }
  s.text(4 * M, 4 * M, 'J', 6);
  return s.done();
}

/** Limitador de corrente de partida: caminho pL–nL com "I ≤" e o contato pC–nC fechado enquanto limita. */
function currentLimiter(): SymbolDef {
  const s = new Sym(8 * M, 6 * M);
  s.line(2 * M, 0, 2 * M, 1.5 * M).line(2 * M, 4.5 * M, 2 * M, 6 * M);
  s.pin('pL', 'electric', 2 * M, 0, 'n', 'pL').pin('nL', 'electric', 2 * M, 6 * M, 's', 'nL');
  s.when('Active', above('active', 0.5));
  s.rect(M, 1.5 * M, 2 * M, 3 * M, LIT);
  s.on('StaticLayer');
  s.rect(M, 1.5 * M, 2 * M, 3 * M);
  s.text(2 * M, 3 * M, 'I≤', 4.5);
  s.pin('pC', 'electric', 6 * M, 0, 'n', 'pC').pin('nC', 'electric', 6 * M, 6 * M, 's', 'nC');
  const y1 = 1.6 * M;
  const y2 = 4.4 * M;
  s.line(6 * M, 0, 6 * M, y1).line(6 * M, y2, 6 * M, 6 * M);
  s.when('COpen', below('active', 0.5)).line(6 * M, y2, 6 * M - 5, y1 + 1, { width: 1 });
  s.when('CClosed', above('active', 0.5)).line(6 * M, y2, 6 * M, y1, { width: 1, color: ACTIVE });
  s.on('StaticLayer');
  s.line(3 * M, 3 * M, 6 * M - 3, 3 * M, { dash: 'dash', width: 0.7 });
  return s.done();
}

export function registerElectricRelays(r: SymbolRegistry): void {
  const rl = (name: string) => `ET.Relay.${name}`;
  r.register(rl('RelayCoil_AC'), () => acCoil('none'));
  r.register(rl('RelayCoilDelayOn_AC'), () => acCoil('on'));
  r.register(rl('RelayCoilDelayOff_AC'), () => acCoil('off'));
  r.register(rl('PulseRelayAC'), () => pulseRelay());
  r.register(rl('RelayDelayOff_AC'), () => delayOffRelay());
  r.register(rl('RelayWithMakeContact'), () => ownContactRelay('make'));
  r.register(rl('RelayWithBreakContact'), () => ownContactRelay('break'));
  r.register(rl('RelayWithChangeoverContact'), () => ownContactRelay('changeover'));
  r.register(rl('Injector'), () => injector());
  r.register(rl('RelayCoil3PinsDelayOn'), () => timer3('on'));
  r.register(rl('RelayCoil3PinsDelayOff'), () => timer3('off'));
  r.register(rl('Relay2Coils'), () => twoCoils());
  r.register(rl('FlasherUnit'), () => flasher());
  r.register(rl('WindshieldWiperRelay'), () => wiperRelay());
  r.register(rl('StartingCurrentLimiter'), () => currentLimiter());
}
