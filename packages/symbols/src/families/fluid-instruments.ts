/** Instrumentos e sensores fluídicos: manômetros, medidores de vazão, indicadores, pressostatos e sensores analógicos e com display. */
import { above, is, Sym } from '../draw.ts';
import { pilotLine, triangle } from '../iso1219.ts';
import type { SymbolRegistry } from '../registry.ts';
import { M, type SymbolDef } from '../types.ts';
import { domainOf, port, solid, TEXT, type FluidDomain } from './fluid-kit.ts';

/** Fundo de escala do ponteiro: 10 bar na pneumática, 100 bar na hidráulica, em 270°. */
const fullScale = (d: FluidDomain) => (d === 'pneumatic' ? 10e5 : 100e5);

function needle(s: Sym, d: FluidDomain, v: string, cx: number, cy: number, r: number): void {
  s.layer('Needle', { ref: { x: cx, y: cy }, rotate: { v, k: 270 / fullScale(d) } });
  const a = (225 * Math.PI) / 180;
  s.line(cx, cy, cx + r * 0.75 * Math.cos(a), cy - r * 0.75 * Math.sin(a), { end: 'arrow' });
  s.circle(cx, cy, 1, { fill: 'stroke' });
}

function manometer(d: FluidDomain): SymbolDef {
  const s = new Sym(4 * M, 5 * M);
  const r = 1.5 * M;
  s.circle(2 * M, 2 * M, r);
  port(s, d, 'A', 2 * M, 2 * M + r, 's', undefined, 1.5 * M);
  s.display({ v: 'p', x: 2 * M, y: -3, size: 4, scale: 1e-5, decimals: 2, suffix: ' bar' });
  needle(s, d, 'p', 2 * M, 2 * M, r);
  return s.done();
}

function diffManometer(d: FluidDomain): SymbolDef {
  const s = new Sym(6 * M, 5 * M);
  const r = 1.5 * M;
  s.circle(3 * M, 2 * M, r);
  s.path([2 * M, 4 * M, 2 * M, 3 * M, 3 * M - 6, 2.5 * M]);
  s.path([4 * M, 4 * M, 4 * M, 3 * M, 3 * M + 6, 2.5 * M]);
  s.pin('A', d, 2 * M, 4 * M, 's', 'A');
  s.pin('B', d, 4 * M, 4 * M, 's', 'B');
  s.text(2 * M - 1.5, 3.5 * M, '+', 5, { align: 'right' });
  s.text(4 * M + 1.5, 3.5 * M, '−', 5, { align: 'left' });
  s.display({ v: 'dp', x: 3 * M, y: -3, size: 4, scale: 1e-5, decimals: 2, suffix: ' bar' });
  needle(s, d, 'dp', 3 * M, 2 * M, r);
  return s.done();
}

function flowmeter(d: FluidDomain, flow: string, labels = false): SymbolDef {
  const s = new Sym(5 * M, 6 * M);
  // Medidor de engrenagens: tensão no rótulo X e pulsos no rótulo S (D133).
  if (labels) {
    s.label('X', 'electric-label', 4 * M, 4 * M, 'e');
    s.label('S', 'mechanical-label', 4 * M, M, 'e');
  }
  const cx = 2 * M;
  const r = 1.5 * M;
  s.circle(cx, 3 * M, r);
  port(s, d, 'A', cx, 3 * M + r, 's', undefined, 1.5 * M);
  port(s, d, 'B', cx, 3 * M - r, 'n', undefined, 1.5 * M);
  s.line(cx, 3 * M + r, cx, 3 * M - r);
  s.line(cx - r * 0.7, 3 * M + r * 0.7, cx + r * 0.7, 3 * M - r * 0.7, { end: 'arrow' });
  const k = d === 'hydraulic' ? 6e4 : 6e4 / 1.2;
  s.display({ v: flow, x: cx + r + 2, y: 3 * M, size: 4, scale: k, decimals: 1, suffix: ' l/min', align: 'left' });
  return s.done();
}

/** Termômetro: círculo com o bulbo e a haste, conector A embaixo; mostra °C. */
function thermometer(): SymbolDef {
  const s = new Sym(5 * M, 5 * M);
  const [c, r] = [2 * M, 1.5 * M];
  s.circle(c, c, r);
  port(s, 'hydraulic', 'A', c, c + r, 's', undefined, 1.5 * M);
  s.line(c, c - r + 2, c, c + 2, { width: 1.2 });
  s.circle(c, c + 3.5, 1.8, { fill: 'stroke' });
  s.display({ v: 'T', x: c + r + 2, y: c, size: 4, offset: -273.15, decimals: 1, suffix: ' °C', align: 'left' });
  return s.done();
}

function indicator(d: FluidDomain): SymbolDef {
  const s = new Sym(4 * M, 5 * M);
  const r = 1.5 * M;
  const c = 2 * M;
  port(s, d, 'A', c, c + r, 's', undefined, 1.5 * M);
  s.when('On', is('mode', 1));
  s.circle(c, c, r, { fill: d === 'pneumatic' ? '#00a000' : '#d00000' });
  s.on('StaticLayer');
  s.circle(c, c, r);
  const q = r * 0.7;
  s.line(c - q, c - q, c + q, c + q).line(c - q, c + q, c + q, c - q);
  return s.done();
}

/** Pressostato e conversor: pilotagem tracejada, mola regulável e contato; S liga por rótulo aos contatos. */
/** Pressostato; `vacuum`: chave de vácuo (sinal de menos no comparador). */
function pressureSwitch(d: FluidDomain, differential: boolean, vacuum = false): SymbolDef {
  const s = new Sym(8 * M, 6 * M);
  s.rect(2 * M, 2 * M, 3 * M, 3 * M);
  triangle(s, 2 * M + 4, 3.5 * M, 4, 'e', solid(d));
  s.path([5 * M, 3.5 * M, 6 * M - 2, 3.5 * M - 3, 6 * M + 2, 3.5 * M + 3, 6.5 * M, 3.5 * M]);
  s.line(5.8 * M, 2.5 * M, 6.8 * M, 4.5 * M, { end: 'arrow', width: 0.7 });
  // Contato elétrico simbólico sobre a caixa.
  s.line(3 * M, 2 * M, 3 * M, 1.5 * M).line(3 * M, 1.5 * M, 4.5 * M, 0.8 * M).line(4.5 * M, 1.5 * M, 4.5 * M, 2 * M);
  s.label('S', 'electric-label', 3.5 * M, 0.5 * M);
  const inlet = differential ? 'C1' : 'A';
  pilotLine(s, [M, 3.5 * M, 2 * M, 3.5 * M]);
  pilotLine(s, [M, 3.5 * M, M, 5 * M]);
  port(s, d, inlet, M, 5 * M, 's', differential ? '1' : undefined);
  if (differential) {
    port(s, d, 'C2', 4 * M, 5 * M, 's', '2');
  }
  if (vacuum) s.text(4 * M, 3.5 * M, '−', 6, { bold: true });
  s.when('On', is('mode', 1));
  s.rect(2 * M + 1, 2 * M + 1, 3 * M - 2, 3 * M - 2, { fill: '#ffd000', color: 'transparent' });
  return s.done();
}

/** Fator e unidade da leitura de pressão (bar) ou de vazão (l/min) nos displays. */
const PRESSURE = { scale: 1e-5, suffix: ' bar' };
const flowUnit = (d: FluidDomain) => ({ scale: d === 'pneumatic' ? 46405 : 6e4, suffix: ' l/min' });

/** Marca de saída analógica: rampa dentro da caixa do transdutor. */
function ramp(s: Sym, x: number, y: number, w: number, h: number): void {
  s.path([x, y + h, x + w, y], { width: 0.8 });
  s.line(x, y + h, x + w, y + h, { width: 0.5 });
}

/**
 * Sensor analógico de pressão (14.16, D125): transdutor com a entrada fluida embaixo e a tensão
 * pelo rótulo X (metade elétrica).
 */
function analogPressure(d: FluidDomain): SymbolDef {
  const s = new Sym(6 * M, 6 * M);
  s.rect(M, M, 4 * M, 3 * M);
  pilotLine(s, [3 * M, 4 * M, 3 * M, 5 * M]);
  s.pin('P', d, 3 * M, 6 * M, 's');
  s.line(3 * M, 5 * M, 3 * M, 6 * M);
  s.text(2 * M, 2 * M, 'p', TEXT);
  s.text(4 * M, 2 * M, 'U', TEXT);
  ramp(s, 1.6 * M, 2.6 * M, 2.8 * M, M);
  s.label('X', 'electric-label', 5 * M, 2.5 * M, 'e');
  s.display({ v: 'U_out', x: 3 * M, y: -3, size: 4, decimals: 2, suffix: ' V' });
  return s.done();
}

/** Medidor de vazão analógico (14.16, D125): em linha de A para B, tensão pelo rótulo X. */
function analogFlow(d: FluidDomain): SymbolDef {
  const s = new Sym(6 * M, 6 * M);
  s.rect(M, M, 4 * M, 3 * M);
  s.line(0, 5 * M, 6 * M, 5 * M);
  s.line(2 * M, 5 * M, 4 * M, 5 * M, { end: 'arrow' });
  pilotLine(s, [3 * M, 4 * M, 3 * M, 5 * M]);
  s.pin('A', d, 0, 5 * M, 'w', '1');
  s.pin('B', d, 6 * M, 5 * M, 'e', '2');
  s.text(2 * M, 2 * M, 'q', TEXT);
  s.text(4 * M, 2 * M, 'U', TEXT);
  ramp(s, 1.6 * M, 2.6 * M, 2.8 * M, M);
  s.label('X', 'electric-label', 5 * M, 2.5 * M, 'e');
  s.display({ v: 'U_out', x: 3 * M, y: -3, size: 4, decimals: 2, suffix: ' V' });
  return s.done();
}

type DisplayKind = 'pressure1' | 'pressure2' | 'flow' | 'hydraulic';

/**
 * Sensor com display e saídas comutadas (14.16, D125): caixa com o mostrador e um LED por saída;
 * o rótulo S leva a medida à metade elétrica.
 */
function displaySensor(kind: DisplayKind): SymbolDef {
  const d: FluidDomain = kind === 'hydraulic' ? 'hydraulic' : 'pneumatic';
  const s = new Sym(8 * M, 7 * M);
  s.rect(M, M, 6 * M, 4 * M);
  s.rect(1.6 * M, 1.6 * M, 4.8 * M, 1.6 * M, { width: 0.6 });
  const leds: string[] = kind === 'pressure1' ? ['mode'] : kind === 'pressure2' ? ['mode1', 'mode2'] : ['modeA', 'modeB'];
  leds.forEach((v, i) => {
    const x = (2 + 1.2 * i) * M;
    s.when(`LED${i}`, is(v, 1)).circle(x, 4.2 * M, 2.2, { fill: '#ffd000', color: '#ffd000' });
    s.on('StaticLayer');
    s.circle(x, 4.2 * M, 2.2);
  });
  if (kind === 'flow') {
    s.line(0, 6 * M, 8 * M, 6 * M);
    s.line(3 * M, 6 * M, 5 * M, 6 * M, { end: 'arrow' });
    pilotLine(s, [4 * M, 5 * M, 4 * M, 6 * M]);
    s.pin('A', d, 0, 6 * M, 'w', '1');
    s.pin('B', d, 8 * M, 6 * M, 'e', '2');
    s.display({ v: 'q_in', x: 4 * M, y: 2.4 * M, size: 3.5, decimals: 1, ...flowUnit(d) });
  } else if (kind === 'pressure2') {
    pilotLine(s, [3 * M, 5 * M, 3 * M, 6 * M]);
    pilotLine(s, [5 * M, 5 * M, 5 * M, 6 * M]);
    s.line(3 * M, 6 * M, 3 * M, 7 * M).pin('p1', d, 3 * M, 7 * M, 's', '1');
    s.line(5 * M, 6 * M, 5 * M, 7 * M).pin('p2', d, 5 * M, 7 * M, 's', '2');
    s.display({ v: 'p1Rel', x: 4 * M, y: 2.4 * M, size: 3.5, decimals: 2, ...PRESSURE });
  } else {
    pilotLine(s, [4 * M, 5 * M, 4 * M, 6 * M]);
    s.line(4 * M, 6 * M, 4 * M, 7 * M).pin('P', d, 4 * M, 7 * M, 's');
    s.display({ v: 'pRel', x: 4 * M, y: 2.4 * M, size: 3.5, decimals: kind === 'hydraulic' ? 1 : 2, ...PRESSURE });
  }
  s.label('S', 'electric-label', 7 * M, 3 * M, 'e');
  return s.done();
}

/**
 * Sensor de baixa pressão por jato anelar (D127): corpo com a alimentação
 * A (1) e o sinal B (2) embaixo e o bocal em cima, de onde sai o jato
 * (setas tracejadas); com objeto (saída `object`), a peça aparece sobre o
 * bocal e o jato volta para o sinal.
 */
function ringSensor(): SymbolDef {
  const s = new Sym(6 * M, 7 * M);
  const [top, bottom] = [4 * M, 6 * M];
  s.rect(M, top, 4 * M, bottom - top);
  port(s, 'pneumatic', 'A', 2 * M, bottom, 's', '1');
  port(s, 'pneumatic', 'B', 4 * M, bottom, 's', '2');
  // Bocal anelar: dois canais que saem pela face de cima.
  s.line(2 * M, bottom, 2 * M, top + 3).line(2 * M, top + 3, 2.6 * M, top);
  s.line(4 * M, bottom, 4 * M, top + 3).line(4 * M, top + 3, 3.4 * M, top);
  for (const x of [2.6 * M, 3.4 * M]) s.line(x, top - 1, x + (x < 3 * M ? -3 : 3), top - 2 * M, { end: 'arrow', width: 0.6, dash: 'dash' });
  s.when('Object', above('object', 0.5));
  s.rect(M, M - 2, 4 * M, 4, { fill: '#c0c0c0' });
  s.line(3 * M, M + 3, 3 * M, top - 2, { end: 'arrow', width: 0.6, dash: 'dash' });
  return s.done();
}

export function registerFluidInstruments(r: SymbolRegistry): void {
  r.register(['Pneu.Proportional.PressureSensor', 'Pneu.Proportional.PressureSensor02', 'Hyd.Proportional.PressureSensor', 'Hyd.Proportional.PressureSensor02'], (c) =>
    analogPressure(domainOf(c.classId)),
  );
  r.register(['Pneu.Proportional.FlowSensor', 'Hyd.Proportional.FlowSensor'], (c) => analogFlow(domainOf(c.classId)));
  r.register('Pneu.Sensor.PressureSensor1A1D', () => displaySensor('pressure1'));
  r.register('Pneu.Sensor.RingSensor', () => ringSensor());
  r.register('Pneu.Sensor.PressureSensor2D', () => displaySensor('pressure2'));
  r.register('Pneu.Sensor.FlowSensor1A2D', () => displaySensor('flow'));
  r.register('Hyd.Sensor.PressureSensor1A2D', () => displaySensor('hydraulic'));
  r.register(['Pneu.Sensor.Manometer', 'Hyd.Sensor.Manometer'], (c) => manometer(domainOf(c.classId)));
  r.register(['Pneu.Sensor.DiffManometer', 'Hyd.Sensor.DiffManometer'], (c) => diffManometer(domainOf(c.classId)));
  r.register(['Pneu.Sensor.Flowmeter', 'Pneu.Sensor.Flowmeter03'], () => flowmeter('pneumatic', 'm_dot'));
  r.register(['Hyd.Sensor.Flowmeter', 'Hyd.Sensor.Flowmeter03', 'Hyd.Sensor.FlowmeterFS4'], () => flowmeter('hydraulic', 'q'));
  r.register('Hyd.Sensor.Flowmeter_2', () => flowmeter('hydraulic', 'q_in', true));
  r.register('Hyd.Sensor.Thermometer', thermometer);
  r.register(['Pneu.Sensor.PressureIndicator', 'Hyd.Sensor.PressureIndicator'], (c) => indicator(domainOf(c.classId)));
  r.register(['Pneu.Sensor.PressureSwitch', 'Pneu.Sensor.PressureSwitchFS4', 'Hyd.Sensor.PressureSwitch'], (c) => pressureSwitch(domainOf(c.classId), false));
  r.register(['Pneu.Sensor.DifferentialPressureSwitch', 'Pneu.Sensor.DifferentialPressureSwitchFS4'], () => pressureSwitch('pneumatic', true));
  r.register('Pneu.Vacuum.VacuumSwitch', () => pressureSwitch('pneumatic', false, true));
}
