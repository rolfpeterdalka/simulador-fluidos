/** Resistores especiais e grupos (IEC 60617): LDR, termistores, VDR, filme quente, sensor de pressão resistivo, transformador, pessoa, potenciômetro duplo, lâmpada com LDR ou fotodiodo, lâmpada de dois filamentos e indicador intermitente. */
import { above, Sym } from '../draw.ts';
import type { SymbolRegistry } from '../registry.ts';
import { M, type SymbolDef } from '../types.ts';
import { ACTIVE, diode, lampX, TEXT, upright } from './electric-kit.ts';

const LIGHT = '#ffd000';

/** Corpo de resistor em pé entre (2 M, 1,5 M) e (2 M, 4,5 M). */
function body(s: Sym): void {
  s.rect(2 * M - 4, 1.5 * M, 8, 3 * M);
}

/** Duas setas de luz chegando ao componente pela direita. */
function lightIn(s: Sym, x: number, y: number): void {
  s.line(x + 1.6 * M, y - 1.2 * M, x + 0.4 * M, y - 0.4 * M, { end: 'arrow', width: 0.7 });
  s.line(x + 1.6 * M, y - 0.2 * M, x + 0.4 * M, y + 0.6 * M, { end: 'arrow', width: 0.7 });
}

/** Resistor que varia com uma grandeza (IEC 60617-04-01-03): traço oblíquo com pé e a grandeza ao lado. */
function nonLinear(text: string): SymbolDef {
  const s = upright('p', 'n', 1.5 * M, 4.5 * M, { w: 6 * M });
  body(s);
  s.path([M - 3, 4.6 * M, M, 4.6 * M, 3 * M + 3, 1.4 * M], { width: 0.8 });
  s.text(3.5 * M, 4.3 * M, text, TEXT, { align: 'left' });
  return s.done();
}

function ldr(): SymbolDef {
  const s = upright('p', 'n', 1.5 * M, 4.5 * M, { w: 6 * M });
  s.when('Light', above('PIC_Halo', 0.02), { glow: { v: 'PIC_Halo', color: LIGHT } });
  s.rect(2 * M - 6, 1.2 * M, 12, 3.6 * M, { width: 0.1, color: LIGHT });
  s.on('StaticLayer');
  body(s);
  lightIn(s, 2 * M + 4, 3 * M);
  return s.done();
}

/** Sensor de massa de ar de filme quente: resistor com o fluxo de ar atravessando. */
function hotFilm(): SymbolDef {
  const s = upright('p', 'n', 1.5 * M, 4.5 * M, { w: 6 * M });
  body(s);
  for (const y of [2.3 * M, 3.7 * M]) s.line(3 * M, y, 5.5 * M, y, { start: 'arrow', width: 0.6 });
  s.text(4.2 * M, 3 * M, 'ϑ', 4);
  s.display({ v: 'R', x: 3 * M, y: 5.3 * M, size: 3.5, decimals: 1, suffix: ' Ω', align: 'left' });
  return s.done();
}

/** Sensor de pressão resistivo: resistor com a seta de variação e a força chegando por cima. */
function forceSensor(): SymbolDef {
  const s = upright('p', 'n', 1.5 * M, 4.5 * M, { w: 6 * M });
  body(s);
  s.line(M - 2, 4.6 * M, 3 * M + 2, 1.4 * M, { end: 'arrow', width: 0.7 });
  s.text(4.2 * M, 3 * M, 'p', TEXT);
  return s.done();
}

/** Transformador: dois enrolamentos com o núcleo; polaridade opcional. */
function transformer(pe: boolean, core: boolean, polarity: boolean): SymbolDef {
  const s = new Sym(8 * M, 6 * M);
  const coil = (x: number, side: 1 | -1) => {
    for (let i = 0; i < 4; i++) s.arc(x, 1.5 * M + 4.5 + i * 9, 4.5, side > 0 ? -90 : 90, side > 0 ? 90 : 270);
  };
  for (const [x, a, b, side] of [[2 * M, 'p1', 'n1', 1], [6 * M, 'p2', 'n2', -1]] as const) {
    s.line(x, 0, x, 1.5 * M).line(x, 4.5 * M, x, 6 * M);
    s.pin(a, 'electric', x, 0, 'n').pin(b, 'electric', x, 6 * M, 's');
    coil(x, side);
  }
  if (core) s.line(3.75 * M, 1.2 * M, 3.75 * M, 4.8 * M).line(4.25 * M, 1.2 * M, 4.25 * M, 4.8 * M);
  if (polarity) s.circle(2 * M + 8, 1.5 * M, 1.2, { fill: 'stroke' }).circle(6 * M - 8, 1.5 * M, 1.2, { fill: 'stroke' });
  if (pe) {
    s.line(4 * M, 4.8 * M, 4 * M, 6 * M).pin('PE', 'electric', 4 * M, 6 * M, 's');
    s.text(4 * M + 2, 5.6 * M, 'PE', 3.5, { align: 'left' });
  }
  return s.done();
}

/** Pessoa: boneco com as mãos e os pés nos conectores; vermelho com corrente perigosa. */
function human(): SymbolDef {
  const s = new Sym(6 * M, 10 * M);
  const figure = (color?: string) => {
    const st = color ? { color, width: 1.3 } : {};
    s.circle(3 * M, 1.5 * M, 0.9 * M, st);
    s.line(3 * M, 2.4 * M, 3 * M, 6 * M, st);
    s.line(0, 4 * M, 3 * M, 3.2 * M, st).line(3 * M, 3.2 * M, 6 * M, 4 * M, st);
    s.line(3 * M, 6 * M, M, 10 * M, st).line(3 * M, 6 * M, 5 * M, 10 * M, st);
  };
  figure();
  s.pin('AL', 'electric', 0, 4 * M, 'w').pin('AR', 'electric', 6 * M, 4 * M, 'e');
  s.pin('LL', 'electric', M, 10 * M, 's').pin('LR', 'electric', 5 * M, 10 * M, 's');
  s.when('Danger', above('color', 1.5));
  figure(ACTIVE);
  s.on('StaticLayer');
  s.display({ v: 'i', x: 3.6 * M, y: 6 * M, size: 3.5, scale: 1000, decimals: 1, suffix: ' mA', align: 'left' });
  return s.done();
}

/** Potenciômetro duplo: dois potenciômetros com os cursores ligados por traço mecânico. */
function doublePotentiometer(): SymbolDef {
  const s = new Sym(10 * M, 6 * M);
  for (const [x, p, n, d, side] of [[3 * M, 'p1', 'n1', 'd1', -1], [7 * M, 'p2', 'n2', 'd2', 1]] as const) {
    s.line(x, 0, x, 1.5 * M).line(x, 4.5 * M, x, 6 * M);
    s.rect(x - 4, 1.5 * M, 8, 3 * M);
    s.pin(p, 'electric', x, 0, 'n').pin(n, 'electric', x, 6 * M, 's');
    const xe = side < 0 ? 0 : 10 * M;
    s.line(xe, 3 * M, x + side * (4 + 0.6 * M), 3 * M).line(x + side * (4 + 0.6 * M), 3 * M, x + side * 4, 3 * M, { end: 'arrow' });
    s.pin(d, 'electric', xe, 3 * M, side < 0 ? 'w' : 'e');
  }
  s.line(3 * M + 4, 2.2 * M, 7 * M - 4, 2.2 * M, { dash: 'dash', width: 0.7 });
  return s.done();
}

/** Lâmpada em pé de x entre os conectores a (em cima) e b (embaixo), acesa pelo brilho v. */
function lampAt(s: Sym, x: number, a: string, b: string, v: string): void {
  s.line(x, 0, x, 1.5 * M).line(x, 4.5 * M, x, 6 * M);
  s.pin(a, 'electric', x, 0, 'n').pin(b, 'electric', x, 6 * M, 's');
  s.when(`Lit_${a}`, above(v, 0.02), { glow: { v, color: LIGHT } });
  s.circle(x, 3 * M, 1.5 * M, { width: 0.1, color: LIGHT });
  s.on('StaticLayer');
  lampX(s, x, 3 * M, 1.5 * M);
}

/** Grupo de lâmpada (p1–n1) com LDR ou fotodiodo (p2–n2): a luz passa pelo anteparo. */
function lampGroup(photodiode: boolean): SymbolDef {
  const s = new Sym(8 * M, 6 * M);
  lampAt(s, 2 * M, 'p1', 'n1', 'brightness');
  const x = 6 * M;
  s.line(x, 0, x, 1.5 * M).line(x, 4.5 * M, x, 6 * M);
  s.pin('p2', 'electric', x, 0, 'n').pin('n2', 'electric', x, 6 * M, 's');
  if (photodiode) {
    s.line(x, 1.5 * M, x, 4.5 * M);
    diode(s, x, 3 * M, 9);
  } else s.rect(x - 4, 1.5 * M, 8, 3 * M);
  s.line(3.6 * M, 2.4 * M, 5 * M, 2.4 * M, { end: 'arrow', width: 0.7 });
  s.line(3.6 * M, 3.6 * M, 5 * M, 3.6 * M, { end: 'arrow', width: 0.7 });
  s.layer('Shutter', { move: { y: { v: 'PIC_alpha', k: -1.4 * M } } });
  s.rect(4.1 * M, 1.9 * M, 0.3 * M, 2.2 * M, { fill: 'stroke', width: 0.3 });
  return s.done();
}

/** Lâmpada de dois filamentos: filamento 1 de p e filamento 2 de AI até n (comum). */
function twoFilamentLamp(): SymbolDef {
  const s = new Sym(6 * M, 6 * M);
  for (const [k, v] of [[1, 'brightness1'], [2, 'brightness2']] as const) {
    s.when(`Lit${k}`, above(v, 0.02), { glow: { v, color: LIGHT } });
    s.circle(3 * M, 3 * M, (k === 1 ? 1.8 : 1.2) * M, { width: 0.1, color: LIGHT });
  }
  s.on('StaticLayer');
  s.circle(3 * M, 3 * M, 1.8 * M);
  s.line(2 * M, 0, 2 * M, 2.2 * M).line(4 * M, 0, 4 * M, 2.2 * M);
  s.arc(2.5 * M, 2.2 * M, 0.5 * M, 0, 180).arc(3.5 * M, 2.2 * M, 0.5 * M, 0, 180);
  s.line(3 * M, 2.2 * M, 3 * M, 6 * M);
  s.pin('p', 'electric', 2 * M, 0, 'n').pin('AI', 'electric', 4 * M, 0, 'n').pin('n', 'electric', 3 * M, 6 * M, 's');
  s.text(2 * M - 2, 1 * M, '1', 3.5, { align: 'right' }).text(4 * M + 2, 1 * M, '2', 3.5, { align: 'left' });
  return s.done();
}

/** Indicador intermitente: lâmpada com duas entradas e as marcas de pisca. */
function blinking(): SymbolDef {
  const s = new Sym(6 * M, 6 * M);
  s.when('Lit', above('brightness', 0.5), { glow: { v: 'brightness', color: '#40ff40' } });
  s.circle(3 * M, 3 * M, 1.5 * M, { width: 0.1, color: '#40ff40' });
  s.on('StaticLayer');
  lampX(s, 3 * M, 3 * M, 1.5 * M);
  s.line(2 * M, 0, 2 * M, 1.9 * M).line(4 * M, 0, 4 * M, 1.9 * M).line(3 * M, 4.5 * M, 3 * M, 6 * M);
  s.pin('p1', 'electric', 2 * M, 0, 'n').pin('p2', 'electric', 4 * M, 0, 'n').pin('n', 'electric', 3 * M, 6 * M, 's');
  for (const a of [20, 160]) {
    const r = (a * Math.PI) / 180;
    s.line(3 * M + 1.9 * M * Math.cos(r), 3 * M + 1.9 * M * Math.sin(r), 3 * M + 2.6 * M * Math.cos(r), 3 * M + 2.6 * M * Math.sin(r), { width: 0.7 });
  }
  return s.done();
}

export function registerElectricSpecial(r: SymbolRegistry): void {
  r.register('ET.Basic.ResistorLDR', () => ldr());
  r.register('ET.Basic.ResistorNTC', () => nonLinear('−ϑ'));
  r.register('ET.Basic.ResistorNTC2', () => nonLinear('−ϑ'));
  r.register('ET.Basic.ResistorPTC', () => nonLinear('+ϑ'));
  r.register('ET.Basic.ResistorVDR', () => nonLinear('U'));
  r.register('ET.Basic.ResistorHFM', () => hotFilm());
  r.register('ET.Basic.PressureSensor', () => forceSensor());
  r.register('ET.Basic.Transformer', (c) => transformer(false, c.params.showCoreLine?.toLowerCase() !== 'false', c.params.showPolarity?.toLowerCase() !== 'false'));
  r.register('ET.Basic.TransformerPE', () => transformer(true, true, true));
  r.register('ET.Group.Human', () => human());
  r.register('ET.Group.Potentiometer2x', () => doublePotentiometer());
  r.register('ET.Group.LampLDR', () => lampGroup(false));
  r.register('ET.Group.LampPhotodiode', () => lampGroup(true));
  r.register('ET.Sensor.TwoFilamentLamp', () => twoFilamentLamp());
  r.register('ET.Sensor.BlinkingIndicator', () => blinking());
}
