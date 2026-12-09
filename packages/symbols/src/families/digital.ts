/**
 * Técnica digital (17.1, 17.2): portas e flip-flops em retângulo (IEC
 * 60617-12), blocos do módulo lógico e o módulo com os seus bornes.
 */
import { STATIC, Sym, above, below } from '../draw.ts';
import type { SymbolRegistry } from '../registry.ts';
import { M, type ConnectorType, type SymbolDef } from '../types.ts';

interface Pin {
  name: string;
  /** Texto dentro do retângulo (padrão: nenhum). */
  text?: string;
  neg?: boolean;
  /** Entrada dinâmica (borda): triângulo dentro do retângulo. */
  clock?: boolean;
}

const p = (name: string, text?: string, opts: Omit<Pin, 'name' | 'text'> = {}): Pin => ({ name, text, ...opts });

/** Posições (em unidades) de k pinos em n vagas de 2 M. */
function spread(k: number, n: number): number[] {
  if (k === n) return Array.from({ length: k }, (_, i) => M + 2 * M * i);
  if (k === 1) return [n * M];
  return Array.from({ length: k }, (_, i) => M + 2 * M * Math.round((i * (n - 1)) / (k - 1)));
}

/** Bloco retangular: entradas à esquerda, saídas à direita, título em cima. */
interface BlockOptions {
  w?: number;
  display?: { v: string; suffix?: string; decimals?: number };
  /** Bornes elétricos em cima e embaixo (entrada e saída do módulo, D81). */
  top?: string[];
  bottom?: string[];
  /** Desenho a mais dentro do retângulo (x e y do canto, largura e altura). */
  extra?: (s: Sym, x: number, y: number, w: number, h: number) => void;
}

function block(title: string, inputs: Pin[], outputs: Pin[], type: ConnectorType, opts: BlockOptions = {}): SymbolDef {
  const n = Math.max(inputs.length, outputs.length, 2);
  const bw = opts.w ?? 4 * M;
  // Com rótulo na primeira linha de conectores, o título ganha uma faixa própria.
  const header = [inputs[0], outputs[0]].some((pin) => pin?.text) ? M : 0;
  const h = 2 * M * n + header;
  const y0 = opts.top ? M : 0;
  const s = new Sym(bw + 2 * M, y0 + h + (opts.display || opts.bottom ? M : 0));
  s.rect(M, y0, bw, h);
  s.text(M + bw / 2, y0 + 4, title, 5, { valign: 'top', bold: true });
  opts.extra?.(s, M, y0, bw, h);
  (opts.top ?? []).forEach((name, i) => s.line(2 * M + i * M, 0, 2 * M + i * M, y0).pin(name, 'electric', 2 * M + i * M, 0, 'n'));
  (opts.bottom ?? []).forEach((name, i) => s.line(2 * M + i * M, y0 + h, 2 * M + i * M, y0 + h + M).pin(name, 'electric', 2 * M + i * M, y0 + h + M, 's'));
  const side = (pins: Pin[], left: boolean) => {
    spread(pins.length, n).forEach((y1, i) => {
      const y = y0 + header + y1;
      const pin = pins[i];
      const edge = left ? M : M + bw;
      const end = left ? 0 : bw + 2 * M;
      const r = 1.5;
      if (pin.neg) {
        s.circle(edge + (left ? -r : r), y, r);
        s.line(left ? end : edge + 2 * r, y, left ? edge - 2 * r : end, y);
      } else s.line(end, y, edge, y);
      if (pin.clock) s.path([edge, y - 2.5, edge + (left ? 3 : -3), y, edge, y + 2.5], { width: 0.7 });
      if (pin.text) s.text(edge + (left ? 1 : -1) * (pin.clock ? 4 : 1.5), y, pin.text, 4, { align: left ? 'left' : 'right' });
      s.pin(pin.name, type, end, y, left ? 'w' : 'e');
    });
  };
  side(inputs, true);
  side(outputs, false);
  if (opts.display) s.display({ v: opts.display.v, x: M + bw / 2, y: y0 + h + M / 2 + 1, size: 4, decimals: opts.display.decimals ?? 1, suffix: opts.display.suffix ?? '', abs: true });
  return s.done();
}

const ins = (names: string[]) => names.map((n) => p(n));
const io = (type: ConnectorType) => ({
  gate: (title: string, inputs: string[], negOut = false) => block(title, ins(inputs), [p('Q', undefined, { neg: negOut })], type),
});

/** Cor do sinal (`sig_color`, inteiro 0xBBGGRR; o padrão 65280 é verde, D122). */
function signalColor(params: Readonly<Record<string, string>>): string {
  const n = Number(params.sig_color ?? 65280);
  const v = Number.isFinite(n) ? n & 0xffffff : 65280;
  const hex = (k: number) => ((v >> k) & 0xff).toString(16).padStart(2, '0');
  return `#${hex(0)}${hex(8)}${hex(16)}`;
}

const SEGMENT_OFF = '#d8d8d8';

/**
 * Algarismo de 7 segmentos com o canto em (x, y), largura w e altura 2w; cada
 * segmento acende com a saída de mesmo nome (a a g, dp), na cor dada.
 */
function digit(s: Sym, x: number, y: number, w: number, color: string, dp: boolean): void {
  const g = 1;
  const segments: [string, number[]][] = [
    ['a', [x + g, y, x + w - g, y]],
    ['b', [x + w, y + g, x + w, y + w - g]],
    ['c', [x + w, y + w + g, x + w, y + 2 * w - g]],
    ['d', [x + g, y + 2 * w, x + w - g, y + 2 * w]],
    ['e', [x, y + w + g, x, y + 2 * w - g]],
    ['f', [x, y + g, x, y + w - g]],
    ['g', [x + g, y + w, x + w - g, y + w]],
  ];
  const draw = (pts: number[], c: string) => s.line(pts[0], pts[1], pts[2], pts[3], { width: 1.6, color: c });
  for (const [, pts] of segments) draw(pts, SEGMENT_OFF);
  if (dp) s.circle(x + w + 2, y + 2 * w, 0.9, { color: SEGMENT_OFF, fill: SEGMENT_OFF });
  for (const [name, pts] of segments) {
    s.when(`Seg_${name}`, above(name, 0.5));
    draw(pts, color);
  }
  if (dp) {
    s.when('Seg_dp', above('dp', 0.5));
    s.circle(x + w + 2, y + 2 * w, 0.9, { color, fill: color });
  }
  s.on(STATIC);
}

/** Mostrador de 7 segmentos: entradas à esquerda, algarismo à direita do retângulo. */
function sevenSegment(inputs: Pin[], params: Readonly<Record<string, string>>, dp: boolean): SymbolDef {
  const w = dp ? 6 * M : 5 * M;
  const size = 2 * M;
  return block('', inputs, [], 'electric', {
    w,
    extra: (s, x, y, bw, h) => digit(s, x + bw - size - (dp ? 1.5 * M : M), y + h / 2 - size, size, signalColor(params), dp),
  });
}

const HEX = '0123456789ABCDEF';

/** Chave hexadecimal: o dígito ajustado no meio, saídas de peso 1, 2, 4 e 8. */
function hexSwitch(params: Readonly<Record<string, string>>): SymbolDef {
  return block('HEX', [], [p('Q0', '1'), p('Q1', '2'), p('Q2', '4'), p('Q3', '8')], 'electric', {
    w: 4 * M,
    extra: (s, x, y, bw, h) => {
      for (let d = 0; d < 16; d++) {
        s.when(`Hex_${d}`, { and: [above('byte', d - 0.5), below('byte', d + 0.5)] });
        s.rect(x + 3, y + h / 2 - 5, bw - 14, 10, { width: 0.5 });
        s.text(x + 3 + (bw - 14) / 2, y + h / 2, HEX[d], 7, { bold: true });
      }
      s.on(STATIC);
      const byte = Number.parseInt(params.byte ?? '0', 16);
      s.restValue('byte', Number.isFinite(byte) ? Math.min(15, Math.max(0, byte)) : 0);
    },
  });
}

/** Módulo lógico (17.2): entradas em cima, saídas embaixo, alimentação à esquerda (D81). */
function logicModule(terminals: number): SymbolDef {
  const n = Math.max(terminals, 2);
  const w = (n + 2) * 2 * M;
  const s = new Sym(w, 10 * M);
  s.rect(2 * M, 2 * M, w - 2 * M, 6 * M);
  s.text(2 * M + (w - 2 * M) / 2, 5 * M, 'Módulo lógico', 6, { bold: true });
  for (let i = 0; i < terminals; i++) {
    const x = 4 * M + i * 2 * M;
    s.line(x, 0, x, 2 * M).pin(`I${i}`, 'electric', x, 0, 'n', `I${i}`);
    s.text(x, 2 * M + 4, `I${i}`, 4);
    s.line(x, 8 * M, x, 10 * M).pin(`O${i}`, 'electric', x, 10 * M, 's', `Q${i}`);
    s.text(x, 8 * M - 4, `Q${i}`, 4);
  }
  s.line(0, 3 * M, 2 * M, 3 * M).pin('p', 'electric', 0, 3 * M, 'w', 'L+');
  s.line(0, 7 * M, 2 * M, 7 * M).pin('n', 'electric', 0, 7 * M, 'w', 'M');
  s.text(2 * M + 2, 3 * M, 'L+', 4, { align: 'left' }).text(2 * M + 2, 7 * M, 'M', 4, { align: 'left' });
  return s.done();
}

export function registerDigital(r: SymbolRegistry): void {
  const e = io('electric');
  const D = (name: string) => `Digital.Electric_IO.${name}`;
  r.register(D('AND'), () => e.gate('&', ['I0', 'I1']));
  r.register(D('AND_3IN'), () => e.gate('&', ['I0', 'I1', 'I2']));
  r.register(D('AND_4IN'), () => e.gate('&', ['I0', 'I1', 'I2', 'I3']));
  r.register(D('OR'), () => e.gate('≥1', ['I0', 'I1']));
  r.register(D('OR_3IN'), () => e.gate('≥1', ['I0', 'I1', 'I2']));
  r.register(D('OR_4IN'), () => e.gate('≥1', ['I0', 'I1', 'I2', 'I3']));
  r.register(D('NAND'), () => e.gate('&', ['I0', 'I1'], true));
  r.register(D('NOR'), () => e.gate('≥1', ['I0', 'I1'], true));
  r.register(D('XOR'), () => e.gate('=1', ['I0', 'I1']));
  r.register(D('Inverter'), () => e.gate('1', ['I'], true));
  r.register(D('SchmittTriggerInverting'), () =>
    block('1', [p('I')], [p('Q', undefined, { neg: true })], 'electric', {
      // Histerese.
      extra: (s) => s.path([2 * M, 2.8 * M, 3 * M, 2.8 * M, 3 * M, 1.8 * M, 4 * M, 1.8 * M], { width: 0.6 }).path([2.6 * M, 2.8 * M, 2.6 * M, 1.8 * M, 3.6 * M, 1.8 * M], { width: 0.6 }),
    }),
  );
  const q = [p('Q1', 'Q'), p('Q2', 'Q', { neg: true })];
  r.register(D('RS_Flipflop'), () => block('RS', [p('S', 'S'), p('R', 'R')], q, 'electric'));
  r.register(D('RS_FlipflopWithInvertedInputs'), () => block('RS', [p('S', 'S', { neg: true }), p('R', 'R', { neg: true })], q, 'electric'));
  r.register(D('Synchronous_RS_Flipflop'), () => block('RS', [p('S', '1S'), p('C', 'C1'), p('R', '1R')], q, 'electric'));
  r.register(D('D_Flipflop'), () => block('D', [p('D', '1D'), p('C', 'C1')], q, 'electric'));
  r.register(D('D_Flipflop_edgeTriggered'), () => block('D', [p('D', '1D'), p('C', 'C1', { clock: true })], q, 'electric'));
  r.register(D('D_Flipflop_with_CLR'), () => block('D', [p('D', '1D'), p('C', 'C1', { clock: true }), p('CLR', 'R')], q, 'electric'));
  r.register(D('D_Flipflop_invCLR_SET'), () =>
    block('D', [p('SET', 'S', { neg: true }), p('D', '1D'), p('C', 'C1', { clock: true }), p('CLR', 'R', { neg: true })], q, 'electric'),
  );
  r.register(D('IC06_74HC74'), () =>
    block('D', [p('S', 'S', { neg: true }), p('D', '1D'), p('C', 'C1', { clock: true }), p('R', 'R', { neg: true })], [p('Q', 'Q'), p('QINV', 'Q', { neg: true })], 'electric'),
  );
  r.register(D('IC06_74HC109'), () =>
    block(
      'JK',
      [p('S', 'S', { neg: true }), p('J', '1J'), p('C', 'C1', { clock: true }), p('K', '1K', { neg: true }), p('R', 'R', { neg: true })],
      [p('Q', 'Q'), p('QINV', 'Q', { neg: true })],
      'electric',
    ),
  );
  r.register(D('JK_Flipflop'), () => block('JK', [p('J', '1J'), p('C', 'C1', { clock: true }), p('K', '1K')], q, 'electric'));
  r.register(D('JK_Flipflop_invK'), () => block('JK', [p('J', '1J'), p('C', 'C1', { clock: true }), p('K', '1K', { neg: true })], q, 'electric'));
  r.register(D('JK_MS_Flipflop'), () => block('JK', [p('J', '1J'), p('C', 'C1'), p('K', '1K')], [p('Q1', '¬Q'), p('Q2', '¬Q', { neg: true })], 'electric'));
  r.register(D('T_Flipflop'), () => block('T', [p('T', 'T', { clock: true })], q, 'electric'));
  r.register(D('T_Flipflop_withReset'), () => block('T', [p('T', 'T', { clock: true }), p('SR', 'R')], q, 'electric'));
  r.register(D('T_Flipflop_withInvertedReset'), () => block('T', [p('T', 'T', { clock: true }), p('SR', 'R', { neg: true })], q, 'electric'));
  r.register(D('T_Flipflop_withInvertedSet'), () => block('T', [p('T', 'T', { clock: true }), p('SR', 'S', { neg: true })], q, 'electric'));
  r.register(D('Monoflop'), () => block('1⊓', [p('I', '', { clock: true })], q, 'electric'));
  r.register(D('MonoflopInvertedInput'), () => block('1⊓', [p('I', '', { clock: true, neg: true })], q, 'electric'));
  r.register(D('CTR4'), () => block('CTR4', [p('C', '+', { clock: true }), p('I', 'R')], [p('Q0', '0'), p('Q1', '1'), p('Q2', '2'), p('Q3', '3')], 'electric', { w: 6 * M }));

  // Somadores, registradores, chave hexadecimal e mostradores (17.1, D122).
  r.register(D('HalfAdder'), () => block('HA', [p('A', 'A'), p('B', 'B')], [p('S', 'Σ'), p('C', 'C')], 'electric'));
  r.register(D('FullAdder'), () => block('Σ', [p('A', 'A'), p('B', 'B'), p('CI', 'CI')], [p('S', 'Σ'), p('CO', 'CO')], 'electric'));
  r.register(D('BinaryFullAdder_4Bit'), () =>
    block(
      'Σ',
      [p('CI', 'CI'), ...[0, 1, 2, 3].map((k) => p(`P${k}`, `P${k}`)), ...[0, 1, 2, 3].map((k) => p(`Q${k}`, `Q${k}`))],
      [...[0, 1, 2, 3].map((k) => p(`S${k}`, `Σ${k}`)), p('CO', 'CO')],
      'electric',
      { w: 6 * M },
    ),
  );
  const byteDisplay = { v: 'byte', decimals: 0 };
  r.register(D('ShiftRegister_PISO_8Bit'), () =>
    block(
      'SRG8',
      [...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => p(`I${k}`, `${k}`)), p('M', 'M'), p('C', 'C', { clock: true }), p('R', 'R')],
      [p('Q7', '7')],
      'electric',
      { w: 6 * M, display: byteDisplay },
    ),
  );
  r.register(D('ShiftRegister_SIPO_8Bit'), () =>
    block('SRG8', [p('C', 'C', { clock: true }), p('R', 'R'), p('I0', '1D')], [0, 1, 2, 3, 4, 5, 6, 7].map((k) => p(`Q${k}`, `${k}`)), 'electric', { w: 6 * M, display: byteDisplay }),
  );
  r.register(D('HEX_switch'), (c) => hexSwitch(c.params));
  r.register(D('SevenSegmentDisplay'), (c) =>
    sevenSegment([...['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((n) => p(n, n.toLowerCase())), p('DP', 'dp'), p('BCD', 'BCD'), p('SEG', 'SEG')], c.params, true),
  );
  r.register(D('SevenSegmentDisplay5Pins'), (c) => sevenSegment([p('I0', '1'), p('I1', '2'), p('I2', '4'), p('I3', '8'), p('BCD', 'BCD')], c.params, false));

  // Blocos do módulo lógico: sinais digitais entre blocos.
  const L = (name: string) => `Digital.Logo.${name}`;
  const g = (title: string, inputs: string[], negOut = false, display?: { v: string; suffix?: string; decimals?: number }) =>
    block(title, ins(inputs), [p('Q', undefined, { neg: negOut })], 'digital', { display });
  const timeDisplay = { v: 'switchingTimeRel', suffix: ' s' };
  r.register(L('AndThreeInputs'), () => g('&', ['I1', 'I2', 'I3']));
  r.register(L('AndThreeInputsWithRamp'), () => g('&↑', ['I1', 'I2', 'I3']));
  r.register(L('NandThreeInputs'), () => g('&', ['I1', 'I2', 'I3'], true));
  r.register(L('NandThreeInputsWithRamp'), () => g('&↓', ['I1', 'I2', 'I3'], true));
  r.register(L('OrThreeInputs'), () => g('≥1', ['I1', 'I2', 'I3']));
  r.register(L('NorThreeInputs'), () => g('≥1', ['I1', 'I2', 'I3'], true));
  r.register(L('Xor'), () => g('=1', ['I1', 'I2']));
  r.register(L('Not'), () => g('1', ['I'], true));
  r.register(L('Hi'), () => block('1', [], [p('Q')], 'digital', { w: 2 * M }));
  r.register(L('Lo'), () => block('0', [], [p('Q')], 'digital', { w: 2 * M }));
  r.register(L('SwitchOnDelay'), () => block('TON', [p('I', 'Trg')], [p('Q')], 'digital', { display: timeDisplay }));
  r.register(L('SwitchOffDelay'), () => block('TOF', [p('I1', 'Trg'), p('I2', 'R')], [p('Q')], 'digital', { display: timeDisplay }));
  r.register(L('SwitchOnOffDelay'), () => block('TONOF', [p('I', 'Trg')], [p('Q')], 'digital', { display: timeDisplay }));
  r.register(L('SwitchSaveOnDelay'), () => block('TONR', [p('I1', 'Trg'), p('I2', 'R')], [p('Q')], 'digital', { display: timeDisplay }));
  r.register(L('WipingRelay'), () => block('TP', [p('I', 'Trg')], [p('Q')], 'digital', { display: timeDisplay }));
  r.register(L('EdgeWipingRelay'), () => block('TP↑', [p('I', 'Trg')], [p('Q')], 'digital', { display: timeDisplay }));
  r.register(L('ImpulseGenerator'), () => block('⊓⊔', [p('I', 'En')], [p('Q')], 'digital'));
  r.register(L('AsynchronousImpulseGenerator'), () => block('⊓⊔', [p('I1', 'En'), p('I2', 'Inv')], [p('Q')], 'digital'));
  r.register(L('FrequencySwitch'), () => block('f', [p('I', 'Fre')], [p('Q')], 'digital'));
  r.register(L('TimeSwitch'), () => block('⏲', [], [p('Q')], 'digital', { display: timeDisplay }));
  r.register(L('ImpulseRelay'), () => block('RS', [p('I1', 'Trg'), p('I2', 'R')], [p('Q')], 'digital'));
  r.register(L('SelfMaintainingRelay'), () => block('SR', [p('I1', 'S'), p('I2', 'R')], [p('Q')], 'digital'));
  r.register(L('ForAndBackCounter'), () => block('CTUD', [p('I1', 'R'), p('I2', 'Cnt'), p('I3', 'Dir')], [p('Q')], 'digital', { display: { v: 'counter', decimals: 0 } }));
  r.register(L('BufferD'), () => block('M', [p('I')], [p('Q')], 'digital'));
  // Entrada do módulo: borne A elétrico, sinal para os blocos em B, C e D (D81).
  r.register(L('Switch'), () => block('I', [], [p('B'), p('C'), p('D')], 'digital', { top: ['A'] }));
  // Saída do módulo: bornes elétricos A, B e C (o mesmo nó) embaixo.
  r.register(L('OutputQ'), () => block('Q', [p('I')], [p('Q')], 'digital', { bottom: ['A', 'B', 'C'] }));
  r.register(L('Logobox'), (c) => {
    const t = Number(c.params.terminals ?? 8);
    return logicModule([0, 6, 8, 16].includes(t) ? t : 8);
  });
}
