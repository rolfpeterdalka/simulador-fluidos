/**
 * Componentes automotivos (D135): chaves com a tabela de posições
 * (IEC 60617-07, terminais pela DIN 72552), atuadores e máquinas
 * (IEC 60617-06), sensores de rotação, unidades de controle, freios
 * hidráulicos (ISO 1219-1) e o carro com as lâmpadas e o painel. As chaves
 * ficam desenhadas em repouso, como os seletores elétricos: a posição é
 * parâmetro, não saída do modelo.
 */
import { above, below, is, Sym } from '../draw.ts';
import { spring } from '../iso1219.ts';
import type { SymbolRegistry } from '../registry.ts';
import { M, type SymbolDef } from '../types.ts';
import { ACTIVE, upright } from './electric-kit.ts';
import { port } from './fluid-kit.ts';

const SMALL = 3.5;
const TINY = 3;
const RAD = -180 / Math.PI;
const RPM = 30 / Math.PI;
const LAMP = '#ffd000';
const LIT = { fill: 'rgba(208,0,0,0.25)', color: 'transparent' };

/** Designação do terminal: o número sem o prefixo `P` (P30 → 30). */
const desig = (name: string): string => name.replace(/^P(?=\d)/, '');

/**
 * Conectores elétricos em cima e embaixo de uma caixa, a cada 2 M; o
 * terminal escrito dentro (`labels` troca o nome pelo número da DIN 72552).
 */
function terminals(s: Sym, top: readonly string[], bottom: readonly string[], labels: Readonly<Record<string, string>> = {}): void {
  const h = s.height;
  const text = (name: string) => labels[name] ?? desig(name);
  top.forEach((name, i) => {
    const x = 2 * M * (i + 1);
    s.line(x, 0, x, M).pin(name, 'electric', x, 0, 'n', text(name));
    s.text(x, M + 3, text(name), TINY);
  });
  bottom.forEach((name, i) => {
    const x = 2 * M * (i + 1);
    s.line(x, h - M, x, h).pin(name, 'electric', x, h, 's', text(name));
    s.text(x, h - M - 3, text(name), TINY);
  });
}

/** Unidade de controle: caixa com os terminais e o título no meio. */
function controlUnit(title: string, top: readonly string[], bottom: readonly string[], h = 8 * M): SymbolDef {
  const s = new Sym(2 * M * (Math.max(top.length, bottom.length) + 1), h);
  s.rect(M, M, s.width - 2 * M, h - 2 * M);
  terminals(s, top, bottom);
  s.text(s.width / 2, h / 2, title, 5, { bold: true });
  return s.done();
}

// ---------------------------------------------------------------------------
// Chaves

interface Row {
  /** Ligação da linha, por exemplo `30–15`. */
  label: string;
  /** Bit k ligado: fechada na posição k (a partir da primeira). */
  mask: number;
}

/**
 * Chave com tabela de posições: terminais em cima e embaixo, a tabela com
 * os números das posições e um ponto onde a ligação da linha fecha.
 */
function tableSwitch(
  top: readonly string[],
  bottom: readonly string[],
  positions: readonly string[],
  rows: readonly Row[],
  opts: { lamp?: string; labels?: Readonly<Record<string, string>> } = {},
): Sym {
  const { lamp, labels } = opts;
  const ROW = 0.9 * M;
  const LABEL = 5 * M;
  const COL = 1.5 * M;
  const pins = 2 * M * (Math.max(top.length, bottom.length) + 1);
  const table = 3 * M + LABEL + COL * positions.length + (lamp ? 4 * M : 0);
  const w = Math.ceil(Math.max(pins, table) / M) * M;
  const h = Math.ceil((4.5 * M + ROW * (rows.length + 1)) / M) * M;
  const s = new Sym(w, h);
  s.rect(M, M, w - 2 * M, h - 2 * M);
  terminals(s, top, bottom, labels);
  const y0 = 2.4 * M;
  const x0 = 1.5 * M + LABEL;
  positions.forEach((p, k) => s.text(x0 + COL * (k + 0.5), y0, p, SMALL, { bold: true }));
  s.line(1.5 * M, y0 + ROW / 2, x0 + COL * positions.length, y0 + ROW / 2, { width: 0.5 });
  rows.forEach((r, j) => {
    const y = y0 + ROW * (j + 1);
    s.text(1.5 * M, y, r.label, TINY, { align: 'left' });
    positions.forEach((_, k) => {
      if (r.mask & (1 << k)) s.circle(x0 + COL * (k + 0.5), y, 1.3, { fill: 'stroke' });
      else s.line(x0 + COL * (k + 0.5) - 1.2, y, x0 + COL * (k + 0.5) + 1.2, y, { width: 0.4 });
    });
  });
  if (lamp) {
    // Lâmpada de controle à direita da tabela, acesa pela claridade.
    const cx = w - 2.5 * M;
    const cy = h / 2;
    s.when('Lit', above(lamp, 0.02), { glow: { v: lamp, color: LAMP } });
    s.circle(cx, cy, M, { width: 0.1, color: LAMP });
    s.on('StaticLayer');
    s.circle(cx, cy, M);
    const q = M * 0.707;
    s.line(cx - q, cy - q, cx + q, cy + q).line(cx - q, cy + q, cx + q, cy - q);
  }
  return s;
}

/**
 * Seletor rotativo: comum `p` embaixo, saídas em cima. Com `first` = 0 a
 * posição 0 é um contato livre, sem conector. Lâmina na primeira posição.
 */
function rotary(s: Sym, x0: number, common: string, outs: readonly string[], first: 0 | 1, labels?: readonly string[]): void {
  const h = s.height;
  const slots = outs.length + (first === 0 ? 1 : 0);
  const cy = 2 * M + 1.5;
  for (let j = 0; j < slots; j++) {
    const x = x0 + 2 * M * (j + 1);
    const out = first === 0 ? outs[j - 1] : outs[j];
    if (out) s.line(x, 0, x, cy - 1.5).pin(out, 'electric', x, 0, 'n');
    s.circle(x, cy, 1.5);
    s.text(x + 2, M, labels?.[j] ?? String(j + first), TINY, { align: 'left' });
  }
  const px = x0 + 2 * M;
  const py = h - 1.5 * M;
  s.line(px, h, px, py).pin(common, 'electric', px, h, 's');
  s.circle(px, py, 1.2, { fill: 'stroke' });
  s.line(px, py, px - 0.4 * M, cy + 2, { width: 1.2 });
}

function selector(outs: number, first: 0 | 1): SymbolDef {
  const names = Array.from({ length: outs }, (_, k) => `n${k + 1}`);
  const slots = outs + (first === 0 ? 1 : 0);
  const s = new Sym(2 * M * (slots + 1), 6 * M);
  rotary(s, 0, 'p', names, first);
  // Acionamento rotativo: comando tracejado até a lâmina.
  s.line(0.4 * M, 3 * M, 1.6 * M, 3 * M, { dash: 'dash', width: 0.7 });
  s.circle(0.4 * M, 3 * M, 1.5);
  return s.done();
}

/** Chave configurável: três polos de seis posições lado a lado, com o comando comum tracejado. */
function configurable(): SymbolDef {
  const POLE = 14 * M;
  const s = new Sym(3 * POLE, 6 * M);
  for (let k = 1; k <= 3; k++) {
    const x0 = POLE * (k - 1);
    rotary(
      s,
      x0,
      `IN${k}`,
      Array.from({ length: 6 }, (_, j) => `OUT${k}${j + 1}`),
      1,
    );
    s.text(x0 + 2 * M + 2, 5 * M, `${k}`, TINY, { align: 'left' });
  }
  s.line(1.8 * M, 3.4 * M, 2 * POLE + 1.8 * M, 3.4 * M, { dash: 'dash', width: 0.7 });
  return s.done();
}

const R = (label: string, mask: number): Row => ({ label, mask });

function fogLight(): SymbolDef {
  return tableSwitch(['S7', 'S8'], ['S6'], ['0', '1', '2'], [R('S6–S7', 0b110), R('S6–S8', 0b100)]).done();
}

function ignition(): SymbolDef {
  return tableSwitch(['n1', 'n2', 'n3', 'n4'], ['p'], ['0', '1', '2'], [R('30–15', 0b110), R('30–75', 0b010), R('30–50', 0b100), R('50–50', 0b111)], {
    labels: { p: '30', n1: '15', n2: '75', n3: '50', n4: '50' },
  }).done();
}

function light(): SymbolDef {
  return tableSwitch(
    ['S3', 'S4', 'S5', 'S6', 'S7', 'S9'],
    ['S2', 'S8'],
    ['0', '1', '2'],
    [R('S2–S3', 0b110), R('S2–S4', 0b110), R('S8–S5', 0b100), R('S8–S6', 0b100), R('S8–S7', 0b100), R('S8–S9', 0b100)],
  ).done();
}

function warningLight(): SymbolDef {
  return tableSwitch(['A', 'B', 'C'], ['A30', 'A15', 'A17', 'S9'], ['0', '1'], [R('15–A', 0b01), R('30–A', 0b10), R('17–B', 0b10), R('17–C', 0b10)], {
    lamp: 'brightness',
  }).done();
}

function wiper(): SymbolDef {
  return tableSwitch(['P53', 'P53b', 'PJ'], ['P15', 'P31'], ['0', 'J', '1', '2'], [R('53–J', 0b0011), R('15–53', 0b0100), R('15–53b', 0b1000)]).done();
}

// ---------------------------------------------------------------------------
// Atuadores e máquinas

/** Unidade proporcional: bobina com a seta oblíqua; o êmbolo acende com a corrente. */
function proportionalSolenoid(): SymbolDef {
  const s = upright('C1', 'C2', 1.5 * M, 4.5 * M);
  s.when('On', above('PIC_r', 0.02), { glow: { v: 'PIC_r', color: ACTIVE } });
  s.rect(M, 1.5 * M, 2 * M, 3 * M, { width: 0.1, color: ACTIVE });
  s.on('StaticLayer');
  s.rect(M, 1.5 * M, 2 * M, 3 * M);
  s.line(M - 3, 4.5 * M + 3, 3 * M + 3, 1.5 * M - 3, { end: 'arrow', width: 0.8 });
  return s.done();
}

/** Motor (círculo com M e o traço de corrente contínua) e a marca do rotor girando. */
function motorCircle(s: Sym, cx: number, cy: number, r: number, v: string, letter = 'M'): void {
  s.circle(cx, cy, r);
  s.text(cx, cy - 1.5, letter, 5, { bold: true });
  s.layer(`Rotor${cx}`, { ref: { x: cx, y: cy }, rotate: { v, k: RAD } });
  s.line(cx, cy - r + 1, cx, cy - r + 3.5, { width: 1.2 });
  s.on('StaticLayer');
}

/** Motor de partida: relé de engate (50) com o contato principal de 30 e o motor para 31. */
function starter(): SymbolDef {
  const s = new Sym(8 * M, 8 * M);
  s.line(0, 2 * M, M, 2 * M).pin('P50', 'electric', 0, 2 * M, 'w', '50');
  s.text(2, 2 * M - 3, '50', TINY, { align: 'left' });
  s.rect(M, 1.3 * M, 2.4 * M, 1.4 * M);
  s.line(3.4 * M, 2 * M, 5.4 * M, 2 * M, { dash: 'dash', width: 0.7 });
  s.line(6 * M, 0, 6 * M, 1.2 * M).pin('P30', 'electric', 6 * M, 0, 'n', '30');
  s.text(6 * M + 2, 0.5 * M, '30', TINY, { align: 'left' });
  s.line(6 * M, 1.2 * M, 5.3 * M, 2.6 * M, { width: 1.2 }).line(6 * M, 2.8 * M, 6 * M, 3.5 * M);
  motorCircle(s, 6 * M, 5 * M, 1.5 * M, 'PIC_phi');
  s.line(6 * M - 4, 5 * M + 3, 6 * M + 4, 5 * M + 3);
  s.line(6 * M, 6.5 * M, 6 * M, 8 * M).pin('P31', 'electric', 6 * M, 8 * M, 's', '31');
  s.text(6 * M + 2, 7.5 * M, '31', TINY, { align: 'left' });
  // Pinhão de engate.
  s.circle(2.5 * M, 5 * M, 0.8 * M, { dash: 'dash' });
  s.line(3.3 * M, 5 * M, 4.5 * M, 5 * M, { width: 0.7 });
  return s.done();
}

/** Motor do limpador com o contato de repouso (53e) e o braço oscilando. */
function wiperMotor(twoStage: boolean): SymbolDef {
  const top = twoStage ? ['P53', 'P53b', 'P53a', 'P53e'] : ['P53', 'P53a', 'P53e'];
  const s = new Sym(14 * M, 8 * M);
  top.forEach((name, i) => {
    const x = 2 * M * (i + 1);
    s.line(x, 0, x, M).pin(name, 'electric', x, 0, 'n', desig(name));
    s.text(x + 2, 0.5 * M, desig(name), TINY, { align: 'left' });
  });
  s.rect(M, M, 12 * M, 6 * M, { dash: 'dash' });
  // Motor alimentado por 53 (e 53b) e com a volta por 31.
  motorCircle(s, 3 * M, 4.5 * M, 1.4 * M, 'PIC_phi');
  s.path([2 * M, M, 2 * M, 2 * M, 3 * M, 2 * M, 3 * M, 3.1 * M]);
  if (twoStage) s.path([4 * M, M, 4 * M, 2.4 * M, 3.6 * M, 3.3 * M]);
  s.line(3 * M, 5.9 * M, 3 * M, 7 * M);
  s.line(2 * M, 7 * M, 2 * M, 8 * M).line(2 * M, 7 * M, 3 * M, 7 * M).pin('P31', 'electric', 2 * M, 8 * M, 's', '31');
  s.text(2 * M + 2, 7.5 * M, '31', TINY, { align: 'left' });
  // Contato de repouso: 53e vai a 53a fora do repouso e a 31 no repouso.
  const xa = 2 * M * (top.indexOf('P53a') + 1);
  const xe = 2 * M * (top.indexOf('P53e') + 1);
  s.line(xa, M, xa, 2.5 * M).circle(xa, 2.5 * M, 1.2);
  s.line(xe, M, xe, 4 * M).line(xe, 4 * M, xa + 2, 2.5 * M + 2, { width: 1.2 });
  s.line(xe, 6.5 * M, xe, 7 * M).line(3 * M, 7 * M, xe, 7 * M).circle(xe, 6.5 * M, 1.2);
  s.text(xe + 3, 5 * M, 'cam', TINY, { align: 'left' });
  // Braço do limpador: horizontal no repouso.
  const px = 12 * M;
  const py = 6 * M;
  s.layer('Arm', { ref: { x: px, y: py }, rotate: { v: 'PIC_phi', k: 150 } });
  s.line(px, py, px - 2.5 * M, py, { width: 1.5 }).line(px - 2.5 * M, py - 3, px - 2.5 * M, py + 3, { width: 1.5 });
  s.on('StaticLayer');
  s.circle(px, py, 1.5, { fill: 'stroke' });
  return s.done();
}

/** Alternador: G trifásico com retificador para B+, excitação por 15 e lâmpada de carga em L. */
function generator(): SymbolDef {
  const s = new Sym(8 * M, 8 * M);
  const c = 4 * M;
  s.line(c, 0, c, 1.6 * M).pin('BP', 'electric', c, 0, 'n', 'B+');
  s.text(c + 2, 0.4 * M, 'B+', TINY, { align: 'left' });
  // Retificador conduzindo para B+.
  s.poly([c - 2.5, 1.1 * M + 2.2, c + 2.5, 1.1 * M + 2.2, c, 1.1 * M - 2.2]).line(c - 2.5, 1.1 * M - 2.2, c + 2.5, 1.1 * M - 2.2);
  s.line(c, 6.4 * M, c, 8 * M).pin('BM', 'electric', c, 8 * M, 's', 'B−');
  s.text(c + 2, 7.6 * M, 'B−', TINY, { align: 'left' });
  s.line(0, c, 1.6 * M, c).pin('P15', 'electric', 0, c, 'w', '15');
  s.text(2, c - 3, '15', TINY, { align: 'left' });
  s.line(6.4 * M, c, 8 * M, c).pin('L', 'electric', 8 * M, c, 'e', 'L');
  s.text(8 * M - 2, c - 3, 'L', TINY, { align: 'right' });
  motorCircle(s, c, c, 2.4 * M, 'PIC_phi', 'G');
  s.text(c, c + 5, '3~', SMALL);
  return s.done();
}

// ---------------------------------------------------------------------------
// Sensores

/** Roda de pulsos de quatro janelas girando com `PIC_WHEEL_phi`. */
function wheel(s: Sym, cx: number, cy: number, r: number): void {
  s.layer('Wheel', { ref: { x: cx, y: cy }, rotate: { v: 'PIC_WHEEL_phi', k: RAD } });
  s.circle(cx, cy, r);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    const [c, n] = [Math.cos(a), Math.sin(a)];
    s.line(cx + c * r * 0.55, cy + n * r * 0.55, cx + c * r, cy + n * r, { width: 2.5 });
  }
  s.circle(cx, cy, 1.2, { fill: 'stroke' });
  s.on('StaticLayer');
}

/** Sensor Hall: alimentação p–n, sinal s alto na janela da roda. */
function hall(): SymbolDef {
  const s = new Sym(8 * M, 6 * M);
  wheel(s, 1.2 * M, 3 * M, 1.1 * M);
  s.rect(3 * M, M, 3 * M, 4 * M);
  s.line(3 * M, M, 6 * M, 5 * M, { width: 0.5 }).line(3 * M, 5 * M, 6 * M, M, { width: 0.5 });
  s.text(4.5 * M, 2.2 * M, 'H', SMALL, { bold: true });
  s.line(4 * M, 0, 4 * M, M).pin('p', 'electric', 4 * M, 0, 'n', '+');
  s.line(4 * M, 5 * M, 4 * M, 6 * M).pin('n', 'electric', 4 * M, 6 * M, 's', '−');
  s.line(6 * M, 3 * M, 8 * M, 3 * M).pin('s', 'electric', 8 * M, 3 * M, 'e', 's');
  s.when('High', above('PIC_phi', 0.5));
  s.rect(6.5 * M, 2.4 * M, M, 1.2 * M, LIT);
  return s.done();
}

/** Sensor indutivo: bobina no ímã, diante da roda. */
function reluctance(): SymbolDef {
  const s = new Sym(8 * M, 6 * M);
  wheel(s, 1.2 * M, 3 * M, 1.1 * M);
  s.rect(2.5 * M, 2.7 * M, 4.5 * M, 0.6 * M, { fill: 'stroke' });
  s.text(7.4 * M, 3 * M, 'N', TINY);
  s.line(5 * M, 0, 5 * M, 1.6 * M).pin('p', 'electric', 5 * M, 0, 'n');
  s.line(5 * M, 4.4 * M, 5 * M, 6 * M).pin('n', 'electric', 5 * M, 6 * M, 's');
  // Indutor: quatro meias voltas de 1,6 M a 4,4 M, à esquerda do ímã.
  const r = 0.35 * M;
  for (let k = 0; k < 4; k++) s.arc(5 * M, 1.6 * M + r * (2 * k + 1), r, 90, 270);
  return s.done();
}

// ---------------------------------------------------------------------------
// Unidades de controle

/** Pulsos retangulares do PWM. */
function pulses(s: Sym, x: number, y: number, w: number, h: number): void {
  const q = w / 4;
  s.path([x, y, x, y - h, x + q, y - h, x + q, y, x + 2 * q, y, x + 2 * q, y - h, x + 3 * q, y - h, x + 3 * q, y, x + w, y], { width: 0.8 });
}

function pwmSwitch(): SymbolDef {
  const s = upright('p', 'n', 2 * M, 4 * M);
  s.circle(2 * M, 2 * M, 1.2);
  s.when('Off', below('mode', 0.5)).line(2 * M, 4 * M, M, 2 * M + 3, { width: 1.2 });
  s.when('On', above('mode', 0.5)).line(2 * M, 4 * M, 2 * M, 2 * M + 1, { width: 1.2, color: ACTIVE });
  s.on('StaticLayer');
  pulses(s, 2.6 * M, 3.6 * M, 1.3 * M, 0.8 * M);
  return s.done();
}

function pwmUnit(): SymbolDef {
  const s = new Sym(8 * M, 6 * M);
  s.rect(M, M, 6 * M, 4 * M);
  s.line(2 * M, 0, 2 * M, M).pin('p', 'electric', 2 * M, 0, 'n', '+');
  s.line(6 * M, 0, 6 * M, M).pin('out_p', 'electric', 6 * M, 0, 'n');
  s.line(2 * M, 5 * M, 2 * M, 6 * M).pin('n', 'electric', 2 * M, 6 * M, 's', '−');
  s.line(6 * M, 5 * M, 6 * M, 6 * M).pin('out_n', 'electric', 6 * M, 6 * M, 's');
  s.line(0, 3 * M, M, 3 * M).pin('in_p', 'electric', 0, 3 * M, 'w');
  s.text(2 * M, M + 3, '+', TINY).text(2 * M, 5 * M - 3, '−', TINY);
  s.text(6 * M, M + 3, 'out+', TINY).text(6 * M, 5 * M - 3, 'out−', TINY);
  s.text(M + 2, 3 * M - 3, 'in', TINY, { align: 'left' });
  s.text(4 * M, 2.4 * M, 'PWM', SMALL, { bold: true });
  pulses(s, 3 * M, 3.8 * M, 2 * M, 0.6 * M);
  return s.done();
}

// ---------------------------------------------------------------------------
// Freios (ISO 1219-1 para as ligações; corte esquemático das peças)

const HYD = 'hydraulic';

/** Pinça de disco: A na câmara, B no sangrador; êmbolo e pastilhas andando com `PIC_piston`. */
function discBrake(floating: boolean): SymbolDef {
  const s = new Sym(8 * M, 8 * M);
  const [d0, d1] = [3.7 * M, 4.3 * M];
  // Disco (vista de topo).
  s.rect(d0, 0.8 * M, d1 - d0, 6.4 * M, { fill: 'rgba(128,128,128,0.25)' });
  // Corpo esquerdo com a câmara: A na lateral, sangrador B em cima.
  s.rect(1.2 * M, 2.4 * M, 1.8 * M, 3.2 * M);
  port(s, HYD, 'A', 1.2 * M, 4 * M, 'w', undefined, 1.2 * M);
  port(s, HYD, 'B', 2 * M, 2.4 * M, 'n', undefined, 2.4 * M);
  // Ponte e lado direito: fixos, ou andando com a pinça flutuante.
  if (floating) s.layer('Calliper', { move: { x: { v: 'PIC_calliper', k: -8 } } });
  s.rect(3 * M, 1.8 * M, 2 * M, 0.6 * M);
  s.rect(5 * M, 2.4 * M, 1.8 * M, 3.2 * M);
  if (!floating) s.layer('PistonR', { move: { x: { v: 'PIC_piston', k: -4 } } });
  s.rect(d1 + 1, 3 * M, 3, 2 * M, { fill: 'stroke' });
  if (!floating) s.rect(d1 + 4, 3.1 * M, 6.4, 1.8 * M);
  // Êmbolo e pastilha do lado da câmara: encostam no disco com 1/4 do curso.
  s.layer('PistonL', { move: { x: { v: 'PIC_piston', k: 4 } } });
  s.rect(1.8 * M, 3.1 * M, d0 - 4 - 1.8 * M, 1.8 * M);
  s.rect(d0 - 4, 3 * M, 3, 2 * M, { fill: 'stroke' });
  s.when('Air', above('PIC_ventilation', 0.5));
  s.circle(2.6 * M, 2.9 * M, 1.5, { color: ACTIVE }).circle(2.2 * M, 3.4 * M, 1, { color: ACTIVE });
  return s.done();
}

/** Arco aproximado por segmentos (graus, anti-horário com y para cima). */
function arcPath(cx: number, cy: number, r: number, from: number, to: number, n = 10): number[] {
  const pts: number[] = [];
  for (let k = 0; k <= n; k++) {
    const a = ((from + ((to - from) * k) / n) * Math.PI) / 180;
    pts.push(cx + r * Math.cos(a), cy - r * Math.sin(a));
  }
  return pts;
}

/** Freio a tambor: cilindro de roda em cima, sapatas abrindo com `PIC_piston`, tambor girando. */
function drumBrake(): SymbolDef {
  const s = new Sym(8 * M, 8 * M);
  const c = 4 * M;
  const r = 3 * M;
  s.layer('Drum', { ref: { x: c, y: c }, rotate: { v: 'PIC_drum', k: RAD } });
  s.circle(c, c, r, { width: 1.5 });
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    s.line(c + Math.cos(a) * (r + 1), c + Math.sin(a) * (r + 1), c + Math.cos(a) * (r + 3), c + Math.sin(a) * (r + 3));
  }
  s.on('StaticLayer');
  port(s, HYD, 'A', 3 * M, 1.6 * M, 'n', undefined, 1.6 * M);
  port(s, HYD, 'B', 5 * M, 1.6 * M, 'n', undefined, 1.6 * M);
  s.rect(2.6 * M, 1.6 * M, 2.8 * M, 0.8 * M);
  for (const [side, k] of [
    ['ShoeL', -3],
    ['ShoeR', 3],
  ] as const) {
    s.layer(side, { move: { x: { v: 'PIC_piston', k } } });
    const pts = k < 0 ? arcPath(c, c, r - 3, 110, 250) : arcPath(c, c, r - 3, -70, 70);
    s.path(pts, { width: 2.5 });
  }
  s.on('StaticLayer');
  spring(s, 3 * M, 6.4 * M, 2 * M, 0.6 * M);
  s.circle(c, c, 1.5, { fill: 'stroke' });
  return s.done();
}

/** Pedal com alavanca: articulação em cima, gira com `PIC_pedal`. */
function pedal(s: Sym, px: number, py: number, len: number): void {
  s.layer('Pedal', { ref: { x: px, y: py }, rotate: { v: 'PIC_pedal', k: -25 } });
  s.line(px, py, px, py + len, { width: 1.5 }).line(px - 4, py + len, px + 4, py + len, { width: 2.5 });
  s.on('StaticLayer');
  s.circle(px, py, 1.5, { fill: 'stroke' });
}

/** Cilindro mestre simples: pedal, haste e êmbolo com a mola de retorno; A na ponta. */
function footBrake(): SymbolDef {
  const s = new Sym(10 * M, 6 * M);
  pedal(s, 1.2 * M, M, 4 * M);
  s.rect(4 * M, 2.2 * M, 4 * M, 1.6 * M);
  port(s, HYD, 'A', 8 * M, 3 * M, 'e', undefined, 2 * M);
  s.layer('Piston', { move: { x: { v: 'PIC_piston', k: 2 * M } } });
  s.line(1.2 * M, 3 * M, 4.6 * M, 3 * M, { width: 1.2 });
  s.rect(4.6 * M, 2.3 * M, 0.5 * M, 1.4 * M, { fill: 'stroke' });
  s.on('StaticLayer');
  spring(s, 5.6 * M, 2.4 * M, 2.2 * M, 1.2 * M);
  return s.done();
}

/** Pedal, servofreio e cilindro tandem: C1 entre os êmbolos, C2 diante do secundário. */
function tandemBrake(): SymbolDef {
  const s = new Sym(16 * M, 8 * M);
  pedal(s, 1.2 * M, M, 5.5 * M);
  // Servofreio de vácuo: câmara com o diafragma.
  s.rect(3 * M, 1.5 * M, 3.5 * M, 5 * M);
  s.line(4.75 * M, 1.5 * M, 4.75 * M, 6.5 * M, { dash: 'dash' });
  s.text(4.75 * M, 7.2 * M, 'servo', TINY);
  s.rect(7 * M, 3 * M, 8 * M, 2 * M);
  port(s, HYD, 'C1', 10 * M, 3 * M, 'n', undefined, 3 * M);
  port(s, HYD, 'C2', 13 * M, 3 * M, 'n', undefined, 3 * M);
  s.text(10 * M + 2, 0.8 * M, '1', TINY, { align: 'left' }).text(13 * M + 2, 0.8 * M, '2', TINY, { align: 'left' });
  s.layer('Piston1', { move: { x: { v: 'PIC_piston1', k: 2 * M } } });
  s.line(1.2 * M, 4 * M, 8 * M, 4 * M, { width: 1.2 });
  s.rect(8 * M, 3.1 * M, 0.5 * M, 1.8 * M, { fill: 'stroke' });
  s.on('StaticLayer');
  spring(s, 8.7 * M, 3.4 * M, 2.1 * M, 1.2 * M);
  s.layer('Piston2', { move: { x: { v: 'PIC_piston2', k: 2 * M } } });
  s.rect(11 * M, 3.1 * M, 0.5 * M, 1.8 * M, { fill: 'stroke' });
  s.on('StaticLayer');
  spring(s, 11.7 * M, 3.4 * M, 3.1 * M, 1.2 * M);
  return s.done();
}

// ---------------------------------------------------------------------------
// Carro

const CAR_TOP = ['B_FL', 'B_FR', 'B_RL', 'B_RR', 'W_FL', 'W_FR', 'W_RL', 'W_RR', 'RD_E', 'CD', 'IL_ABS'];
const CAR_BOTTOM = ['IL_OP', 'IL_LB', 'IL_FOG_F', 'LB_L', 'LB_R', 'FOG_LT_L', 'FOG_LT_R', 'R_LT_L', 'R_LT_R', 'BRK_LT_L', 'BRK_LT_R'];

/** Lâmpada redonda acesa pela claridade `v`. */
function glowLamp(s: Sym, v: string, cx: number, cy: number, r: number, color: string): void {
  s.when(`Lit_${v}`, above(v, 0.02), { glow: { v, color } });
  s.circle(cx, cy, r, { width: 0.1, color });
  s.on('StaticLayer');
  s.circle(cx, cy, r, { width: 0.6 });
}

/**
 * Carro visto de cima, andando para cima: rodas com a marca rolando, faróis,
 * neblina, lanternas e luzes de freio acesas pelas saídas; faixas da pista
 * passando; painel com velocidade, rotação, marcha, modo e indicadores.
 */
function car(): SymbolDef {
  const s = new Sym(24 * M, 18 * M);
  s.rect(M, M, 22 * M, 16 * M);
  const names = (list: readonly string[], y: number, align: 'left' | 'right') =>
    list.forEach((n, i) => s.text(2 * M * (i + 1), y, n, TINY, { rotation: 90, align }));
  CAR_TOP.forEach((n, i) => s.line(2 * M * (i + 1), 0, 2 * M * (i + 1), M).pin(n, 'electric', 2 * M * (i + 1), 0, 'n'));
  CAR_BOTTOM.forEach((n, i) => s.line(2 * M * (i + 1), 17 * M, 2 * M * (i + 1), 18 * M).pin(n, 'electric', 2 * M * (i + 1), 18 * M, 's'));
  names(CAR_TOP, M + 2, 'right');
  names(CAR_BOTTOM, 17 * M - 2, 'left');
  // Pista: faixas passando com `PIC_lane` (um período a cada 2 m).
  s.layer('Lane', { move: { y: { v: 'PIC_lane', k: 3 * M } } });
  for (const x of [3 * M, 15 * M]) for (const y of [4.5 * M, 7.5 * M, 10.5 * M]) s.line(x, y, x, y + 1.2 * M, { width: 1.5 });
  s.on('StaticLayer');
  // Carroceria e para-brisa.
  s.rect(6 * M, 5 * M, 6 * M, 9 * M, { width: 1.2 });
  s.path([6.6 * M, 7.4 * M, 7.2 * M, 6.6 * M, 10.8 * M, 6.6 * M, 11.4 * M, 7.4 * M]);
  s.rect(6.8 * M, 8 * M, 4.4 * M, 3.8 * M, { width: 0.5 });
  // Rodas com a marca de rolagem.
  const wheels: [string, number, number][] = [
    ['PIC_wheelFL', 5.2 * M, 6 * M],
    ['PIC_wheelFR', 12 * M, 6 * M],
    ['PIC_wheelRL', 5.2 * M, 11.2 * M],
    ['PIC_wheelRR', 12 * M, 11.2 * M],
  ];
  const WL = 1.8 * M;
  for (const [v, x, y] of wheels) {
    s.rect(x, y, 0.8 * M, WL, { fill: 'rgba(64,64,64,0.6)' });
    s.layer(`Tread_${v}`, { move: { y: { v, k: -(WL - 2) / (2 * Math.PI) } } });
    s.line(x, y + WL - 1, x + 0.8 * M, y + WL - 1, { width: 1, color: '#ffffff' });
    s.on('StaticLayer');
  }
  // Faróis e neblina na frente; lanternas e freio atrás.
  glowLamp(s, 'light_LB_L', 7 * M, 5.5 * M, 0.45 * M, LAMP);
  glowLamp(s, 'light_LB_R', 11 * M, 5.5 * M, 0.45 * M, LAMP);
  glowLamp(s, 'light_FOG_LT_L', 8.1 * M, 5.5 * M, 0.3 * M, LAMP);
  glowLamp(s, 'light_FOG_LT_R', 9.9 * M, 5.5 * M, 0.3 * M, LAMP);
  glowLamp(s, 'light_REAR_LT_L', 7 * M, 13.5 * M, 0.4 * M, '#ff2020');
  glowLamp(s, 'light_REAR_LT_R', 11 * M, 13.5 * M, 0.4 * M, '#ff2020');
  glowLamp(s, 'light_BRK_LT_L', 8.2 * M, 13.5 * M, 0.4 * M, '#ff2020');
  glowLamp(s, 'light_BRK_LT_R', 9.8 * M, 13.5 * M, 0.4 * M, '#ff2020');
  // Painel.
  const px = 17 * M;
  s.rect(16.4 * M, 4.4 * M, 6 * M, 9.6 * M, { width: 0.6 });
  s.display({ v: 'v', x: px + 2.6 * M, y: 5.4 * M, size: SMALL, decimals: 0, scale: 3.6, suffix: ' km/h' });
  s.display({ v: 'rpm', x: px + 2.6 * M, y: 6.6 * M, size: SMALL, decimals: 0, scale: RPM, suffix: ' 1/min' });
  s.display({ v: 'gear', x: px + 2.6 * M, y: 7.8 * M, size: SMALL, decimals: 0, prefix: 'marcha ' });
  // Barras de velocidade e rotação.
  s.rect(px - 0.2 * M, 8.6 * M, 5.4 * M, 0.5 * M, { width: 0.4 }).rect(px - 0.2 * M, 9.3 * M, 5.4 * M, 0.5 * M, { width: 0.4 });
  s.layer('SpeedBar', { ref: { x: px - 0.2 * M, y: 8.6 * M }, scale: { x: { v: 'PIC_speed', k: 1, base: 1 } } });
  s.rect(px - 0.2 * M, 8.6 * M, 5.4 * M, 0.5 * M, { fill: 'rgba(0,120,212,0.5)', color: 'transparent' });
  s.layer('RpmBar', { ref: { x: px - 0.2 * M, y: 9.3 * M }, scale: { x: { v: 'PIC_rpm', k: 1, base: 1 } } });
  s.rect(px - 0.2 * M, 9.3 * M, 5.4 * M, 0.5 * M, { fill: 'rgba(208,0,0,0.5)', color: 'transparent' });
  s.on('StaticLayer');
  // Modo de direção R, N, D.
  (['R', 'N', 'D'] as const).forEach((m, k) => {
    const x = px + 0.6 * M + 1.8 * M * k;
    s.when(`Mode${m}`, is('PIC_gear_lever', k - 1));
    s.rect(x - 0.5 * M, 10.1 * M, M, M, LIT);
    s.on('StaticLayer');
    s.text(x, 10.6 * M, m, SMALL, { bold: true });
  });
  // Indicadores: pressão do óleo, ABS, farol baixo, neblina e motor ligado.
  const lamps: [string, string, string][] = [
    ['indicator_oil_pressure', '#ff2020', 'óleo'],
    ['indicator_ABS', '#ffa000', 'ABS'],
    ['indicator_lowbeam', '#20c020', 'farol'],
    ['indicator_foglight_F', '#20c020', 'nebl.'],
    ['light_startEngine', '#20c020', 'motor'],
  ];
  lamps.forEach(([v, color, label], k) => {
    const x = px + 1.1 * M * k;
    glowLamp(s, v, x, 12.2 * M, 0.4 * M, color);
    s.text(x, 13.3 * M, label, 2.4);
  });
  return s.done();
}

export function registerAutomotive(r: SymbolRegistry): void {
  const sw = (n: string) => `Automotive.Switch.${n}`;
  r.register(sw('FogLightSwitch'), fogLight);
  r.register(sw('IgnitionStarterSwitch'), ignition);
  r.register(sw('LightSwitch'), light);
  r.register(sw('WarningLightSwitch'), warningLight);
  r.register(sw('WiperSwitch'), wiper);
  r.register(sw('SwitchConfigurable'), configurable);
  r.register(sw('Switch3Positions1_3'), () => selector(3, 1));
  r.register(sw('Switch4Positions0_3'), () => selector(3, 0));
  r.register(sw('Switch4Positions1_4'), () => selector(4, 1));
  r.register(sw('Switch5Positions0_4'), () => selector(4, 0));
  r.register(sw('Switch5Positions1_5'), () => selector(5, 1));
  r.register(sw('Switch6Positions0_5'), () => selector(5, 0));
  r.register('Automotive.Actuator.ProportionalSolenoid', proportionalSolenoid);
  r.register('Automotive.Actuator.Starter', starter);
  r.register('Automotive.Actuator.WiperMotorOneStage', () => wiperMotor(false));
  r.register('Automotive.Actuator.WiperMotorTwoStage', () => wiperMotor(true));
  r.register('Automotive.Misc.Generator', generator);
  r.register('Automotive.Sensor.Hallsensor', hall);
  r.register('Automotive.Sensor.ReluctanceSpeedSensor', reluctance);
  r.register('Automotive.ControlUnit.PWM_switch', pwmSwitch);
  r.register('Automotive.ControlUnit.PWM_01', pwmUnit);
  r.register('Automotive.ControlUnit.ABS', () =>
    controlUnit('ABS', ['P1', 'P2', 'P3', 'P4', 'P5', 'P7', 'P10', 'P11', 'P18', 'P19'], ['P21', 'P24', 'P25', 'P28', 'P35', 'P36', 'P37', 'P38', 'P39', 'CAR']),
  );
  r.register('Automotive.ControlUnit.OilPressure_J623_part', () =>
    controlUnit('p óleo', ['A01', 'A37', 'A38', 'A39', 'A40', 'A93'], ['A94', 'A95', 'B01', 'B09', 'B12']),
  );
  r.register('Automotive.Animations.DiscBrakeFixedCalliper', () => discBrake(false));
  r.register('Automotive.Animations.DiscBrakeFloatingCalliper', () => discBrake(true));
  r.register('Automotive.Animations.DrumBrake', drumBrake);
  r.register('Automotive.Animations.FootBrakeSimple', footBrake);
  r.register('Automotive.Animations.FootBrakeTandemCylinderBooster', tandemBrake);
  r.register('Automotive.Animations.Car', car);
}
