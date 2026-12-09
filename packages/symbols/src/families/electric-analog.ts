/**
 * Metades elétricas dos sensores fluidos, conversores de sinal, solenoide de válvula proporcional
 * (IEC 60617, D125) e codificadores de deslocamento (D126). O lado elétrico recebe a medida pelo rótulo do sensor fluido.
 */
import { above, Sym } from '../draw.ts';
import type { SymbolRegistry } from '../registry.ts';
import { M, type SymbolDef } from '../types.ts';

const LED_ON = '#00a000';

function led(s: Sym, id: string, v: string, x: number, y: number): void {
  s.when(id, above(v, 0.5)).circle(x, y, 2.2, { fill: LED_ON, color: LED_ON });
  s.on('StaticLayer');
  s.circle(x, y, 2.2);
}

function lead(s: Sym, name: string, x: number, y: number, dir: 'n' | 's' | 'e' | 'w', designation: string): void {
  const [dx, dy] = { n: [0, -M], s: [0, M], e: [M, 0], w: [-M, 0] }[dir];
  s.line(x - dx, y - dy, x, y).pin(name, 'electric', x, y, dir, designation);
}

/** Transdutor: grandeza medida à esquerda, tensão à direita, rampa entre elas. */
function transducer(s: Sym, x: number, y: number, quantity: string): void {
  s.text(x, y, quantity, 5);
  s.line(x + 4, y, x + 2 * M - 4, y, { end: 'arrow', width: 0.6 });
  s.text(x + 2 * M, y, 'U', 5);
}

/** Sensor analógico, parte elétrica: SP e SN de alimentação, saída Y, medida pelo rótulo P. */
function analogHalf(quantity: 'p' | 'q'): SymbolDef {
  const s = new Sym(6 * M, 8 * M);
  s.rect(M, M, 4 * M, 6 * M);
  lead(s, 'SP', 3 * M, 0, 'n', '+');
  lead(s, 'SN', 3 * M, 8 * M, 's', '−');
  lead(s, 'Y', 6 * M, 4 * M, 'e', 'Y');
  s.label('P', 'electric-label', M, 4 * M, 'w');
  transducer(s, 2 * M, 3 * M, quantity);
  s.display({ v: 'U_out', x: 3 * M, y: 5.4 * M, size: 3.5, decimals: 2, suffix: ' V' });
  return s.done();
}

/**
 * Sensor com display, parte elétrica: C1 (+) em cima, C3 (−) embaixo, saídas à direita (C4, C2,
 * C5), medida pelo rótulo S. Pinos com a numeração dos conectores de sensores.
 */
function displayHalf(pins: 4 | 5, leds: string[], analog: boolean): SymbolDef {
  const s = new Sym(6 * M, 9 * M);
  s.rect(M, M, 4 * M, 7 * M);
  lead(s, 'C1', 3 * M, 0, 'n', '1');
  lead(s, 'C3', 3 * M, 9 * M, 's', '3');
  lead(s, 'C4', 6 * M, 3 * M, 'e', '4');
  lead(s, 'C2', 6 * M, 5 * M, 'e', '2');
  if (pins === 5) lead(s, 'C5', 6 * M, 7 * M, 'e', '5');
  s.label('S', 'electric-label', M, 4.5 * M, 'w');
  s.text(2.6 * M, 2.4 * M, 'PNP', 4);
  leds.forEach((v, i) => led(s, `LED${i}`, v, 2 * M, (4 + 1.4 * i) * M));
  if (analog) s.display({ v: 'U_out', x: 3 * M, y: 7.2 * M, size: 3.2, decimals: 2, suffix: ' V' });
  return s.done();
}

/** Conversor de sinal: entrada à esquerda, C1 (+) e C3 (−), saídas C4 e C2 à direita. */
function signalConverter(differential: boolean): SymbolDef {
  const s = new Sym(8 * M, 10 * M);
  s.rect(M, M, 6 * M, 8 * M);
  lead(s, 'C1', 4 * M, 0, 'n', '+');
  lead(s, 'C3', 4 * M, 10 * M, 's', '−');
  lead(s, 'C4', 8 * M, 4 * M, 'e', '4');
  lead(s, 'C2', 8 * M, 6 * M, 'e', '2');
  if (differential) {
    for (const [name, y] of [
      ['P', 3],
      ['NA', 4],
      ['N', 5],
      ['S', 6],
    ] as const) {
      lead(s, name, 0, y * M, 'w', name);
    }
  } else {
    lead(s, 'U_S', 0, 5 * M, 'w', 'U');
  }
  // Característica de dois pontos.
  s.path([2.6 * M, 3.4 * M, 4 * M, 3.4 * M, 4 * M, 2 * M, 5.4 * M, 2 * M], { width: 0.8 });
  s.text(4 * M, 7.6 * M, 'U/S', 4);
  led(s, 'Out4', 'mode_4', 6 * M, 4 * M);
  led(s, 'Out2', 'mode_2', 6 * M, 6 * M);
  return s.done();
}

/** Solenoide proporcional com controle de posição: bobina com seta, A e B, valor de ajuste em C. */
function valveContSolenoid(): SymbolDef {
  const s = new Sym(6 * M, 6 * M);
  s.rect(2 * M, 2 * M, 2 * M, 2 * M);
  s.line(2 * M, 4 * M, 4 * M, 2 * M);
  s.line(2.2 * M, 3.6 * M, 3.8 * M, 2.4 * M, { end: 'arrow', width: 0.7 });
  s.line(3 * M, M, 3 * M, 2 * M);
  lead(s, 'A', 3 * M, 0, 'n', 'A');
  s.line(3 * M, 4 * M, 3 * M, 5 * M);
  lead(s, 'B', 3 * M, 6 * M, 's', 'B');
  s.line(M, 3 * M, 2 * M, 3 * M);
  lead(s, 'C', 0, 3 * M, 'w', 'C');
  s.label('S', 'prop-electric-label', 4 * M, 3 * M, 'e');
  s.display({ v: 'i_out', x: 5 * M, y: 5 * M, size: 3.2, decimals: 0, scale: 1000, suffix: ' mA' });
  return s.done();
}

/**
 * Codificador de deslocamento (D126): régua potenciométrica (A, B, saída S) ou transmissor (C1, C3,
 * saída de tensão C2 e de corrente C4). O rótulo X tem o texto de uma marca da régua do cilindro.
 */
function encoder(transmitter: boolean): SymbolDef {
  const s = new Sym(6 * M, 8 * M);
  s.rect(M, M, 4 * M, 6 * M);
  if (transmitter) {
    lead(s, 'C1', 3 * M, 0, 'n', '1');
    lead(s, 'C3', 3 * M, 8 * M, 's', '3');
    lead(s, 'C2', 6 * M, 3 * M, 'e', '2');
    lead(s, 'C4', 6 * M, 5 * M, 'e', '4');
  } else {
    lead(s, 'A', 3 * M, 0, 'n', '+');
    lead(s, 'B', 3 * M, 8 * M, 's', '−');
    lead(s, 'S', 6 * M, 4 * M, 'e', 'S');
  }
  s.label('X', 'mechanical-label', M, 4 * M, 'w');
  // Régua com cursor sobre o resistor.
  s.rect(1.8 * M, 2 * M, 2.4 * M, 0.8 * M, { width: 0.6 });
  s.line(2.6 * M, 1.4 * M, 2.6 * M, 2 * M, { end: 'arrow', width: 0.6 });
  transducer(s, 2 * M, 4 * M, 's');
  s.display({ v: 'U_out', x: 3 * M, y: 5.4 * M, size: 3.2, decimals: 2, suffix: ' V' });
  if (transmitter) s.display({ v: 'I_out', x: 3 * M, y: 6.4 * M, size: 3.2, decimals: 1, scale: 1000, suffix: ' mA' });
  return s.done();
}

export function registerElectricAnalog(r: SymbolRegistry): void {
  r.register(['ET.Sensor.PressureSensor', 'ET.Sensor.PressureSensorPneu', 'ET.Sensor.PressureSensorHyd'], () => analogHalf('p'));
  r.register(['ET.Sensor.FlowSensor', 'ET.Sensor.FlowSensorPneu', 'ET.Sensor.FlowSensorHyd'], () => analogHalf('q'));
  r.register('ET.Sensor.PressureSensor1A1D_Pneu', () => displayHalf(4, ['mode'], true));
  r.register('ET.Sensor.PressureSensor2D_Pneu', () => displayHalf(4, ['mode1', 'mode2'], false));
  r.register('ET.Sensor.FlowSensor1A2D_Pneu', () => displayHalf(5, ['modeA', 'modeB'], true));
  r.register('ET.Sensor.PressureSensor1A2D_Hyd', () => displayHalf(5, ['modeA', 'modeB'], true));
  r.register('ET.Switch.SignalConverter', () => signalConverter(true));
  r.register('ET.Switch.SignalConverter2', () => signalConverter(false));
  r.register('ET.Relay.ValveContSolenoid', valveContSolenoid);
  r.register('ET.Sensor.PositionSensor', () => encoder(false));
  r.register('ET.Sensor.PositionTransmitter', () => encoder(true));
}
