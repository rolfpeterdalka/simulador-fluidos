/** Rede e geradores (IEC 60617): condutores L1, L2, L3, N, PE e PEN, tomada, alternador, fontes reguladas, gerador de funções, PWM, placa de valores de ajuste e terminação. */
import { Sym } from '../draw.ts';
import type { SymbolRegistry } from '../registry.ts';
import { M, type SymbolDef } from '../types.ts';
import { TEXT, upright } from './electric-kit.ts';

/** Condutor da rede: barra curta com o nome; o conector fica embaixo. */
function conductor(name: string, pin: string, earth: boolean): SymbolDef {
  const s = new Sym(4 * M, 4 * M);
  s.line(2 * M, 4 * M, 2 * M, 2 * M);
  s.line(M, 2 * M, 3 * M, 2 * M, { width: 1.5 });
  if (earth) {
    // Terra de proteção: três traços decrescentes num círculo (IEC 60617-02-15-03).
    s.circle(2 * M, 2 * M - 4, 5);
    s.line(2 * M - 3.5, 2 * M - 5.5, 2 * M + 3.5, 2 * M - 5.5).line(2 * M - 2, 2 * M - 3.5, 2 * M + 2, 2 * M - 3.5).line(2 * M - 0.8, 2 * M - 1.5, 2 * M + 0.8, 2 * M - 1.5);
  } else s.text(2 * M, M, name, TEXT);
  s.pin(pin, 'electric', 2 * M, 4 * M, 's');
  return s.done();
}

/** Tomada com contato de terra: meia-lua com os contatos L e N e o terra no meio. */
function socket(): SymbolDef {
  const s = new Sym(6 * M, 6 * M);
  s.arc(3 * M, 3 * M, 2.2 * M, 180, 360);
  s.line(0.8 * M, 3 * M, 5.2 * M, 3 * M);
  for (const [x, name] of [[M, 'L'], [3 * M, 'PE'], [5 * M, 'N']] as const) {
    s.line(x, 3 * M, x, 6 * M);
    s.pin(name, 'electric', x, 6 * M, 's');
    s.text(x + 2, 5 * M, name, 4, { align: 'left' });
  }
  s.line(3 * M, 0.8 * M, 3 * M, 3 * M, { width: 0.7 });
  return s.done();
}

/** Um período de senoide de largura w e pico a, centrado em (cx, cy). */
function sine(s: Sym, cx: number, cy: number, w: number, a: number): void {
  const pts: number[] = [];
  for (let i = 0; i <= 24; i++) pts.push(cx - w / 2 + (w * i) / 24, cy - a * Math.sin((Math.PI * i) / 12));
  s.path(pts);
}

/** Pulso retangular de largura w e altura a, centrado em (cx, cy). */
function pulses(s: Sym, cx: number, cy: number, w: number, a: number): void {
  const x0 = cx - w / 2;
  const q = w / 4;
  s.path([x0, cy + a / 2, x0, cy - a / 2, x0 + q, cy - a / 2, x0 + q, cy + a / 2, x0 + 2 * q, cy + a / 2, x0 + 2 * q, cy - a / 2, x0 + 3 * q, cy - a / 2, x0 + 3 * q, cy + a / 2, x0 + w, cy + a / 2]);
}

/** Alternador trifásico: círculo com G e 3~, fases e neutro à direita. */
function alternator(): SymbolDef {
  const s = new Sym(8 * M, 8 * M);
  s.circle(3 * M, 4 * M, 2.5 * M);
  s.text(3 * M, 3.4 * M, 'G', 7);
  s.text(3 * M, 4.9 * M, '3~', 5);
  for (const [k, name] of ['L1', 'L2', 'L3', 'N'].entries()) {
    const y = (1 + 2 * k) * M;
    const x0 = 3 * M + Math.sqrt(Math.max(0, (2.5 * M) ** 2 - (y - 4 * M) ** 2));
    s.line(x0, y, 8 * M, y);
    s.pin(name, 'electric', 8 * M, y, 'e');
    s.text(7.5 * M, y - 3, name, 4, { align: 'right' });
  }
  return s.done();
}

/** Conversor (fonte DC a partir de AC, DC/DC): retângulo com diagonal e os símbolos de entrada e saída. */
function converter(inputs: string[], outputs: string[], left: string, right: string): SymbolDef {
  const h = Math.max(inputs.length, outputs.length) * 2 * M + 2 * M;
  const s = new Sym(8 * M, h);
  s.rect(M, M, 6 * M, h - 2 * M);
  s.line(M, h - M, 7 * M, M, { width: 0.7 });
  s.text(2.4 * M, 2 * M, left, 6);
  s.text(5.6 * M, h - 2 * M, right, 6);
  inputs.forEach((name, k) => s.line(0, (2 + 2 * k) * M, M, (2 + 2 * k) * M).pin(name, 'electric', 0, (2 + 2 * k) * M, 'w'));
  outputs.forEach((name, k) => s.line(7 * M, (2 + 2 * k) * M, 8 * M, (2 + 2 * k) * M).pin(name, 'electric', 8 * M, (2 + 2 * k) * M, 'e'));
  return s.done();
}

/** Gerador de funções: círculo com senoide e pulso; dois polos em pé ou um polo embaixo. */
function functionGenerator(twoPins: boolean, arrow: boolean, polarity: boolean): SymbolDef {
  if (!twoPins) {
    const s = new Sym(4 * M, 6 * M);
    s.circle(2 * M, 2.5 * M, 1.5 * M);
    sine(s, 2 * M, 2.1 * M, 1.6 * M, 0.35 * M);
    pulses(s, 2 * M, 3 * M, 1.6 * M, 0.5 * M);
    s.line(2 * M, 4 * M, 2 * M, 6 * M).pin('S', 'electric', 2 * M, 6 * M, 's');
    s.display({ v: 'v', x: 3.7 * M, y: 1 * M, size: 4, decimals: 2, suffix: ' V', align: 'left' });
    return s.done();
  }
  const s = upright('p', 'n', 1.5 * M, 4.5 * M, { w: 6 * M });
  s.circle(2 * M, 3 * M, 1.5 * M);
  sine(s, 2 * M, 2.6 * M, 1.6 * M, 0.35 * M);
  pulses(s, 2 * M, 3.5 * M, 1.6 * M, 0.5 * M);
  if (polarity) s.text(2 * M + 3, 1.2 * M, '+', 4, { align: 'left' });
  if (arrow) s.line(4 * M, 1.8 * M, 4 * M, 4.2 * M, { end: 'arrow' });
  s.display({ v: 'v', x: 4.4 * M, y: 3 * M, size: 4, decimals: 2, suffix: ' V', align: 'left' });
  return s.done();
}

/** Gerador PWM: retângulo com o trem de pulsos; alimentação à esquerda e saída à direita. */
function pwm(arrow: boolean): SymbolDef {
  const s = new Sym(8 * M, 4 * M);
  s.rect(M, 0.5 * M, 6 * M, 3 * M);
  pulses(s, 4 * M, 2 * M, 3.6 * M, 1.4 * M);
  s.line(0, 2 * M, M, 2 * M).pin('IN', 'electric', 0, 2 * M, 'w');
  s.line(7 * M, 2 * M, 8 * M, 2 * M).pin('OUT', 'electric', 8 * M, 2 * M, 'e');
  if (arrow) s.line(5.5 * M, 3.3 * M, 6.6 * M, 0.7 * M, { end: 'arrow', width: 0.6 });
  return s.done();
}

/** Placa de valores de ajuste: entradas à esquerda, saída à direita, alimentação em cima e embaixo. */
function setPointCard(): SymbolDef {
  const s = new Sym(10 * M, 8 * M);
  s.rect(M, M, 8 * M, 6 * M);
  s.text(5 * M, 3 * M, 'W', 7);
  s.path([3 * M, 5.5 * M, 4 * M, 4.5 * M, 6 * M, 4.5 * M, 7 * M, 5.5 * M], { width: 0.7 });
  for (const [k, name] of ['I1', 'I2', 'I3'].entries()) {
    const y = (2 + 2 * k) * M;
    s.line(0, y, M, y).pin(name, 'electric', 0, y, 'w');
    s.text(M + 2, y, name, 4, { align: 'left' });
  }
  s.line(9 * M, 4 * M, 10 * M, 4 * M).pin('Q', 'electric', 10 * M, 4 * M, 'e');
  s.line(5 * M, 0, 5 * M, M).pin('SP', 'electric', 5 * M, 0, 'n');
  s.line(5 * M, 7 * M, 5 * M, 8 * M).pin('SN', 'electric', 5 * M, 8 * M, 's');
  s.text(5 * M + 2, M + 3, '+', 4, { align: 'left' }).text(5 * M + 2, 7 * M - 3, '−', 4, { align: 'left' });
  s.display({ v: 'w', x: 9 * M - 2, y: 2 * M, size: 4, decimals: 2, suffix: ' V', align: 'right' });
  return s.done();
}

/** Terminação: traço que termina numa barra. */
function terminator(): SymbolDef {
  const s = new Sym(4 * M, 4 * M);
  s.line(2 * M, 0, 2 * M, 2 * M).line(M, 2 * M, 3 * M, 2 * M, { width: 2 });
  s.pin('A', 'electric', 2 * M, 0, 'n');
  return s.done();
}

export function registerElectricSupply(r: SymbolRegistry): void {
  r.register('ET.Source.L1', () => conductor('L1', 'L', false));
  r.register('ET.Source.L2', () => conductor('L2', 'L', false));
  r.register('ET.Source.L3', () => conductor('L3', 'L', false));
  r.register('ET.Source.N', () => conductor('N', 'N', false));
  r.register('ET.Source.PE', () => conductor('PE', 'PE', true));
  r.register('ET.Source.PEN', () => conductor('PEN', 'PEN', false));
  r.register('ET.Source.ProtectiveContactSocket', () => socket());
  r.register('ET.Source.ThreePhaseAlternator', () => alternator());
  r.register('ET.Source.AC_DC_Transformer', () => converter(['L1', 'L2'], ['LP', 'LM'], '~', '='));
  r.register('ET.Source.DC_DC_Transformer1I1O', () => converter(['IN'], ['OUT'], '=', '='));
  r.register('ET.Source.WaveformGenerator', () => functionGenerator(true, false, false));
  r.register('ET.Source.WaveformGenerator02', () => functionGenerator(false, false, false));
  r.register('ET.Source.WaveformGenerator03', (c) => functionGenerator(true, c.params.showArrow?.toLowerCase() !== 'false', c.params.showPolarity?.toLowerCase() === 'true'));
  r.register('ET.Source.PulseWidthGenerator1I1O', (c) => pwm(c.params.showArrow?.toLowerCase() === 'true'));
  r.register('ET.Source.SetPointGenerator', () => setPointCard());
  r.register('ET.Source.Terminator', () => terminator());
}
