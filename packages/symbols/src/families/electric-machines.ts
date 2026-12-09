/**
 * Máquinas elétricas rotativas (IEC 60617-06): motores DC (ímã, excitação
 * independente, série, shunt, universal), assíncronos trifásicos, bifásico e
 * de capacitor, síncronos, bancada de teste e solenoide linear. Círculo com a
 * letra da máquina e o tipo de corrente; eixo à direita (conector rotacional
 * MR) e marca do rotor girando com `PIC_phi`.
 */
import { below, Sym } from '../draw.ts';
import type { SymbolRegistry } from '../registry.ts';
import { M, type SymbolDef } from '../types.ts';
import { upright } from './electric-kit.ts';

/** rad/s → 1/min nos mostradores de rotação. */
export const RPM = 30 / Math.PI;
const R = 2.6 * M;
const CX = 5 * M;
const CY = 5 * M;

interface Lead {
  name: string;
  /** Posição na borda, em M. */
  at: number;
  /** Designação mostrada (padrão: o nome). */
  d?: string;
  /** Campo série no próprio borne. */
  series?: boolean;
  /** Lado da designação (padrão: esquerdo em cima, direito nos bornes). */
  side?: 'l' | 'r';
}

/** Designação ao lado do condutor vertical em x. */
function tag(s: Sym, l: Lead, x: number, y: number, fallback: 'l' | 'r'): void {
  const right = (l.side ?? fallback) === 'r';
  s.text(x + (right ? 2.5 : -1.5), y, l.d ?? l.name, 3.5, { align: right ? 'left' : 'right' });
}

interface MachineOptions {
  w?: number;
  h?: number;
  cx?: number;
  /** Texto do círculo: letra e tipo de corrente. */
  letter: string;
  current: string;
  top: Lead[];
  /** Enrolamentos com as duas pontas: a de baixo entra no círculo. */
  bottom?: Lead[];
  /** Bornes isolados embaixo (M, T, PE). */
  terminals?: Lead[];
  left?: Lead[];
  /** Ponta MRI do eixo à esquerda (ímã permanente). */
  backShaft?: boolean;
  power?: boolean;
}

/** Ponto da borda do círculo na vertical x, do lado de cima (-1) ou de baixo (+1). */
function edge(cx: number, x: number, side: -1 | 1): number {
  const dx = x - cx;
  return CY + side * Math.sqrt(Math.max(R * R - dx * dx, 0));
}

/** Eixo duplo do círculo até o conector rotacional. */
function shaft(s: Sym, x1: number, x2: number, name: string, dir: 'e' | 'w'): void {
  s.line(x1, CY - 1.2, x2, CY - 1.2).line(x1, CY + 1.2, x2, CY + 1.2);
  s.pin(name, 'rotational', x2, CY, dir, name);
}

/** Borne isolado: terminal aberto acima do conector; PE com o sinal de terra de proteção. */
function terminal(s: Sym, lead: Lead, h: number): void {
  const x = lead.at * M;
  const top = h - M;
  s.line(x, h, x, top + 2).pin(lead.name, 'electric', x, h, 's', lead.d ?? lead.name);
  if (lead.name === 'PE') {
    s.circle(x, top - 1, 3);
    s.line(x, top - 3, x, top - 1).line(x - 2.2, top - 1, x + 2.2, top - 1).line(x - 1.4, top + 0.2, x + 1.4, top + 0.2).line(x - 0.6, top + 1.4, x + 0.6, top + 1.4);
  } else {
    s.circle(x, top, 1.6);
  }
  tag(s, lead, x, h - 3, 'r');
}

/** Enrolamento de campo (quatro meias espiras) na vertical x, de y1 a y2. */
function coil(s: Sym, x: number, y1: number, y2: number): void {
  const n = 4;
  const step = (y2 - y1) / n;
  for (let k = 0; k < n; k++) s.arc(x, y1 + step * (k + 0.5), step / 2, 270, 450);
}

/** Enrolamento deitado (meias espiras para cima) na altura y, de x1 a x2. */
function coilH(s: Sym, x1: number, x2: number, y: number): void {
  const n = 4;
  const step = (x2 - x1) / n;
  for (let k = 0; k < n; k++) s.arc(x1 + step * (k + 0.5), y, step / 2, 0, 180);
}

/** Máquina rotativa genérica. */
function machine(o: MachineOptions): Sym {
  const w = (o.w ?? 10) * M;
  const h = (o.h ?? (o.bottom || o.terminals ? 10 : 8)) * M;
  const cx = (o.cx ?? 5) * M;
  const s = new Sym(w, h);
  s.circle(cx, CY, R);
  s.text(cx, CY - 0.55 * M, o.letter, 7);
  if (o.current === 'acdc') s.text(cx, CY + 0.55 * M, '~', 4.5).text(cx, CY + 1.15 * M, '=', 4.5);
  else s.text(cx, CY + 0.8 * M, o.current, 4.5);
  for (const l of o.top) {
    const x = l.at * M;
    if (l.series) {
      s.line(x, 0, x, 0.6 * M).line(x, 1.8 * M, x, edge(cx, x, -1));
      coil(s, x, 0.6 * M, 1.8 * M);
    } else s.line(x, 0, x, edge(cx, x, -1));
    s.pin(l.name, 'electric', x, 0, 'n', l.d ?? l.name);
    tag(s, l, x, 3, 'l');
  }
  for (const l of o.bottom ?? []) {
    const x = l.at * M;
    s.line(x, h, x, edge(cx, x, 1)).pin(l.name, 'electric', x, h, 's', l.d ?? l.name);
    tag(s, l, x, h - 3, 'l');
  }
  for (const l of o.terminals ?? []) terminal(s, l, h);
  for (const l of o.left ?? []) {
    const y = l.at * M;
    const dy = y - CY;
    s.line(0, y, cx - Math.sqrt(Math.max(R * R - dy * dy, 0)), y).pin(l.name, 'electric', 0, y, 'w', l.d ?? l.name);
    s.text(2, y - 3, l.d ?? l.name, 3.5, { align: 'left' });
  }
  shaft(s, cx + R, w, 'MR', 'e');
  if (o.backShaft) shaft(s, cx - R, 0, 'MRI', 'w');
  // Marca do rotor.
  s.layer('Rotor', { ref: { x: cx, y: CY }, rotate: { v: 'PIC_phi', k: -180 / Math.PI } });
  s.circle(cx + R - 2.6, CY, 1.1, { fill: 'stroke' });
  s.on('StaticLayer');
  s.display({ v: 'rpm', x: cx + R + 2, y: CY - 0.9 * M, size: 3.5, decimals: 0, scale: RPM, suffix: ' 1/min', align: 'left' });
  if (o.power !== false) s.display({ v: 'P_out', x: cx + R + 2, y: CY + 1.1 * M, size: 3.5, decimals: 0, suffix: ' W', align: 'left' });
  return s;
}

/** Motor DC de dois bornes: ímã (com MRI), série, shunt ou universal. */
function dcTwoTerminal(kind: 'magnet' | 'series' | 'shunt' | 'universal'): SymbolDef {
  const s = machine({
    letter: 'M',
    current: kind === 'universal' ? 'acdc' : '=',
    top: [
      { name: 'LP', at: 4, d: kind === 'universal' ? '1' : '+', series: kind === 'series' || kind === 'universal' },
      { name: 'LM', at: 6, d: kind === 'universal' ? '2' : '−' },
    ],
    backShaft: kind === 'magnet',
  });
  // Campo em paralelo entre os bornes, por cima do círculo.
  if (kind === 'shunt') coilH(s, 4 * M, 6 * M, 1.2 * M);
  return s.done();
}

/** Motor DC com campo separado (DE1–DE2) à esquerda e bornes M, T e PE. */
function dcSeparate(universal: boolean): SymbolDef {
  const s = machine({
    w: 12,
    cx: 6,
    letter: 'M',
    current: universal ? 'acdc' : '=',
    top: [
      { name: 'A1', at: 5 },
      { name: 'A2', at: 7 },
    ],
    terminals: [
      { name: 'M', at: 5 },
      { name: 'T', at: 7 },
      { name: 'PE', at: 10 },
    ],
  });
  // Campo: DE1 em (0, 3M) e DE2 em (0, 7M), bobina vertical em x = 1,6 M.
  const x = 1.6 * M;
  s.line(0, 3 * M, x, 3 * M).line(x, 3 * M, x, 3.6 * M).pin('DE1', 'electric', 0, 3 * M, 'w', 'D1');
  coil(s, x, 3.6 * M, 6.4 * M);
  s.line(x, 6.4 * M, x, 7 * M).line(x, 7 * M, 0, 7 * M).pin('DE2', 'electric', 0, 7 * M, 'w', 'D2');
  s.text(2, 3 * M - 3, 'D1', 3.5, { align: 'left' }).text(2, 7 * M + 3.5, 'D2', 3.5, { align: 'left' });
  return s.done();
}

const L123: Lead[] = [
  { name: 'L1', at: 3 },
  { name: 'L2', at: 5 },
  { name: 'L3', at: 7 },
];
const MTPE: Lead[] = [
  { name: 'M', at: 3, side: 'l' },
  { name: 'T', at: 4 },
  { name: 'PE', at: 9 },
];

/** Assíncrono trifásico com bornes U1–W2 (seis pontas). */
function inductionBoard(): SymbolDef {
  return machine({
    letter: 'M',
    current: '3~',
    top: [
      { name: 'U1', at: 3 },
      { name: 'V1', at: 5 },
      { name: 'W1', at: 7 },
    ],
    bottom: [
      { name: 'U2', at: 3 },
      { name: 'V2', at: 5 },
      { name: 'W2', at: 7 },
    ],
    terminals: [{ name: 'PE', at: 9 }],
  }).done();
}

/** Capacitor do motor de capacitor: placas horizontais na vertical x, de y1 a y2. */
function capacitor(s: Sym, x: number, y1: number, y2: number, label: string): void {
  const m = (y1 + y2) / 2;
  s.line(x, y1, x, m - 1.2).line(x, m + 1.2, x, y2);
  s.line(x - 3.5, m - 1.2, x + 3.5, m - 1.2, { width: 1.3 }).line(x - 3.5, m + 1.2, x + 3.5, m + 1.2, { width: 1.3 });
  s.text(x + 4.5, m, label, 3.5, { align: 'left' });
}

/** Motor de capacitor com bornes: enrolamentos U1–U2 e Z1–Z2 em cima, capacitores CA e CB à esquerda. */
function capacitorBoard(): SymbolDef {
  const s = machine({
    w: 16,
    cx: 10,
    letter: 'M',
    current: '1~',
    top: [
      { name: 'U1', at: 8 },
      { name: 'U2', at: 9, side: 'r' },
      { name: 'Z1', at: 11, side: 'r' },
      { name: 'Z2', at: 12, side: 'r' },
    ],
    terminals: [
      { name: 'M', at: 8, side: 'l' },
      { name: 'T', at: 9 },
      { name: 'PE', at: 12 },
    ],
  });
  for (const [a, b, y, label] of [
    ['CA1', 'CA2', 2, 'CA'],
    ['CB1', 'CB2', 6, 'CB'],
  ] as const) {
    const x = 2 * M;
    s.line(0, y * M, x, y * M).pin(a, 'electric', 0, y * M, 'w', a);
    s.line(0, (y + 2) * M, x, (y + 2) * M).pin(b, 'electric', 0, (y + 2) * M, 'w', b);
    capacitor(s, x, y * M, (y + 2) * M, label);
  }
  // Interruptor centrífugo aberto (modo 0) no ramo de partida.
  s.when('SwitchOpen', below('mode', 0.5)).line(2 * M - 3, 3 * M - 3, 2 * M + 3, 3 * M + 3, { color: '#d00000' });
  s.on('StaticLayer');
  return s.done();
}

/** Bancada de teste: freio dinamométrico com o eixo à esquerda. */
function testBench(): SymbolDef {
  const s = new Sym(10 * M, 6 * M);
  s.rect(3 * M, M, 6 * M, 4 * M);
  s.line(0, 3 * M - 1.2, 3 * M, 3 * M - 1.2).line(0, 3 * M + 1.2, 3 * M, 3 * M + 1.2);
  s.pin('MR', 'rotational', 0, 3 * M, 'w', 'MR');
  // Mostrador de torque: arco e ponteiro.
  s.arc(6 * M, 3.6 * M, 1.6 * M, 20, 160);
  s.line(6 * M, 3.6 * M, 6 * M + 0.9 * M, 2.4 * M, { end: 'arrow' });
  s.text(6 * M, 4.4 * M, 'T  n', 3.5);
  s.display({ v: 'tau_active', x: 6 * M, y: 0.5 * M, size: 3.5, decimals: 2, suffix: ' N·m' });
  s.display({ v: 'minusRpm', x: 6 * M, y: 5.6 * M, size: 3.5, decimals: 0, scale: RPM, suffix: ' 1/min' });
  return s.done();
}

/** Solenoide linear: bobina retangular e êmbolo. */
function linearSolenoid(): SymbolDef {
  const s = upright('p', 'n', 1.5 * M, 4.5 * M, { w: 6 * M });
  s.rect(M, 1.5 * M, 2 * M, 3 * M);
  s.line(M, 4.5 * M, 3 * M, 1.5 * M);
  s.line(3 * M, 3 * M, 5 * M, 3 * M, { end: 'arrow' });
  s.display({ v: 'i', x: 3.4 * M, y: 4.2 * M, size: 3.5, decimals: 2, suffix: ' A', align: 'left' });
  return s.done();
}

export function registerElectricMachines(r: SymbolRegistry): void {
  const a = (name: string) => `ET.Actuator.${name}`;
  r.register(a('DC_Motor_PermanentMagnet'), () => dcTwoTerminal('magnet'));
  r.register(a('DC_SeriesMotor'), () => dcTwoTerminal('series'));
  r.register(a('DC_ShuntMotor'), () => dcTwoTerminal('shunt'));
  r.register(a('UniversalMotor'), () => dcTwoTerminal('universal'));
  r.register(a('DC_Motor_SeparatelyExcited'), () => dcSeparate(false));
  r.register(a('UniversalMotor2'), () => dcSeparate(true));
  r.register(a('ThreePhaseSquirrelCageInductionMotor'), () => machine({ letter: 'M', current: '3~', top: L123 }).done());
  r.register(a('ThreePhaseSquirrelCageInductionMotor2'), () => machine({ letter: 'M', current: '3~', top: L123, terminals: MTPE }).done());
  r.register(a('ThreePhaseSquirrelCageInductionMotor3'), inductionBoard);
  r.register(a('ThreePhaseSquirrelCageInductionMotor4'), () => machine({ letter: 'M', current: '3~', top: L123, terminals: [{ name: 'PE', at: 9 }] }).done());
  r.register(a('TwoPhaseSquirrelCageInductionMotor'), () =>
    machine({
      letter: 'M',
      current: '2~',
      power: false,
      top: [
        { name: 'L1', at: 3 },
        { name: 'L2', at: 5 },
        { name: 'N', at: 7 },
      ],
    }).done(),
  );
  const ln: Lead[] = [
    { name: 'L', at: 4 },
    { name: 'N', at: 6 },
  ];
  r.register(a('CapacitorMotor'), () => machine({ letter: 'M', current: '1~', top: ln }).done());
  r.register(a('CapacitorMotor2'), capacitorBoard);
  r.register(a('CapacitorMotor3'), () => machine({ letter: 'M', current: '1~', top: ln, terminals: [{ name: 'PE', at: 9 }] }).done());
  const field: Lead[] = [
    { name: 'L', at: 4, d: 'F1' },
    { name: 'N', at: 6, d: 'F2' },
  ];
  r.register(a('ThreePhaseSynchronousMotor'), () => machine({ letter: 'MS', current: '3~', top: L123, left: field }).done());
  r.register(a('ThreePhaseSynchronousMotor2'), () => machine({ letter: 'MS', current: '3~', top: L123, left: field, terminals: MTPE }).done());
  r.register(a('EngineTestBench'), testBench);
  r.register(a('LinearSolenoid'), linearSolenoid);
}

