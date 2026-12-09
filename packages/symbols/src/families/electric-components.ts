/** Fontes, potenciais, componentes passivos, semicondutores, instrumentos, lâmpadas, fusível e motor (IEC 60617). */
import { above, Sym } from '../draw.ts';
import type { Style } from '../types.ts';
import { rotation } from '../iso1219.ts';
import type { SymbolRegistry } from '../registry.ts';
import { M, type SymbolDef } from '../types.ts';
import { ACTIVE, diode, lampX, lying, TEXT, upright } from './electric-kit.ts';

const text = (params: Readonly<Record<string, string>>, name: string, fallback: string) => (params[name] ?? fallback).replace(/\s+/g, '');

function battery(v: string): SymbolDef {
  const s = upright('p', 'n', 2.5 * M, 3.5 * M, { w: 7 * M });
  s.line(M, 2.5 * M, 3 * M, 2.5 * M, { width: 1 });
  s.line(1.5 * M, 3.5 * M, 2.5 * M, 3.5 * M, { width: 2 });
  s.text(3 * M + 1, 2 * M, '+', TEXT, { align: 'left' });
  s.text(3 * M + 1, 3 * M, v, TEXT, { align: 'left' });
  return s.done();
}

function circleSource(kind: 'voltage' | 'current', label: string): SymbolDef {
  const s = upright('p', 'n', 1.5 * M, 4.5 * M, { w: 7 * M });
  s.circle(2 * M, 3 * M, 1.5 * M);
  if (kind === 'voltage') {
    s.line(2 * M, 1.5 * M, 2 * M, 4.5 * M);
    s.text(3.6 * M, 1.6 * M, '+', TEXT, { align: 'left' });
  } else s.line(2 * M, 4 * M, 2 * M, 2 * M, { end: 'arrow' });
  s.text(3.8 * M, 3 * M, label, TEXT, { align: 'left' });
  return s.done();
}

/** Um período de senoide centrado em (cx, cy), de largura w e pico a. */
function sine(s: Sym, cx: number, cy: number, w: number, a: number, style: Style = {}): void {
  const points: number[] = [];
  for (let i = 0; i <= 24; i++) points.push(cx - w / 2 + (w * i) / 24, cy - a * Math.sin((Math.PI * i) / 12));
  s.path(points, style);
}

/** Fonte de tensão alternada (IEC 60617): círculo com a senoide; seta da tensão e polaridade opcionais. */
function acSource(arrow: boolean, polarity: boolean): SymbolDef {
  const s = upright('p', 'n', 1.5 * M, 4.5 * M, { w: 5 * M });
  s.circle(2 * M, 3 * M, 1.5 * M);
  sine(s, 2 * M, 3 * M, 1.6 * M, 0.4 * M);
  if (polarity) s.text(2 * M + 3, 1.2 * M, '+', 4, { align: 'left' });
  if (arrow) s.line(4 * M, 1.8 * M, 4 * M, 4.2 * M, { end: 'arrow' });
  return s.done();
}

/** Osciloscópio: instrumento (círculo) com a tela, um eixo e um período de senoide. */
function oscilloscope(): SymbolDef {
  const s = upright('p', 'n', 1.5 * M, 4.5 * M, { w: 5 * M });
  s.circle(2 * M, 3 * M, 1.5 * M);
  s.rect(M, 2.4 * M, 2 * M, 1.2 * M, { width: 0.5 });
  s.line(M, 3 * M, 3 * M, 3 * M, { width: 0.3 });
  sine(s, 2 * M, 3 * M, 1.8 * M, 0.45 * M);
  s.text(2 * M + 3, 1.2 * M, '+', 4, { align: 'left' });
  return s.done();
}

/** Potencial com o valor escrito; o conector fica do lado do circuito. */
function potential(label: string, side: 'n' | 's' | 'e' | 'w'): SymbolDef {
  const s = new Sym(4 * M, 4 * M);
  const c = 2 * M;
  const ends = { n: [c, 0], s: [c, 4 * M], e: [4 * M, c], w: [0, c] } as const;
  const [x, y] = ends[side];
  s.circle(c, c, 2.5);
  s.line(c + (x - c) * (2.5 / (2 * M)), c + (y - c) * (2.5 / (2 * M)), x, y);
  s.pin('A', 'electric', x, y, side);
  const tx = side === 'e' ? c - 4 : side === 'w' ? c + 4 : c + 4;
  const ty = side === 'n' ? c + 5 : side === 's' ? c - 5 : c - 5;
  s.text(tx, ty, label, TEXT, { align: side === 'e' ? 'right' : 'left' });
  return s.done();
}

function ground(): SymbolDef {
  const s = new Sym(4 * M, 4 * M);
  s.pin('p', 'electric', 2 * M, 0, 'n');
  s.line(2 * M, 0, 2 * M, 2 * M);
  s.line(M - 2, 2 * M, 3 * M + 2, 2 * M, { width: 1.2 });
  s.line(M + 1.5, 2 * M + 3, 3 * M - 1.5, 2 * M + 3, { width: 1.2 });
  s.line(M + 4.5, 2 * M + 6, 3 * M - 4.5, 2 * M + 6, { width: 1.2 });
  return s.done();
}

function resistor(variable: boolean): SymbolDef {
  const s = upright('p', 'n', 1.5 * M, 4.5 * M);
  s.rect(2 * M - 4, 1.5 * M, 8, 3 * M);
  if (variable) s.line(M - 2, 4.5 * M, 3 * M + 2, 1.5 * M, { end: 'arrow' });
  s.display({ v: 'i', x: 2 * M + 6, y: 3 * M, size: 3.5, scale: 1000, decimals: 1, suffix: ' mA', align: 'left' });
  return s.done();
}

function potentiometer(): SymbolDef {
  const s = upright('p', 'n', 1.5 * M, 4.5 * M, { w: 5 * M });
  s.rect(2 * M - 4, 1.5 * M, 8, 3 * M);
  s.pin('d', 'electric', 5 * M, 3 * M, 'e');
  // Trilho fixo ligado ao conector; a seta do cursor desliza sobre ele.
  s.line(5 * M, 3 * M, 4 * M, 3 * M).line(4 * M, 1.5 * M + 2, 4 * M, 4.5 * M - 2);
  s.layer('Wiper', { move: { y: { v: 'PIC_x', k: -3 * M + 4, base: 0.5 } } });
  s.restValue('PIC_x', 0.5);
  s.line(4 * M, 3 * M, 2 * M + 4, 3 * M, { end: 'arrow' });
  return s.done();
}

function capacitor(polarized: boolean): SymbolDef {
  const s = upright('p', 'n', 2.6 * M, 3.4 * M);
  s.line(M, 2.6 * M, 3 * M, 2.6 * M, { width: 1.3 });
  if (polarized) {
    s.rect(M, 3.4 * M, 2 * M, 1.5, { fill: 'stroke' });
    s.text(3 * M + 1, 2 * M, '+', TEXT, { align: 'left' });
  } else s.line(M, 3.4 * M, 3 * M, 3.4 * M, { width: 1.3 });
  return s.done();
}

function inductor(): SymbolDef {
  const s = upright('p', 'n', 1.5 * M, 4.5 * M);
  for (let i = 0; i < 4; i++) s.arc(2 * M, 1.5 * M + 4.5 + i * 9, 4.5, -90, 90);
  return s.done();
}

function semiconductorDiode(led?: string): SymbolDef {
  const s = upright('p', 'n', 2 * M, 4 * M, { w: 5 * M });
  if (led) {
    s.when('Lit', above('brightness', 0.02), { glow: { v: 'brightness', color: led } });
    s.circle(2 * M, 3 * M, 1.6 * M, { width: 0.1, color: led });
    s.on('StaticLayer');
  }
  s.line(2 * M, 2 * M, 2 * M, 4 * M);
  diode(s, 2 * M, 3 * M, 9);
  if (led) {
    s.line(3 * M, 2.6 * M, 4.2 * M, 1.8 * M, { end: 'arrow', width: 0.7 });
    s.line(3 * M, 3.3 * M, 4.2 * M, 2.5 * M, { end: 'arrow', width: 0.7 });
  }
  return s.done();
}

function transistor(pnp: boolean): SymbolDef {
  const s = new Sym(6 * M, 6 * M);
  const bx = 2.5 * M;
  s.circle(3 * M, 3 * M, 2 * M);
  s.line(bx, 2 * M, bx, 4 * M, { width: 1.5 });
  s.line(0, 3 * M, bx, 3 * M).pin('B', 'electric', 0, 3 * M, 'w', 'B');
  s.line(bx, 2.6 * M, 4 * M, 1.6 * M).line(4 * M, 1.6 * M, 4 * M, 0).pin('C', 'electric', 4 * M, 0, 'n', 'C');
  if (pnp) s.line(4 * M, 4.4 * M, bx, 3.4 * M, { end: 'arrow' });
  else s.line(bx, 3.4 * M, 4 * M, 4.4 * M, { end: 'arrow' });
  s.line(4 * M, 4.4 * M, 4 * M, 6 * M).pin('E', 'electric', 4 * M, 6 * M, 's', 'E');
  s.text(4 * M + 2, 0.6 * M, 'C', 4, { align: 'left' }).text(4 * M + 2, 5.4 * M, 'E', 4, { align: 'left' }).text(M, 3 * M - 4, 'B', 4);
  return s.done();
}

export function meter(letter: string, v: string, unit: string): SymbolDef {
  const s = upright('p', 'n', 1.5 * M, 4.5 * M, { w: 7 * M });
  s.circle(2 * M, 3 * M, 1.5 * M);
  s.text(2 * M, 3 * M, letter, 6);
  s.text(2 * M + 3, 1.2 * M, '+', 4, { align: 'left' });
  s.display({ v, x: 4 * M, y: 3 * M, size: 4, decimals: 2, suffix: ` ${unit}`, align: 'left' });
  return s.done();
}

/** Lâmpada ou indicador luminoso: acende pela claridade (0 a 1); AI liga por rótulo. */
function lamp(v: string, nema: boolean): SymbolDef {
  if (nema) {
    const s = lying('p', 'n', 2 * M, 4 * M, { w: 6 * M, h: 5 * M });
    s.when('Lit', above(v, 0.02), { glow: { v, color: '#ffd000' } });
    s.circle(3 * M, 2 * M, M, { width: 0.1, color: '#ffd000' });
    s.on('StaticLayer');
    s.circle(3 * M, 2 * M, M);
    for (const a of [30, 90, 150]) {
      const r = (a * Math.PI) / 180;
      s.line(3 * M + 1.2 * M * Math.cos(r), 2 * M - 1.2 * M * Math.sin(r), 3 * M + 1.7 * M * Math.cos(r), 2 * M - 1.7 * M * Math.sin(r), { width: 0.7 });
    }
    s.label('AI', 'electric-label', 3 * M, 4 * M);
    return s.done();
  }
  const s = upright('p', 'n', 1.5 * M, 4.5 * M, { dA: 'X1', dB: 'X2' });
  s.when('Lit', above(v, 0.02), { glow: { v, color: '#ffd000' } });
  s.circle(2 * M, 3 * M, 1.5 * M, { width: 0.1, color: '#ffd000' });
  s.on('StaticLayer');
  lampX(s, 2 * M, 3 * M, 1.5 * M);
  s.label('AI', 'electric-label', 3.5 * M + 2, 3 * M);
  return s.done();
}

function buzzer(): SymbolDef {
  const s = upright('p', 'n', 2.5 * M, 4 * M);
  s.arc(2 * M, 4 * M, 1.5 * M, 0, 180);
  s.line(0.5 * M, 4 * M, 3.5 * M, 4 * M);
  s.when('On', above('mode', 0.5));
  s.arc(2 * M, 4 * M, 2.1 * M, 30, 150, { color: ACTIVE, width: 0.7 });
  return s.done();
}

function fuse(): SymbolDef {
  const s = upright('p', 'n', 1.5 * M, 4.5 * M);
  s.rect(2 * M - 3.5, 1.5 * M, 7, 3 * M);
  s.when('Intact', { v: 'tripped', op: '<', value: 0.5 });
  s.line(2 * M, 1.5 * M, 2 * M, 4.5 * M);
  s.when('Tripped', above('tripped', 0.5));
  s.line(2 * M, 1.5 * M, 2 * M, 2.6 * M, { color: ACTIVE }).line(2 * M, 3.4 * M, 2 * M, 4.5 * M, { color: ACTIVE });
  return s.done();
}

function dcMotor(): SymbolDef {
  const s = upright('p', 'n', M, 5 * M, { w: 8 * M });
  s.circle(2 * M, 3 * M, 2 * M);
  s.text(2 * M, 2.6 * M, 'M', 7);
  s.line(1.4 * M, 3.6 * M, 2.6 * M, 3.6 * M).line(1.4 * M, 3.8 * M, 1.7 * M, 3.8 * M).line(1.9 * M, 3.8 * M, 2.2 * M, 3.8 * M).line(2.4 * M, 3.8 * M, 2.6 * M, 3.8 * M);
  rotation(s, 2 * M, 3 * M, 2.6 * M, 20, 70);
  s.display({ v: 'rpm', x: 4.8 * M, y: 3 * M, size: 4, decimals: 0, scale: 30 / Math.PI, suffix: ' 1/min', align: 'left' });
  return s.done();
}

export function registerElectricComponents(r: SymbolRegistry): void {
  r.register('ET.Source.ConstantVoltage', (c) => battery(text(c.params, 'v', '12V')));
  r.register('ET.Source.IndependentVoltageSource', (c) => circleSource('voltage', text(c.params, 'v', '12V')));
  r.register('ET.Source.IndependentCurrentSource', (c) => circleSource('current', text(c.params, 'i', '1A')));
  r.register('ET.Source.AC_PowerSource', (c) => acSource(c.params.showArrow?.toLowerCase() !== 'false', c.params.showPolarity?.toLowerCase() === 'true'));
  r.register('ET.Source.Ground', () => ground());
  r.register('ET.Source.Pot', (c) => potential(text(c.params, 'pot', '5V'), 's'));
  r.register('ET.Source.LineOrPotential', (c) => potential(text(c.params, 'pot', '12V'), 's'));
  r.register('ET.Source.Pot24V', () => potential('+24V', 's'));
  r.register('ET.Source.Pot0V', () => potential('0V', 'n'));
  r.register('ET.Source.Pot24V_ladder', () => potential('+24V', 'e'));
  r.register('ET.Source.Pot0V_ladder', () => potential('0V', 'w'));
  r.register('ET.Basic.Resistor', (c) => resistor(c.params.showArrow === 'true'));
  r.register('ET.Basic.Potentiometer', () => potentiometer());
  r.register('ET.Basic.Capacitor', () => capacitor(false));
  r.register('ET.Basic.CapacitorPol', () => capacitor(true));
  r.register('ET.Basic.Inductor', () => inductor());
  r.register(['ET.Semiconductor.Diode', 'ET.Semiconductor.Diode_1N4007'], () => semiconductorDiode());
  r.register('ET.Semiconductor.LED_red', () => semiconductorDiode('#ff2020'));
  r.register('ET.Semiconductor.LED_green', () => semiconductorDiode('#20d020'));
  r.register('ET.Semiconductor.LED_blue', () => semiconductorDiode('#2060ff'));
  r.register(['ET.Semiconductor.NPN', 'ET.Semiconductor.NPN_BC140', 'ET.Semiconductor.NPN_BC547'], () => transistor(false));
  r.register(['ET.Semiconductor.PNP', 'ET.Semiconductor.PNP_BC160'], () => transistor(true));
  r.register('ET.Sensor.AmpereMeter', () => meter('A', 'i', 'A'));
  r.register('ET.Sensor.Voltmeter', () => meter('V', 'v', 'V'));
  r.register('ET.Sensor.IndicatorLight', () => lamp('brightness', false));
  r.register('ET.Sensor.IndicatorLight_NEMA', () => lamp('brightness', true));
  r.register(['ET.Sensor.UniversalLamp', 'ET.Sensor.UniversalLamp2'], () => lamp('brightness', false));
  r.register('ET.Sensor.UniversalLamp_NEMA', () => lamp('brightness', true));
  r.register('ET.Sensor.IndicatorBuzzer', () => buzzer());
  r.register('ET.Sensor.Oscilloscope', () => oscilloscope());
  r.register('ET.Protection.Fuse', () => fuse());
  r.register('ET.Actuator.DCMotorSimple', () => dcMotor());
}
