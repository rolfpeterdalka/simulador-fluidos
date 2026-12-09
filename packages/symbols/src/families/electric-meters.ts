/**
 * Instrumentos fora do núcleo mínimo (IEC 60617-08): ohmímetro, wattímetros
 * de dois, três e quatro condutores, medidor de fator de potência, medidor de
 * energia trifásico, cronômetro, sensor de batida e pressostato automotivo.
 */
import { above, Sym } from '../draw.ts';
import type { SymbolRegistry } from '../registry.ts';
import { M, type SymbolDef } from '../types.ts';
import { meter } from './electric-components.ts';
import { TEXT, upright } from './electric-kit.ts';
import { contact } from './electric-switches.ts';

/** Wattímetro de dois condutores: corrente I1→I2 na horizontal, tensão U1–U2 na vertical. */
function wattmeter(letter: string, v: string, unit: string, decimals: number): SymbolDef {
  const s = new Sym(8 * M, 8 * M);
  const c = 4 * M;
  const r = 1.5 * M;
  s.circle(c, c, r);
  s.text(c, c, letter, letter.length > 1 ? 4.5 : 6);
  s.line(0, c, c - r, c).pin('I1', 'electric', 0, c, 'w', 'I1').line(c + r, c, 8 * M, c).pin('I2', 'electric', 8 * M, c, 'e', 'I2');
  s.line(c, 0, c, c - r).pin('U1', 'electric', c, 0, 'n', 'U1').line(c, c + r, c, 8 * M).pin('U2', 'electric', c, 8 * M, 's', 'U2');
  s.line(c - r, c, c + r, c, { width: 1.4 });
  s.text(3, c - 3.5, 'I1', 4, { align: 'left' }).text(8 * M - 3, c - 3.5, 'I2', 4, { align: 'right' });
  s.text(c + 2, 3, 'U1', 4, { align: 'left' }).text(c + 2, 8 * M - 3, 'U2', 4, { align: 'left' });
  s.display({ v, x: 5 * M + 4, y: 6 * M, size: 4, decimals, suffix: unit ? ` ${unit}` : '', align: 'left' });
  return s.done();
}

/** Medidor trifásico: entradas Lkp em cima, saídas Lkn embaixo; neutro passante ou só de tensão à direita. */
function threePhase(letter: string, v: string, unit: string, neutral: 'none' | 'voltage' | 'through'): SymbolDef {
  const w = neutral === 'through' ? 10 * M : 8 * M;
  const s = new Sym(w, 8 * M);
  s.rect(M, 2 * M, w - 2 * M, 4 * M);
  for (const [k, x] of [2, 4, 6].map((x, k) => [k + 1, x * M] as const)) {
    s.line(x, 0, x, 2 * M).pin(`L${k}p`, 'electric', x, 0, 'n', `L${k}`);
    s.line(x, 6 * M, x, 8 * M).pin(`L${k}n`, 'electric', x, 8 * M, 's', `L${k}'`);
    s.text(x + 1.5, 3, `L${k}`, 4, { align: 'left' }).text(x + 1.5, 8 * M - 3, `L${k}'`, 4, { align: 'left' });
  }
  if (neutral === 'voltage') {
    s.line(7 * M, 4 * M, 8 * M, 4 * M).pin('N', 'electric', 8 * M, 4 * M, 'e', 'N');
    s.text(8 * M - 2, 4 * M - 4, 'N', 4, { align: 'right' });
  } else if (neutral === 'through') {
    s.line(8 * M, 0, 8 * M, 2 * M).pin('Np', 'electric', 8 * M, 0, 'n', 'N');
    s.line(8 * M, 6 * M, 8 * M, 8 * M).pin('Nn', 'electric', 8 * M, 8 * M, 's', "N'");
    s.text(8 * M + 1.5, 3, 'N', 4, { align: 'left' }).text(8 * M + 1.5, 8 * M - 3, "N'", 4, { align: 'left' });
  }
  s.text(w / 2, 3.3 * M, letter, 6);
  s.display({ v, x: w / 2, y: 4.8 * M, size: 4, decimals: unit === 'Wh' ? 3 : 1, suffix: ` ${unit}` });
  return s.done();
}

/** Cronômetro: alimentação A–B, entradas S1, S2 e R à esquerda; botões de iniciar e de zerar. */
function stopwatch(): SymbolDef {
  const s = new Sym(8 * M, 8 * M);
  s.rect(M, M, 6 * M, 6 * M);
  s.line(4 * M, 0, 4 * M, M).pin('A', 'electric', 4 * M, 0, 'n', '+');
  s.line(4 * M, 7 * M, 4 * M, 8 * M).pin('B', 'electric', 4 * M, 8 * M, 's', '−');
  s.text(4 * M + 1.5, 3, '+', TEXT, { align: 'left' }).text(4 * M + 1.5, 8 * M - 3, '−', TEXT, { align: 'left' });
  for (const [n, y] of [
    ['S1', 2],
    ['S2', 4],
    ['R', 6],
  ] as const) {
    s.line(0, y * M, M, y * M).pin(n, 'electric', 0, y * M, 'w', n);
    s.text(M + 2, y * M, n, 4, { align: 'left' });
  }
  const cx = 4.5 * M;
  const cy = 3.4 * M;
  s.circle(cx, cy, 1.3 * M);
  s.line(cx, cy, cx, cy - 1.1 * M).line(cx, cy, cx + 0.6 * M, cy + 0.3 * M);
  s.rect(cx - 2, cy - 1.3 * M - 3, 4, 3, { fill: 'stroke' });
  s.when('Running', above('initP', 0.5)).circle(cx, cy, 1.3 * M, { fill: 'rgba(0,160,0,0.25)', color: 'transparent' });
  s.on('StaticLayer');
  s.rect(1.6 * M, 1.2 * M, 1.4 * M, 0.7 * M).text(2.3 * M, 1.55 * M, '▶', 3);
  s.rect(5.6 * M, 1.2 * M, 1.2 * M, 0.7 * M).text(6.2 * M, 1.55 * M, 'R', 3);
  s.display({ v: 'runtime', x: cx, y: 5.8 * M, size: 4, decimals: 2, suffix: ' s' });
  return s.done();
}

/** Sensor de batida: cristal piezoelétrico entre duas placas; ondas enquanto vibra. */
function knockSensor(): SymbolDef {
  const s = upright('p', 'n', 2 * M + 2, 4 * M - 2, { w: 6 * M, dA: '1', dB: '2' });
  const cx = 2 * M;
  s.line(cx - M, 2 * M + 2, cx + M, 2 * M + 2, { width: 1.2 }).line(cx - M, 4 * M - 2, cx + M, 4 * M - 2, { width: 1.2 });
  s.rect(cx - 0.7 * M, 2 * M + 4, 1.4 * M, 2 * M - 8);
  s.line(5.5 * M, 3 * M, cx + M + 2, 3 * M, { end: 'arrow', width: 0.8 });
  s.when('Waves', above('soundWavesLayer', 0.5));
  for (const r of [4, 7]) s.arc(cx + M + 2, 3 * M, r, 300, 420, { width: 0.7, color: '#d00000' });
  s.on('StaticLayer');
  s.display({ v: 'v', x: 4 * M, y: 5 * M, size: 3.5, decimals: 2, suffix: ' V', align: 'left' });
  return s.done();
}

export function registerElectricMeters(r: SymbolRegistry): void {
  const sn = (name: string) => `ET.Sensor.${name}`;
  r.register(sn('OhmMeter'), () => meter('Ω', 'R', 'Ω'));
  r.register(sn('WattMeter'), () => wattmeter('W', 'P', 'W', 1));
  r.register(sn('PowerFactorMeter'), () => wattmeter('cos φ', 'cos_phi', '', 3));
  r.register([sn('WattMeter3Lines'), sn('WattMeter3LinesB')], () => threePhase('W', 'P', 'W', 'none'));
  r.register(sn('WattMeter4Lines'), () => threePhase('W', 'P', 'W', 'voltage'));
  r.register(sn('ThreePhaseEnergyMeter'), () => threePhase('Wh', 'E', 'Wh', 'through'));
  r.register(sn('Stopwatch'), stopwatch);
  r.register(sn('KnockSensor'), knockSensor);
  r.register(sn('PseudoPressureSwitch'), () => contact('make', 'mode', 'pressure', null));
}
