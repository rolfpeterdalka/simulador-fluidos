/**
 * Semicondutores fora do núcleo mínimo (IEC 60617-05 e 60617-13): diodo
 * Zener, fotodiodo, LED bicolor, tiristor, triac, diac, transistor de
 * unijunção, optoacopladores, JFET, MOSFET e amplificador operacional.
 */
import { above, Sym } from '../draw.ts';
import type { SymbolRegistry } from '../registry.ts';
import { M, type SymbolDef } from '../types.ts';
import { diode, TEXT, upright } from './electric-kit.ts';

const LIGHT = '#ffd000';

/** Diodo apontando para cima (catodo em cima). */
function diodeUp(s: Sym, cx: number, cy: number, size: number): void {
  const h = size * 0.866;
  s.poly([cx - size / 2, cy + h / 2, cx + size / 2, cy + h / 2, cx, cy - h / 2]);
  s.line(cx - size / 2, cy - h / 2, cx + size / 2, cy - h / 2);
}

/** Eixo vertical com conectores em cima e embaixo e o corpo entre `top` e `bottom`. */
function axis(s: Sym, a: string, b: string, x: number, top: number, bottom: number): void {
  s.line(x, 0, x, top).line(x, bottom, x, s.height);
  s.pin(a, 'electric', x, 0, 'n').pin(b, 'electric', x, s.height, 's');
}

/** Duas setas de luz saindo (emissor) ou chegando (receptor) ao lado de (x, y). */
function rays(s: Sym, x: number, y: number, out: boolean): void {
  for (const dy of [-0.5 * M, 0.3 * M]) {
    const [x1, y1, x2, y2] = [x, y + dy, x + 1.1 * M, y + dy - 0.8 * M];
    if (out) s.line(x1, y1, x2, y2, { end: 'arrow', width: 0.7 });
    else s.line(x2, y2, x1, y1, { end: 'arrow', width: 0.7 });
  }
}

function zener(): SymbolDef {
  const s = upright('p', 'n', 2 * M, 4 * M, { w: 5 * M });
  s.line(2 * M, 2 * M, 2 * M, 4 * M);
  diode(s, 2 * M, 3 * M, 9);
  const yb = 3 * M + 9 * 0.433;
  s.line(2 * M + 4.5, yb, 2 * M + 4.5, yb - 2.5).line(2 * M - 4.5, yb, 2 * M - 4.5, yb + 2.5);
  return s.done();
}

function photodiode(): SymbolDef {
  const s = upright('p', 'n', 2 * M, 4 * M, { w: 5 * M });
  s.when('Light', above('PIC_Halo', 0.02), { glow: { v: 'PIC_Halo', color: LIGHT } });
  s.circle(2 * M, 3 * M, 1.6 * M, { width: 0.1, color: LIGHT });
  s.on('StaticLayer');
  s.line(2 * M, 2 * M, 2 * M, 4 * M);
  diode(s, 2 * M, 3 * M, 9);
  rays(s, 2 * M + 4, 3 * M, false);
  return s.done();
}

/** LED bicolor: verde de p para n à esquerda, vermelho de n para p à direita. */
function bicolorLed(): SymbolDef {
  const s = new Sym(5 * M, 6 * M);
  const [xl, xr] = [1.2 * M, 2.8 * M];
  axis(s, 'p', 'n', 2 * M, 1.6 * M, 4.4 * M);
  s.line(xl, 1.6 * M, xr, 1.6 * M).line(xl, 4.4 * M, xr, 4.4 * M);
  s.when('LitG', above('brightnessG', 0.02), { glow: { v: 'brightnessG', color: '#20d020' } });
  s.circle(xl, 3 * M, 1.1 * M, { width: 0.1, color: '#20d020' });
  s.when('LitR', above('brightnessR', 0.02), { glow: { v: 'brightnessR', color: '#ff2020' } });
  s.circle(xr, 3 * M, 1.1 * M, { width: 0.1, color: '#ff2020' });
  s.on('StaticLayer');
  for (const x of [xl, xr]) s.line(x, 1.6 * M, x, 4.4 * M);
  diode(s, xl, 3 * M, 7);
  diodeUp(s, xr, 3 * M, 7);
  rays(s, xr + 4, 2.6 * M, true);
  return s.done();
}

/** Tiristor: diodo com o gatilho saindo do catodo. */
function thyristor(): SymbolDef {
  const s = new Sym(5 * M, 6 * M);
  const x = 3 * M;
  axis(s, 'A', 'K', x, 2 * M, 4 * M);
  s.line(x, 2 * M, x, 4 * M);
  diode(s, x, 3 * M, 10);
  s.path([x - 5, 3 * M + 4.33, M, 5 * M, 0, 5 * M]);
  s.pin('G', 'electric', 0, 5 * M, 'w');
  s.text(x + 2, 0.6 * M, 'A', 4, { align: 'left' }).text(x + 2, 5.4 * M, 'K', 4, { align: 'left' }).text(0.5 * M, 5 * M - 4, 'G', 4);
  return s.done();
}

/** Dois diodos antiparalelos entre duas barras (triac e diac). */
function antiparallel(s: Sym, x: number): void {
  s.line(x - 7, 2 * M, x + 7, 2 * M).line(x - 7, 4 * M, x + 7, 4 * M);
  const h = 2 * M;
  s.poly([x - 7, 2 * M, x + 1, 2 * M, x - 3, 2 * M + h]);
  s.poly([x - 1, 4 * M, x + 7, 4 * M, x + 3, 4 * M - h]);
}

function triac(): SymbolDef {
  const s = new Sym(6 * M, 6 * M);
  const x = 3 * M;
  axis(s, 'MT2', 'MT1', x, 2 * M, 4 * M);
  antiparallel(s, x);
  s.path([x + 7, 4 * M, 5 * M, 5 * M, 6 * M, 5 * M]);
  s.pin('G', 'electric', 6 * M, 5 * M, 'e');
  s.text(x - 2, 0.6 * M, 'MT2', 3.5, { align: 'right' }).text(x - 2, 5.4 * M, 'MT1', 3.5, { align: 'right' }).text(5.5 * M, 5 * M - 4, 'G', 4);
  return s.done();
}

function diac(): SymbolDef {
  const s = new Sym(4 * M, 6 * M);
  axis(s, 'A1', 'A2', 2 * M, 2 * M, 4 * M);
  antiparallel(s, 2 * M);
  return s.done();
}

/** Transistor de unijunção: barra de base com B2 e B1 e o emissor inclinado com seta. */
function ujt(): SymbolDef {
  const s = new Sym(5 * M, 6 * M);
  const x = 3 * M;
  s.line(x, 1.5 * M, x, 4.5 * M, { width: 1.5 });
  s.path([x, 2 * M, 4 * M, 2 * M, 4 * M, 0]).pin('B2', 'electric', 4 * M, 0, 'n');
  s.path([x, 4 * M, 4 * M, 4 * M, 4 * M, 6 * M]).pin('B1', 'electric', 4 * M, 6 * M, 's');
  s.line(0, 4 * M, M, 4 * M).line(M, 4 * M, x - 1, 3.2 * M, { end: 'arrow' });
  s.pin('E', 'electric', 0, 4 * M, 'w');
  s.text(4 * M + 2, 0.6 * M, 'B2', 3.5, { align: 'left' }).text(4 * M + 2, 5.4 * M, 'B1', 3.5, { align: 'left' }).text(0.5 * M, 4 * M - 4, 'E', 4);
  return s.done();
}

/** Optoacoplador: LED (p, n) à esquerda, tiristor ou triac à direita, num invólucro tracejado. */
function optocoupler(triacOut: boolean): SymbolDef {
  const s = new Sym(7 * M, 6 * M);
  const [xl, xr] = [M, 5 * M];
  s.rect(0.3 * M, 1.2 * M, 6.4 * M, 3.6 * M, { dash: 'dash', width: 0.5 });
  axis(s, 'p', 'n', xl, 2 * M, 4 * M);
  s.when('Lit', above('brightness', 0.02), { glow: { v: 'brightness', color: LIGHT } });
  s.circle(xl, 3 * M, 1.2 * M, { width: 0.1, color: LIGHT });
  s.on('StaticLayer');
  s.line(xl, 2 * M, xl, 4 * M);
  diode(s, xl, 3 * M, 8);
  rays(s, xl + 5, 3.2 * M, true);
  if (triacOut) {
    axis(s, 'MT2', 'MT1', xr, 2 * M, 4 * M);
    antiparallel(s, xr);
  } else {
    axis(s, 'A', 'K', xr, 2 * M, 4 * M);
    s.line(xr, 2 * M, xr, 4 * M);
    diode(s, xr, 3 * M, 9);
  }
  return s.done();
}

/** JFET: canal vertical, gatilho com seta (para dentro no canal N, para fora no P). */
function jfet(p: boolean): SymbolDef {
  const s = new Sym(5 * M, 6 * M);
  const x = 3 * M;
  s.line(x, 1.5 * M, x, 4.5 * M, { width: 1.5 });
  s.path([x, 2 * M, 4 * M, 2 * M, 4 * M, 0]).pin('D', 'electric', 4 * M, 0, 'n');
  s.path([x, 4 * M, 4 * M, 4 * M, 4 * M, 6 * M]).pin('S', 'electric', 4 * M, 6 * M, 's');
  s.line(0, 4 * M, x, 4 * M, p ? { start: 'arrow' } : { end: 'arrow' });
  s.pin('G', 'electric', 0, 4 * M, 'w');
  s.text(4 * M + 2, 0.6 * M, 'D', 4, { align: 'left' }).text(4 * M + 2, 5.4 * M, 'S', 4, { align: 'left' }).text(0.5 * M, 4 * M - 4, 'G', 4);
  return s.done();
}

/** MOSFET de enriquecimento: gatilho isolado, canal interrompido e seta do substrato ligado à fonte. */
function mosfet(p: boolean): SymbolDef {
  const s = new Sym(5 * M, 6 * M);
  const x = 3 * M;
  s.line(2.4 * M, 1.6 * M, 2.4 * M, 4.4 * M);
  s.line(0, 4 * M, 2.4 * M, 4 * M).pin('G', 'electric', 0, 4 * M, 'w');
  for (const y of [1.5 * M, 2.65 * M, 3.8 * M]) s.line(x, y, x, y + 0.7 * M, { width: 1.5 });
  s.path([x, 1.85 * M, 4 * M, 1.85 * M, 4 * M, 0]).pin('D', 'electric', 4 * M, 0, 'n');
  s.path([x, 4.15 * M, 4 * M, 4.15 * M, 4 * M, 6 * M]).pin('S', 'electric', 4 * M, 6 * M, 's');
  s.line(4 * M, 3 * M, x, 3 * M, p ? { start: 'arrow' } : { end: 'arrow' }).line(4 * M, 3 * M, 4 * M, 4.15 * M);
  s.text(4 * M + 2, 0.6 * M, 'D', 4, { align: 'left' }).text(4 * M + 2, 5.4 * M, 'S', 4, { align: 'left' }).text(0.5 * M, 4 * M - 4, 'G', 4);
  return s.done();
}

/** Amplificador operacional (IEC 60617-13): triângulo com ∞, entradas − e +; alimentação opcional. */
function opAmp(supply: boolean): SymbolDef {
  const s = new Sym(8 * M, 6 * M);
  s.poly([1.5 * M, 0.5 * M, 1.5 * M, 5.5 * M, 6.5 * M, 3 * M]);
  s.line(0, 2 * M, 1.5 * M, 2 * M).pin('in_n', 'electric', 0, 2 * M, 'w');
  s.line(0, 4 * M, 1.5 * M, 4 * M).pin('in_p', 'electric', 0, 4 * M, 'w');
  s.line(6.5 * M, 3 * M, 8 * M, 3 * M).pin('out', 'electric', 8 * M, 3 * M, 'e');
  s.text(2 * M, 2 * M, '−', 6).text(2 * M, 4 * M, '+', 6).text(3.4 * M, 3 * M, '∞', 6);
  if (supply) {
    s.line(4 * M, 0, 4 * M, 1.75 * M).pin('VMax', 'electric', 4 * M, 0, 'n');
    s.line(4 * M, 6 * M, 4 * M, 4.25 * M).pin('VMin', 'electric', 4 * M, 6 * M, 's');
    s.text(4 * M + 2, 0.5 * M, '+U', 3.5, { align: 'left' }).text(4 * M + 2, 5.5 * M, '−U', 3.5, { align: 'left' });
  }
  s.display({ v: 'v_out', x: 6.6 * M, y: 4.3 * M, size: 3.5, decimals: 2, suffix: ' V', align: 'left' });
  return s.done();
}

export function registerElectricSemiconductors(r: SymbolRegistry): void {
  r.register('ET.Semiconductor.ZDiode', () => zener());
  r.register('ET.Semiconductor.Photodiode', () => photodiode());
  r.register('ET.Semiconductor.LED_green_red', () => bicolorLed());
  r.register('ET.Semiconductor.Thyristor', () => thyristor());
  r.register('ET.Semiconductor.Triac', () => triac());
  r.register('ET.Semiconductor.Diac', () => diac());
  r.register('ET.Semiconductor.UJT', () => ujt());
  r.register('ET.Semiconductor.Opto_SCR', () => optocoupler(false));
  r.register('ET.Semiconductor.OptoTriac', () => optocoupler(true));
  r.register(['ET.Semiconductor.NJFET', 'ET.Semiconductor.NJFET_2N3819'], () => jfet(false));
  r.register(['ET.Semiconductor.PJFET', 'ET.Semiconductor.PJFET_2N3820'], () => jfet(true));
  r.register('ET.Semiconductor.BUZ10', () => mosfet(false));
  r.register('ET.Semiconductor.BS250', () => mosfet(true));
  r.register(['ET.Semiconductor.OpAmp', 'ET.Semiconductor.OpAmp3'], () => opAmp(false));
  r.register(['ET.Semiconductor.OpAmp2', 'ET.Semiconductor.OpAmp4'], () => opAmp(true));
}
