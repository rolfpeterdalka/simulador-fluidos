/**
 * Regulação e E/S externa (IEC 60617-13, diagramas de blocos): elementos de
 * regulação com e sem alimentação por potenciais (resposta ao degrau no
 * quadro), cartões de controle (comparador, PID, controlador de estados,
 * amplificadores proporcionais), softstarter, portas de E/S externa,
 * painéis de conexão e E/S do GRAFCET.
 */
import { above, Sym } from '../draw.ts';
import type { SymbolRegistry } from '../registry.ts';
import { M, type SymbolDef } from '../types.ts';

type Element = 'gain' | 'integrator' | 'derivator' | 'pt1' | 'pt2' | 'hysteresis' | 'limiter' | 'add3' | 'differential';
const LED_ON = '#00a000';

/** Eixos da resposta ao degrau no quadro (origem embaixo à esquerda). */
const X0 = 1.8 * M;
const Y0 = 4.4 * M;
const XW = 4.4 * M;
const YH = 2.8 * M;

/** Pontos da curva f(τ) com τ de 0 a 1 (já em unidades do quadro). */
function curve(f: (t: number) => number, from = 0.15, n = 24): number[] {
  const pts: number[] = [X0, Y0, X0 + from * XW, Y0];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    pts.push(X0 + (from + (1 - from) * t) * XW, Y0 - f(t) * YH);
  }
  return pts;
}

/** Característica estática centrada (histerese, limitador). */
function centredAxes(s: Sym): void {
  s.line(4 * M, 1.4 * M, 4 * M, 4.6 * M, { width: 0.5 }).line(1.6 * M, 3 * M, 6.4 * M, 3 * M, { width: 0.5 });
}

function graph(s: Sym, kind: Element): void {
  if (kind === 'add3') {
    s.circle(4 * M, 3 * M, 1.3 * M);
    s.text(4 * M, 3 * M, 'Σ', 7);
    return;
  }
  if (kind === 'differential') {
    s.poly([2.2 * M, 1.6 * M, 2.2 * M, 4.4 * M, 5.8 * M, 3 * M]);
    s.text(2.7 * M, 2.2 * M, '+', 4.5).text(2.7 * M, 3.8 * M, '−', 4.5);
    return;
  }
  if (kind === 'hysteresis') {
    centredAxes(s);
    s.path([1.8 * M, 4 * M, 4.6 * M, 4 * M, 4.6 * M, 2 * M, 6.2 * M, 2 * M], { width: 1 });
    s.path([6.2 * M, 2 * M, 3.4 * M, 2 * M, 3.4 * M, 4 * M, 1.8 * M, 4 * M], { width: 1 });
    return;
  }
  if (kind === 'limiter') {
    centredAxes(s);
    s.path([1.8 * M, 4 * M, 3 * M, 4 * M, 5 * M, 2 * M, 6.2 * M, 2 * M], { width: 1 });
    return;
  }
  s.line(X0, Y0, X0 + XW + 2, Y0, { width: 0.5, end: 'arrow' }).line(X0, Y0, X0, Y0 - YH - 3, { width: 0.5, end: 'arrow' });
  const f: Record<string, (t: number) => number> = {
    gain: () => 0.75,
    integrator: (t) => 0.95 * t,
    derivator: (t) => Math.exp(-6 * t),
    pt1: (t) => 0.8 * (1 - Math.exp(-4 * t)),
    pt2: (t) => 0.7 * (1 - Math.exp(-3 * t) * Math.cos(10 * t)),
  };
  s.path(curve(f[kind] as (t: number) => number), { width: 1 });
}

/** Elemento de regulação: u à esquerda, y à direita; alimentado, A1 em cima e A2 embaixo. */
function element(kind: Element, supplied: boolean): SymbolDef {
  const s = new Sym(8 * M, 6 * M);
  s.rect(M, M, 6 * M, 4 * M);
  const inputs: [string, number, string][] =
    kind === 'add3'
      ? [
          ['u', 2, ''],
          ['x', 3, ''],
          ['w', 4, ''],
        ]
      : kind === 'differential'
        ? [
            ['u', 2, ''],
            ['x', 4, ''],
          ]
        : [['u', 3, '']];
  for (const [name, y] of inputs) {
    s.line(0, y * M, M, y * M).pin(name, 'electric', 0, y * M, 'w', name);
    s.text(2, y * M - 2.8, name, 3.5, { align: 'left' });
  }
  if (kind === 'add3') for (const y of [2, 3, 4]) s.line(M, y * M, 2.7 * M, 3 * M, { width: 0.5 });
  s.line(7 * M, 3 * M, 8 * M, 3 * M).pin('y', 'electric', 8 * M, 3 * M, 'e', 'y');
  s.text(8 * M - 2, 3 * M - 2.8, 'y', 3.5, { align: 'right' });
  if (supplied) {
    s.line(4 * M, 0, 4 * M, M).pin('A1', 'electric', 4 * M, 0, 'n', 'A1');
    s.line(4 * M, 5 * M, 4 * M, 6 * M).pin('A2', 'electric', 4 * M, 6 * M, 's', 'A2');
    s.text(4 * M + 1.5, 3, 'A1', 3.5, { align: 'left' }).text(4 * M + 1.5, 6 * M - 3, 'A2', 3.5, { align: 'left' });
  }
  graph(s, kind);
  s.display({ v: 'vOut', x: 8 * M, y: 0.4 * M, size: 3.5, decimals: 2, suffix: ' V', align: 'right' });
  return s.done();
}

/** Cartão: SP em cima, SN embaixo, entradas à esquerda. */
function cardBox(w: number, h: number, title: string): Sym {
  const s = new Sym(w * M, h * M);
  const cx = (w / 2) * M;
  s.rect(M, M, (w - 2) * M, (h - 2) * M);
  s.line(cx, 0, cx, M).pin('SP', 'electric', cx, 0, 'n', '+');
  s.line(cx, (h - 1) * M, cx, h * M).pin('SN', 'electric', cx, h * M, 's', '−');
  s.text(cx + 2, M + 3, '+', 4, { align: 'left' }).text(cx + 2, (h - 1) * M - 3, '−', 4, { align: 'left' });
  s.text(cx, 2.6 * M, title, 5, { bold: true });
  return s;
}

function cardInput(s: Sym, name: string, y: number): void {
  s.line(0, y * M, M, y * M).pin(name, 'electric', 0, y * M, 'w', name);
  s.text(M + 2, y * M, name, 4, { align: 'left' });
}

/** Comparador: entrada U, estado pelo rótulo S (contato acoplado). */
function comparator(): SymbolDef {
  const s = cardBox(10, 8, 'K');
  cardInput(s, 'U', 4);
  // Característica de dois pontos com histerese.
  s.path([3.4 * M, 5.6 * M, 5 * M, 5.6 * M, 5 * M, 4 * M, 6.8 * M, 4 * M], { width: 0.8 });
  s.path([6.8 * M, 4 * M, 5.6 * M, 4 * M, 5.6 * M, 5.6 * M], { width: 0.8 });
  s.label('S', 'electric-label', 9 * M, 4 * M, 'e');
  s.text(9 * M - 2, 4 * M - 4, 'S', 4, { align: 'right' });
  s.when('On', above('state', 0.5)).circle(8 * M, 2.4 * M, 2.4, { fill: LED_ON, color: LED_ON });
  s.on('StaticLayer');
  s.circle(8 * M, 2.4 * M, 2.4);
  s.display({ v: 'U_in', x: 9 * M - 2, y: 6.4 * M, size: 3.5, decimals: 2, suffix: ' V', align: 'right' });
  return s.done();
}

/** PID ou controlador de estados: W e X à esquerda, Y à direita. */
function controller(title: string): SymbolDef {
  const s = cardBox(10, 8, title);
  cardInput(s, 'W', 3);
  cardInput(s, 'X', 5);
  s.line(9 * M, 4 * M, 10 * M, 4 * M).pin('Y', 'electric', 10 * M, 4 * M, 'e', 'Y');
  s.text(9 * M - 2, 4 * M, 'Y', 4, { align: 'right' });
  s.display({ v: 'y', x: 5 * M, y: 5.6 * M, size: 3.5, decimals: 2, suffix: ' V' });
  return s.done();
}

/** Amplificador proporcional: entrada U, corrente pelos rótulos A (e B). */
function propAmplifier(channels: 1 | 2): SymbolDef {
  const s = cardBox(10, 8, channels === 1 ? 'U/I' : 'U/I ±');
  cardInput(s, 'U', 4);
  const outs: [string, number, string][] = channels === 1 ? [['A', 4, 'i_out']] : [['A', 3, 'i_outA'], ['B', 5, 'i_outB']];
  for (const [name, y, v] of outs) {
    s.label(name, 'prop-electric-label', 9 * M, y * M, 'e');
    s.text(9 * M - 2, y * M - 4, name, 4, { align: 'right' });
    s.display({ v, x: 9 * M - 2, y: y * M + 4, size: 3.2, decimals: 1, scale: 1000, suffix: ' mA', align: 'right' });
  }
  s.poly([3.6 * M, 3.4 * M, 3.6 * M, 5 * M, 5.2 * M, 4.2 * M]);
  return s.done();
}

/** Softstarter: unidade de controle (A1, A2, S, rótulo Ud) e parte de potência (rótulo Ud). */
function softstarterSupply(): SymbolDef {
  const s = new Sym(8 * M, 8 * M);
  s.rect(M, M, 6 * M, 6 * M);
  s.line(4 * M, 0, 4 * M, M).pin('A1', 'electric', 4 * M, 0, 'n', 'A1');
  s.line(4 * M, 7 * M, 4 * M, 8 * M).pin('A2', 'electric', 4 * M, 8 * M, 's', 'A2');
  s.text(4 * M + 1.5, 3, 'A1', 3.5, { align: 'left' }).text(4 * M + 1.5, 8 * M - 3, 'A2', 3.5, { align: 'left' });
  cardInput(s, 'S', 4);
  // Rampa de U_0 a 1.
  s.path([2.4 * M, 5.6 * M, 3 * M, 5.6 * M, 3 * M, 4.4 * M, 5.2 * M, 2.4 * M, 6.2 * M, 2.4 * M], { width: 1 });
  s.label('Ud', 'electric-label', 7 * M, 4 * M, 'e');
  s.text(7 * M - 2, 4 * M + 4, 'Ud', 3.5, { align: 'right' });
  s.when('Running', above('mode', 0.5)).circle(6 * M, 1.8 * M, 2.2, { fill: LED_ON, color: LED_ON });
  s.on('StaticLayer');
  s.circle(6 * M, 1.8 * M, 2.2);
  return s.done();
}

function softstarterPower(): SymbolDef {
  const s = new Sym(8 * M, 6 * M);
  s.rect(M, M, 6 * M, 4 * M);
  // Dois pares de tiristores em antiparalelo.
  for (const x of [3, 5]) {
    const cx = x * M;
    s.poly([cx - 3, 2.2 * M, cx + 3, 2.2 * M, cx, 2.2 * M + 5]).line(cx - 3, 2.2 * M + 5, cx + 3, 2.2 * M + 5);
    s.poly([cx - 3, 3.8 * M, cx + 3, 3.8 * M, cx, 3.8 * M - 5]).line(cx - 3, 3.8 * M - 5, cx + 3, 3.8 * M - 5);
  }
  s.label('Ud', 'electric-label', M, 3 * M, 'w');
  s.text(M + 2, 3 * M, 'Ud', 3.5, { align: 'left' });
  s.when('Full', above('mode', 1.5)).rect(M, M, 6 * M, 4 * M, { color: LED_ON, width: 1.5 });
  s.on('StaticLayer');
  return s.done();
}

/** Porta de E/S externa: n canais Ck à direita (entrada do simulador) ou à esquerda (saída). */
function ioPort(n: number, intoCircuit: boolean, title: string, displays: [string, number][] = []): SymbolDef {
  const h = 2 * n + 2;
  const s = new Sym(6 * M, h * M);
  s.rect(M, M, 4 * M, (h - 2) * M);
  for (let k = 1; k <= n; k++) {
    const y = 2 * k * M;
    const x = intoCircuit ? 6 * M : 0;
    s.line(intoCircuit ? 5 * M : 0, y, intoCircuit ? 6 * M : M, y).pin(`C${k}`, 'electric', x, y, intoCircuit ? 'e' : 'w', String(k));
    s.text(intoCircuit ? 5 * M - 2 : M + 2, y, String(k), 3.5, { align: intoCircuit ? 'right' : 'left' });
  }
  s.text(3 * M, 1.8 * M, title, 4, { bold: true });
  s.when('Connected', above('connected', 0.5)).circle(3 * M, (h - 1.8) * M, 2.2, { fill: LED_ON, color: LED_ON });
  s.on('StaticLayer');
  s.circle(3 * M, (h - 1.8) * M, 2.2);
  for (const [v, k] of displays) s.display({ v, x: intoCircuit ? 6 * M + 2 : -2, y: 2 * k * M - 4, size: 3.2, decimals: 2, suffix: ' V', align: intoCircuit ? 'left' : 'right' });
  return s.done();
}

/** E/S universal: conector A embaixo; a saída acende com nível alto. */
function universal(input: boolean): SymbolDef {
  const s = new Sym(4 * M, 4 * M);
  s.rect(M, 0.6 * M, 2 * M, 2.4 * M);
  s.line(2 * M, 3 * M, 2 * M, 4 * M).pin('A', 'electric', 2 * M, 4 * M, 's', 'A');
  s.text(2 * M, 1.4 * M, input ? 'E' : 'S', 4.5, { bold: true });
  if (!input) {
    s.when('High', above('mode', 0.5)).circle(2 * M, 2.4 * M, 2, { fill: LED_ON, color: LED_ON });
    s.on('StaticLayer');
  }
  s.circle(2 * M, 2.4 * M, 2);
  return s.done();
}

/** Distribuidor multipinos: plugue com seis entradas e seis saídas, sem conectores elétricos. */
function multiPin(): SymbolDef {
  const s = new Sym(8 * M, 6 * M);
  s.rect(M, M, 6 * M, 4 * M);
  for (let k = 0; k < 6; k++) {
    const x = (1.8 + k * 0.88) * M;
    s.circle(x, 2.2 * M, 2).circle(x, 3.8 * M, 2, { fill: 'stroke' });
  }
  s.text(4 * M, 5.5 * M, 'I / O', 3.5);
  return s.done();
}

/** Painel de conexão: pares de bornes ligados na vertical; P à direita. */
function connectionPanel(): SymbolDef {
  const s = new Sym(12 * M, 8 * M);
  s.rect(M, M, 10 * M, 6 * M, { dash: 'dash' });
  for (const [k, [a, b]] of [
    ['A11', 'A12'],
    ['A21', 'A22'],
    ['E11', 'E12'],
    ['E21', 'E22'],
  ].entries()) {
    const x = (2 + 2 * k) * M;
    s.line(x, 0, x, 8 * M).pin(a as string, 'electric', x, 0, 'n', a).pin(b as string, 'electric', x, 8 * M, 's', b);
    s.circle(x, 2 * M, 1.6).circle(x, 6 * M, 1.6);
    s.text(x + 1.5, 3, a as string, 3.2, { align: 'left' }).text(x + 1.5, 8 * M - 3, b as string, 3.2, { align: 'left' });
  }
  s.line(11 * M, 4 * M, 12 * M, 4 * M).pin('P', 'electric', 12 * M, 4 * M, 'e', 'P');
  s.circle(11 * M - 1.6, 4 * M, 1.6);
  s.text(12 * M - 2, 4 * M - 3.5, 'P', 3.5, { align: 'right' });
  return s.done();
}

/** Bancada de teste (parte elétrica): três condutores medidos, M, T e PE. */
function benchPanel(): SymbolDef {
  const s = new Sym(12 * M, 8 * M);
  s.rect(M, M, 10 * M, 6 * M);
  for (const [k, n] of [1, 2, 3].entries()) {
    const x = (2 + 2 * k) * M;
    s.line(x, 0, x, 8 * M).pin(`L${n}1`, 'electric', x, 0, 'n', `L${n}`).pin(`L${n}2`, 'electric', x, 8 * M, 's', `L${n}'`);
    s.circle(x, 3 * M, 3);
    s.text(x + 1.5, 3, `L${n}`, 3.2, { align: 'left' }).text(x + 1.5, 8 * M - 3, `L${n}'`, 3.2, { align: 'left' });
  }
  for (const [name, x] of [
    ['M', 8],
    ['T', 9],
  ] as const) {
    s.line(x * M, 0, x * M, M).pin(name, 'electric', x * M, 0, 'n', name);
    s.text(x * M + 1.5, 3, name, 3.2, { align: 'left' });
  }
  s.line(10 * M, 7 * M, 10 * M, 8 * M).pin('PE', 'electric', 10 * M, 8 * M, 's', 'PE');
  s.text(10 * M + 1.5, 8 * M - 3, 'PE', 3.2, { align: 'left' });
  s.text(9 * M, 3 * M, 'W', 6);
  s.display({ v: 'P', x: 9 * M, y: 5 * M, size: 3.5, decimals: 0, suffix: ' W' });
  return s.done();
}

export function registerElectricControl(r: SymbolRegistry): void {
  const kinds: [string, Element][] = [
    ['Add3Amplifier', 'add3'],
    ['ControllerDerivator', 'derivator'],
    ['ControllerGain', 'gain'],
    ['ControllerHysteresis', 'hysteresis'],
    ['ControllerIntegrator', 'integrator'],
    ['ControllerLimiter', 'limiter'],
    ['ControllerPT1', 'pt1'],
    ['ControllerPT2', 'pt2'],
    ['DifferentialAmplifier', 'differential'],
  ];
  for (const [name, kind] of kinds) {
    r.register(`ET.Blocks.${name}`, () => element(kind, false));
    r.register(`ET.Controller.${name}`, () => element(kind, true));
  }
  r.register('ET.Controller.ComparatorCard', comparator);
  r.register('ET.Controller.ControllerPID', () => controller('PID'));
  r.register('ET.Controller.ControllerS', () => controller('x v a'));
  r.register('ET.Controller.PropAmplifier1Ch', () => propAmplifier(1));
  r.register('ET.Controller.PropAmplifier2Ch', () => propAmplifier(2));
  r.register('ET.Controller.SoftstarterSupply', softstarterSupply);
  r.register('ET.Controller.Softstarter2Phases', softstarterPower);
  r.register('ET.IO.DDEIn', () => ioPort(8, true, 'IN'));
  r.register('ET.IO.DDEOut', () => ioPort(8, false, 'OUT'));
  r.register('ET.IO.…InAnalog', () => ioPort(4, true, 'AI'));
  r.register('ET.IO.…OutAnalog', () =>
    ioPort(2, false, 'AO', [
      ['v1', 1],
      ['v2', 2],
    ]),
  );
  r.register('ET.IO.MultiIO_In', () => universal(true));
  r.register('ET.IO.MultiIO_Out', () => universal(false));
  r.register('ET.IO.MultiPin', multiPin);
  r.register('ET.Misc.DistributorPlateA1A2E1E2', connectionPanel);
  r.register('ET.Misc.DistributorPlateMTL1L2L3PE', benchPanel);
}
