/**
 * Chaves e proteções fora do núcleo mínimo (IEC 60617-07): contatos com
 * repique, chaves de vários polos e de posições, disjuntores, relé de
 * proteção do motor, diferenciais, termostatos, pressostatos, plugue e
 * tomada e relé de segurança. As chaves sem saída de estado (seletores,
 * comutadoras de escada, chave em série) ficam desenhadas em repouso.
 */
import { above, below, Sym } from '../draw.ts';
import type { SymbolRegistry } from '../registry.ts';
import { M, type Condition, type SymbolDef } from '../types.ts';
import { ACTIVE, TEXT } from './electric-kit.ts';
import { contact } from './electric-switches.ts';

const LIT = { fill: 'rgba(208,0,0,0.25)', color: 'transparent' };
const flag = (v: string): [Condition, Condition] => [below(v, 0.5), above(v, 0.5)];
const is = (v: string, value: number): [Condition, Condition] => [{ v, op: '!=', value }, { v, op: '=', value }];

interface Pole {
  a: string;
  b: string;
  dA?: string;
  dB?: string;
}

/**
 * Polo em pé de (x, 0) a (x, altura): fixo em cima, lâmina embaixo. `state` dá
 * as condições de repouso e de acionado; sem ele, só o repouso.
 */
function pole(s: Sym, x: number, p: Pole, id: string, state?: [Condition, Condition], opts: { brk?: boolean; mark?: 'cross' | 'bar' } = {}): void {
  const h = s.height;
  const y1 = 2 * M;
  const y2 = 4 * M;
  s.line(x, 0, x, y1).line(x, y2, x, h);
  s.pin(p.a, 'electric', x, 0, 'n', p.dA).pin(p.b, 'electric', x, h, 's', p.dB);
  if (p.dA) s.text(x + 1.5, 3, p.dA, TEXT, { align: 'left' });
  if (p.dB) s.text(x + 1.5, h - 3, p.dB, TEXT, { align: 'left' });
  if (opts.brk) s.line(x, y1, x + 5, y1);
  if (opts.mark === 'cross') s.line(x - 2, y1 - 2, x + 2, y1 + 2).line(x - 2, y1 + 2, x + 2, y1 - 2);
  if (opts.mark === 'bar') s.line(x - 3, y1, x + 3, y1);
  const rest: [number, number] = opts.brk ? [x + 6, y1 - 2] : [x - 6, y1 + 1];
  const act: [number, number] = opts.brk ? [x - 6, y1 + 1] : [x, y1];
  if (state) {
    s.when(`${id}Rest`, state[0]).line(x, y2, rest[0], rest[1], { width: 1.2 });
    s.when(`${id}Act`, state[1]).line(x, y2, act[0], act[1], { width: 1.2, color: ACTIVE });
    s.on('StaticLayer');
  } else s.line(x, y2, rest[0], rest[1], { width: 1.2 });
}

/** Linha de comando tracejada de `x1` até o último polo, na altura das lâminas. */
function command(s: Sym, x1: number, x2: number, y: number): void {
  s.line(x1, y, x2, y, { dash: 'dash', width: 0.7 });
}

/** Pares de polos (C1–C2, C3–C4, …) a partir de x0, com espaçamento 2 M. */
function poles(n: number, x0: number, names = (k: number) => [`C${2 * k + 1}`, `C${2 * k + 2}`]): [number, Pole][] {
  return Array.from({ length: n }, (_, k) => {
    const [a = '', b = ''] = names(k);
    return [x0 + 2 * k * M, { a, b, dA: String(2 * k + 1), dB: String(2 * k + 2) }];
  });
}

// ---------------------------------------------------------------------------
// Chaves de vários polos e de posições

/** Fechadores acionados juntos por rótulo (seis conectores C1: mesmo nó, D46) ou com detente manual. */
function multiMake(n: number, manual: boolean): SymbolDef {
  const s = new Sym((2 * n + 2) * M, 6 * M);
  const state = flag(manual ? 'signal' : 'mode');
  const list = poles(n, 3 * M, manual ? undefined : () => ['C1', 'C1']);
  for (const [x, p] of list) pole(s, x, p, `P${x}`, state);
  command(s, manual ? 0.5 * M + 10 : 1.5 * M, (2 * n + 1) * M - 4, 3 * M);
  if (manual) {
    const x0 = 0.5 * M;
    s.path([x0 + 4, 3 * M - 4, x0, 3 * M - 4, x0, 3 * M + 4, x0 + 4, 3 * M + 4]);
    s.path([x0 + 6, 3 * M, x0 + 8, 3 * M - 3, x0 + 10, 3 * M]);
  }
  s.label('S', 'electric-label', M, manual ? M : 3 * M);
  return s.done();
}

/** Comutadora de escada: A–B fechado em repouso em cima, C–D fechado ao acionar embaixo; botão por cima. */
function ladderChangeover(nema: boolean): SymbolDef {
  const s = new Sym(6 * M, 6 * M);
  const rows: [string, string, number, boolean][] = [
    ['A', 'B', 2 * M, true],
    ['C', 'D', 4 * M, false],
  ];
  for (const [a, b, y, closed] of rows) {
    s.line(0, y, 2 * M, y).line(4 * M, y, 6 * M, y);
    s.pin(a, 'electric', 0, y, 'w', a).pin(b, 'electric', 6 * M, y, 'e', b);
    if (nema) {
      s.line(2 * M + 3, y - 4, 2 * M + 3, y + 4).line(4 * M - 3, y - 4, 4 * M - 3, y + 4);
      s.line(2 * M, y, 2 * M + 3, y).line(4 * M - 3, y, 4 * M, y);
      if (closed) s.line(2 * M + 1, y + 5, 4 * M - 1, y - 5, { width: 1 });
    } else if (closed) {
      s.line(4 * M, y, 4 * M, y + 4).line(2 * M, y, 4 * M + 1, y + 4, { width: 1.2 });
    } else s.line(2 * M, y, 4 * M - 1, y - 6, { width: 1.2 });
  }
  const x = 3 * M;
  s.line(x, 0.6 * M, x, 4 * M - 4, { dash: 'dash', width: 0.7 });
  s.line(x - 4, 0.6 * M, x + 4, 0.6 * M, { width: 1.2 });
  s.label('S', 'electric-label', 3 * M, 5.3 * M);
  return s.done();
}

/** Chave intermediária (cruzamento): C1–C2 e C3–C4 em repouso; acionada, C1–C4 e C3–C2. */
function crossover(): SymbolDef {
  const s = new Sym(6 * M, 6 * M);
  const pins: [string, number, number, 'w' | 'e'][] = [
    ['C1', 0, 2 * M, 'w'],
    ['C2', 6 * M, 2 * M, 'e'],
    ['C3', 0, 4 * M, 'w'],
    ['C4', 6 * M, 4 * M, 'e'],
  ];
  for (const [n, x, y, dir] of pins) {
    s.line(x, y, x === 0 ? 2 * M : 4 * M, y).pin(n, 'electric', x, y, dir, n.slice(1));
    s.circle(x === 0 ? 2 * M : 4 * M, y, 1.2, { fill: 'stroke' });
  }
  s.line(2 * M, 2 * M, 4 * M, 2 * M, { width: 1.2 }).line(2 * M, 4 * M, 4 * M, 4 * M, { width: 1.2 });
  s.line(2 * M, 2 * M, 4 * M, 4 * M, { dash: 'dash', width: 0.7 }).line(2 * M, 4 * M, 4 * M, 2 * M, { dash: 'dash', width: 0.7 });
  s.line(3 * M, 0.5 * M, 3 * M, 2 * M - 3, { dash: 'dash', width: 0.7 }).line(3 * M - 4, 0.5 * M, 3 * M + 4, 0.5 * M, { width: 1.2 });
  return s.done();
}

/** Tabela de posições (1 a 3) sob os polos: ponto onde o polo fecha. */
function camTable(s: Sym, x0: number, y0: number, xs: number[], masks: number[]): void {
  for (let r = 0; r < 3; r++) {
    const y = y0 + r * 0.8 * M;
    s.text(x0, y, String(r + 1), 4);
    xs.forEach((x, k) => {
      if (((masks[k] ?? 0) >> r) & 1) s.circle(x + 3, y, 1.2, { fill: 'stroke' });
    });
  }
}

/** Chave rotativa de cames, cinco polos e três posições (2 = todos abertos). */
function rotaryCam(): SymbolDef {
  const s = new Sym(12 * M, 8 * M);
  const list = poles(5, 3 * M);
  for (const [x, p] of list) {
    s.line(x, 0, x, 1.5 * M).line(x, 3.5 * M, x, 8 * M);
    s.pin(p.a, 'electric', x, 0, 'n', p.dA).pin(p.b, 'electric', x, 8 * M, 's', p.dB);
    s.text(x + 1.5, 3, p.dA ?? '', TEXT, { align: 'left' }).text(x + 1.5, 8 * M - 3, p.dB ?? '', TEXT, { align: 'left' });
    s.line(x, 3.5 * M, x - 6, 1.5 * M + 1, { width: 1.2 });
  }
  command(s, 1.2 * M, 11 * M - 4, 2.5 * M);
  rotaryHandle(s, 0.7 * M, 2.5 * M);
  camTable(s, 1.2 * M, 4.6 * M, list.map(([x]) => x), [0b001, 0b001, 0b100, 0b100, 0b101]);
  return s.done();
}

/** Manopla rotativa (IEC 60617-02): traço com a seta de giro. */
function rotaryHandle(s: Sym, x: number, y: number): void {
  s.line(x, y - 5, x, y + 5, { width: 1.2 });
  s.arc(x, y, 4, 200, 340, { width: 0.6 });
}

/** Seletor de três posições: A1L–A2L fecha na 1, A1R–A2R na 3. JIC: deitado, com a marca das posições. */
function selector3(jic: boolean): SymbolDef {
  if (jic) {
    const s = new Sym(8 * M, 6 * M);
    const rows: [string, string, number, string][] = [
      ['A1L', 'A2L', 2 * M, '1'],
      ['A1R', 'A2R', 4 * M, '3'],
    ];
    for (const [a, b, y, mark] of rows) {
      s.line(0, y, 3 * M, y).line(5 * M, y, 8 * M, y);
      s.pin(a, 'electric', 0, y, 'w', a).pin(b, 'electric', 8 * M, y, 'e', b);
      s.circle(3 * M + 2, y, 2).circle(5 * M - 2, y, 2);
      s.text(4 * M, y - 4, mark, 4);
    }
    s.text(4 * M, 0.6 * M, '1  2  3', 4);
    s.line(4 * M, 2 * M - 7, 4 * M, 4 * M + 4, { dash: 'dash', width: 0.7 });
    return s.done();
  }
  const s = new Sym(6 * M, 6 * M);
  pole(s, 3 * M, { a: 'A1L', b: 'A2L', dA: '1', dB: '2' }, 'L');
  pole(s, 5 * M, { a: 'A1R', b: 'A2R', dA: '3', dB: '4' }, 'R');
  command(s, 1.2 * M, 5 * M - 4, 3 * M);
  rotaryHandle(s, 0.7 * M, 3 * M);
  s.text(M, 5 * M, '1 2 3', 3.5);
  return s.done();
}

/** Chave em série (duas seções): comum C1 embaixo, C2 e C3 em cima. */
function seriesSwitch(): SymbolDef {
  const s = new Sym(4 * M, 6 * M);
  s.line(2 * M, 6 * M, 2 * M, 4 * M).pin('C1', 'electric', 2 * M, 6 * M, 's', '1');
  s.line(M, 0, M, 2 * M).pin('C2', 'electric', M, 0, 'n', '2');
  s.line(3 * M, 0, 3 * M, 2 * M).pin('C3', 'electric', 3 * M, 0, 'n', '3');
  s.line(2 * M, 4 * M, M - 4, 2 * M + 2, { width: 1.2 }).line(2 * M, 4 * M, 3 * M - 4, 2 * M + 2, { width: 1.2 });
  s.text(2 * M + 1.5, 6 * M - 3, '1', TEXT, { align: 'left' });
  s.line(0.3 * M, 3 * M, 2 * M - 2, 3 * M, { dash: 'dash', width: 0.7 });
  return s.done();
}

// ---------------------------------------------------------------------------
// Disjuntores e proteções

/** Disparadores térmico (degrau do bimetal) e magnético (meio retângulo) à esquerda. */
function trips(s: Sym, y: number, thermal: boolean, magnetic: boolean): void {
  const x0 = 2;
  if (thermal) s.path([x0, y - 3, x0 + 2, y - 3, x0 + 2, y - 7, x0 + 6, y - 7, x0 + 6, y - 3, x0 + 8, y - 3], { width: 0.8 });
  if (magnetic) s.path([x0, y + 7, x0, y + 3, x0 + 8, y + 3, x0 + 8, y + 7], { width: 0.8 });
}

/** Disjuntor de `n` polos; `switchOperatingMode` 1 fechado, 2 disparado (destaque). */
function breaker(n: number, opts: { label?: boolean; isolator?: boolean } = {}): SymbolDef {
  const s = new Sym((2 * n + 2) * M, 6 * M);
  s.restValue('switchOperatingMode', 1);
  const state = is('switchOperatingMode', 1);
  for (const [x, p] of poles(n, 3 * M)) pole(s, x, p, `P${x}`, state, { mark: opts.isolator ? 'bar' : 'cross' });
  command(s, 1.7 * M, (2 * n + 1) * M - 4, 3 * M);
  s.when('Tripped', { v: 'switchOperatingMode', op: '=', value: 2 }).rect(1, 3 * M - 9, 1.6 * M, 18, LIT);
  s.on('StaticLayer');
  if (opts.isolator) s.text(M, 3 * M, 'N', 5);
  else trips(s, 3 * M, true, true);
  if (opts.label) s.label('S', 'electric-label', M, 5 * M);
  return s.done();
}

/** Relé de proteção do motor: três polos passantes com o elemento térmico; `mode` 1 disparado. */
function protectionRelay(): SymbolDef {
  const s = new Sym(8 * M, 6 * M);
  for (const [x, p] of poles(3, 3 * M)) {
    s.line(x, 0, x, 2 * M).line(x, 4 * M, x, 6 * M);
    s.pin(p.a, 'electric', x, 0, 'n', p.dA).pin(p.b, 'electric', x, 6 * M, 's', p.dB);
    s.text(x + 1.5, 3, p.dA ?? '', TEXT, { align: 'left' }).text(x + 1.5, 6 * M - 3, p.dB ?? '', TEXT, { align: 'left' });
    s.path([x, 2 * M, x, 2.6 * M, x - 4, 2.6 * M, x - 4, 3.4 * M, x, 3.4 * M, x, 4 * M]);
  }
  s.rect(1.5 * M, 2 * M - 3, 6.2 * M, 2 * M + 6, { dash: 'dash', width: 0.6 });
  s.when('Tripped', above('mode', 0.5)).rect(1.5 * M, 2 * M - 3, 6.2 * M, 2 * M + 6, LIT);
  s.on('StaticLayer');
  trips(s, 3 * M, true, false);
  s.label('S', 'electric-label', M, 5 * M);
  return s.done();
}

/** Diferencial residual: polos de disjuntor com o transformador somador e o relé de corrente residual. */
function rcd(names: string[][]): SymbolDef {
  const n = names.length;
  const s = new Sym((2 * n + 2) * M, 8 * M);
  s.restValue('switchOperatingMode', 1);
  const state = is('switchOperatingMode', 1);
  const list = poles(n, 3 * M, (k) => names[k] ?? []);
  for (const [x, p] of list) {
    p.dA = p.a;
    p.dB = p.b;
    pole(s, x, p, `P${x}`, state, { mark: 'cross' });
  }
  const last = (2 * n + 1) * M;
  s.ellipse((3 * M + last) / 2, 6 * M, (last - 3 * M) / 2 + 5, 3);
  s.rect(0.5 * M, 5 * M, 1.5 * M, 2 * M).text(1.25 * M, 6 * M, 'IΔ', 3.5);
  s.line(2 * M, 6 * M, (3 * M + last) / 2 - (last - 3 * M) / 2 - 5, 6 * M);
  s.line(1.25 * M, 5 * M, 1.25 * M, 3 * M, { dash: 'dash', width: 0.7 });
  command(s, 1.25 * M, last - 4, 3 * M);
  s.when('Tripped', { v: 'switchOperatingMode', op: '=', value: 2 }).rect(0.5 * M, 5 * M, 1.5 * M, 2 * M, LIT);
  s.on('StaticLayer');
  s.display({ v: 'iR', x: 1.25 * M, y: 7.6 * M, size: 3.5, decimals: 3, suffix: ' A', abs: true });
  return s.done();
}

/** Termostato de dois estágios: comum C1 embaixo, C2 (estágio 1) e C3 (estágio 2) em cima, fechadores. */
function thermostat2(): SymbolDef {
  const s = new Sym(8 * M, 6 * M);
  s.line(5 * M, 6 * M, 5 * M, 4 * M).pin('C1', 'electric', 5 * M, 6 * M, 's', '1');
  s.text(5 * M + 1.5, 6 * M - 3, '1', TEXT, { align: 'left' });
  const stages: [string, string, number, number][] = [
    ['C2', 'mode1', 4 * M, -6],
    ['C3', 'mode2', 6 * M, 5],
  ];
  for (const [n, v, x, dx] of stages) {
    s.line(x, 0, x, 2 * M).pin(n, 'electric', x, 0, 'n', n.slice(1));
    s.text(x + 1.5, 3, n.slice(1), TEXT, { align: 'left' });
    s.when(`${n}Rest`, below(v, 0.5)).line(5 * M, 4 * M, x + dx, 2 * M + 2, { width: 1.2 });
    s.when(`${n}Act`, above(v, 0.5)).line(5 * M, 4 * M, x, 2 * M, { width: 1.2, color: ACTIVE });
    s.on('StaticLayer');
  }
  s.rect(0.5 * M, 3 * M - 5, 10, 10).text(0.5 * M + 5, 3 * M, 'θ', 4.5);
  command(s, 0.5 * M + 10, 5 * M - 4, 3 * M);
  return s.done();
}

/** Plugue e tomada (IEC 60617-03): tomada em cima (arco), plugue embaixo (pino cheio). */
function plugAndSocket(): SymbolDef {
  const s = new Sym(4 * M, 6 * M);
  const cx = 2 * M;
  s.line(cx, 0, cx, 2 * M).pin('A', 'electric', cx, 0, 'n', '1');
  s.arc(cx, 2 * M + 6, 6, 180, 360, { width: 1.2 });
  s.line(cx, 6 * M, cx, 3 * M + 2).pin('B', 'electric', cx, 6 * M, 's', '2');
  s.rect(cx - 1.5, 2.6 * M, 3, 0.6 * M, { fill: 'stroke' });
  return s.done();
}

/** Relé de segurança: bloco lógico com alimentação e canais à esquerda, contatos K1/K2 à direita. */
function safetyRelay(): SymbolDef {
  const s = new Sym(20 * M, 8 * M);
  s.rect(M, 2 * M, 18 * M, 4 * M);
  const top: [string, number][] = [
    ['A1', 2],
    ['S11', 4],
    ['S12', 6],
    ['S21', 8],
    ['S22', 10],
  ];
  const bottom: [string, number][] = [
    ['A2', 2],
    ['S34', 4],
    ['Y32', 6],
  ];
  for (const [n, k] of top) s.line(k * M, 0, k * M, 2 * M).pin(n, 'electric', k * M, 0, 'n', n).text(k * M + 1.5, 3, n, 4, { align: 'left' });
  for (const [n, k] of bottom) s.line(k * M, 6 * M, k * M, 8 * M).pin(n, 'electric', k * M, 8 * M, 's', n).text(k * M + 1.5, 8 * M - 3, n, 4, { align: 'left' });
  s.when('K1', above('modeK1', 0.5)).rect(2 * M, 3 * M, 4 * M, 2 * M, LIT);
  s.when('K2', above('modeK2', 0.5)).rect(6.5 * M, 3 * M, 4 * M, 2 * M, LIT);
  s.on('StaticLayer');
  s.rect(2 * M, 3 * M, 4 * M, 2 * M).text(4 * M, 4 * M, 'K1', 4.5);
  s.rect(6.5 * M, 3 * M, 4 * M, 2 * M).text(8.5 * M, 4 * M, 'K2', 4.5);
  const state = flag('mode');
  const contacts: [string, string, number, boolean][] = [
    ['C1', 'C2', 12, false],
    ['C3', 'C4', 14, false],
    ['C5', 'C6', 16, false],
    ['C7', 'C8', 18, true],
  ];
  for (const [a, b, k, brk] of contacts) {
    const x = k * M;
    s.line(x, 0, x, 3 * M).line(x, 5 * M, x, 8 * M);
    s.pin(a, 'electric', x, 0, 'n', a).pin(b, 'electric', x, 8 * M, 's', b);
    s.text(x + 1.5, 3, a, 4, { align: 'left' }).text(x + 1.5, 8 * M - 3, b, 4, { align: 'left' });
    if (brk) s.line(x, 3 * M, x + 5, 3 * M);
    s.when(`${a}Rest`, state[0]).line(x, 5 * M, brk ? x + 6 : x - 6, brk ? 3 * M - 2 : 3 * M + 1, { width: 1.2 });
    s.when(`${a}Act`, state[1]).line(x, 5 * M, brk ? x - 6 : x, brk ? 3 * M + 1 : 3 * M, { width: 1.2, color: ACTIVE });
    s.on('StaticLayer');
  }
  s.line(10.5 * M, 4 * M, 18 * M - 4, 4 * M, { dash: 'dash', width: 0.7 });
  return s.done();
}

export function registerElectricSwitchgear(r: SymbolRegistry): void {
  const sw = (name: string) => `ET.Switch.${name}`;
  // Contatos com repique: o estado mostrado é o real (modeOut).
  r.register(sw('MakeSwitchBouncing'), () => contact('make', 'modeOut', 'none', 'S'));
  r.register(sw('BreakSwitchBouncing'), () => contact('break', 'modeOut', 'none', null));
  r.register(sw('ChangeoverSwitchBouncing'), () => contact('changeover', 'modeOut', 'none', null));
  r.register(sw('ChangeoverSwitchManualLadder'), () => ladderChangeover(false));
  r.register(sw('ChangeoverSwitchManualLadder2'), () => ladderChangeover(true));
  r.register(sw('CrossoverSwitch'), crossover);
  r.register(sw('MakeContact3x'), () => multiMake(3, false));
  r.register(sw('MakeSwitchManualDetent3x'), () => multiMake(3, true));
  r.register(sw('MakeSwitchManualDetent4x'), () => multiMake(4, true));
  r.register(sw('RotaryCamSwitch5x'), rotaryCam);
  r.register(sw('SelectorSwitch3Position'), () => selector3(false));
  r.register(sw('SelectorSwitch3Position_JIC'), () => selector3(true));
  r.register(sw('SeriesSwitch'), seriesSwitch);
  // Disjuntores e proteções.
  r.register(sw('CircuitBreakerSimple'), () => breaker(1));
  r.register(sw('NeutralConductorIsolator'), () => breaker(1, { isolator: true }));
  r.register(sw('CircuitBreakerSimpleThreePhase'), () => breaker(3));
  r.register([sw('MotorCircuitBreaker'), sw('MotorCircuitBreaker02')], () => breaker(3, { label: true }));
  r.register(sw('MotorProtectionRelay'), protectionRelay);
  r.register(sw('RCD_2Lines'), () => rcd([['A1', 'A2'], ['D1', 'D2']]));
  r.register(sw('RCD_4Lines'), () => rcd([['A1', 'A2'], ['B1', 'B2'], ['C1', 'C2'], ['D1', 'D2']]));
  // Termostatos e pressostatos.
  r.register(sw('ThermalMakeSwitch'), () => contact('make', 'mode', 'thermal', null));
  r.register(sw('ThermalBreakSwitch'), () => contact('break', 'mode', 'thermal', null));
  r.register(sw('ThermalSwitch2Stages'), thermostat2);
  r.register([sw('PressureSwitchFS4'), sw('PressureSwitchHyd'), sw('PressureSwitchPneu'), sw('PressureSwitchPneu02')], () => contact('changeover', 'mode', 'pressure', 'S'));
  r.register(sw('DiffPressureSwitchFS4'), () => contact('changeover', 'mode', 'diffPressure', 'S'));
  r.register('ET.Protection.PlugAndSocket', plugAndSocket);
  r.register(sw('SafetyRelay_…'), safetyRelay);
}
