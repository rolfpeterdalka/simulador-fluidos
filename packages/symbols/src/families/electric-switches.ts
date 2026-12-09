/**
 * Contatos, botões, sensores de proximidade e relés (IEC 60617; variantes
 * de escada e NEMA deitadas). Os contatos comutam pelas camadas `Inactive` e
 * `Active` conforme a saída de estado da classe (D68, D69).
 */
import { above, below, Sym } from '../draw.ts';
import type { SymbolRegistry } from '../registry.ts';
import { M, type Condition, type SymbolDef } from '../types.ts';
import { ACTIVE, lying, TEXT } from './electric-kit.ts';

export type Kind = 'make' | 'break' | 'changeover';
/** Acionamento: manual (botão, detente, cogumelo) ou por grandeza física (pressão, diferença de pressão, temperatura). */
export type Operator = 'none' | 'push' | 'detent' | 'mushroom' | 'pressure' | 'diffPressure' | 'thermal';

const SENSED: Partial<Record<Operator, string>> = { pressure: 'p', diffPressure: 'Δp', thermal: 'θ' };

const DESIG: Record<Kind, [string, string, string?]> = {
  make: ['13', '14'],
  break: ['21', '22'],
  changeover: ['11', '12', '14'],
};

const on = (v: string): Condition => above(v, 0.5);
const off = (v: string): Condition => below(v, 0.5);

/** Contato em pé (IEC). Fechador e abridor: A em cima, B embaixo; comutador: A comum embaixo, B (12) e C (14) em cima. */
export function contact(kind: Kind, state: string | undefined, operator: Operator, label: 'S' | null): SymbolDef {
  const w = operator === 'none' ? 4 * M : 6 * M;
  const cx = w - 2 * M;
  const s = new Sym(w, 6 * M);
  const [d1, d2, d3] = DESIG[kind];
  const t1 = 2 * M;
  const t2 = 4 * M;
  const pinText = (x: number, y: number, t: string) => s.text(x + 1.5, y, t, TEXT, { align: 'left' });
  if (kind === 'changeover') {
    s.line(cx, 6 * M, cx, t2).pin('A', 'electric', cx, 6 * M, 's', d1);
    s.line(cx - M, 0, cx - M, t1).line(cx - M, t1, cx - M + 5, t1).pin('B', 'electric', cx - M, 0, 'n', d2);
    s.line(cx + M, 0, cx + M, t1).pin('C', 'electric', cx + M, 0, 'n', d3);
    pinText(cx, 6 * M - 3, d1);
    s.text(cx - M - 1.5, 3, d2, TEXT, { align: 'right' });
    pinText(cx + M, 3, d3 ?? '');
  } else {
    s.line(cx, 0, cx, t1).pin('A', 'electric', cx, 0, 'n', d1);
    s.line(cx, 6 * M, cx, t2).pin('B', 'electric', cx, 6 * M, 's', d2);
    if (kind === 'break') s.line(cx, t1, cx + 5, t1);
    pinText(cx, 3, d1);
    pinText(cx, 6 * M - 3, d2);
  }
  // Lâmina: repouso e acionada.
  const rest = { make: [cx - 7, t1 - 1], break: [cx + 6, t1 - 2], changeover: [cx - M + 4, t1 - 2] }[kind];
  const act = { make: [cx, t1], break: [cx - 6, t1 + 1], changeover: [cx + M, t1] }[kind];
  const mid = (t1 + t2) / 2;
  if (operator !== 'none') operatorSymbol(s, operator, cx - 4, mid);
  if (state) {
    s.when('Inactive', off(state)).line(cx, t2, rest[0], rest[1], { width: 1.2 });
    s.when('Active', on(state)).line(cx, t2, act[0], act[1], { width: 1.2, color: ACTIVE });
  } else s.line(cx, t2, rest[0], rest[1], { width: 1.2 });
  s.on('StaticLayer');
  if (label) s.label('S', 'electric-label', operator === 'none' ? cx - 2 * M + 2 : M, operator === 'none' ? mid : M);
  return s.done();
}

/** Acionamento manual à esquerda, com a haste tracejada até a lâmina (x2). */
function operatorSymbol(s: Sym, op: Operator, x2: number, y: number): void {
  const x0 = 0.5 * M;
  const sensed = SENSED[op];
  if (sensed) {
    s.line(x0 + 10, y, x2, y, { dash: 'dash', width: 0.7 });
    s.rect(x0, y - 5, 10, 10).text(x0 + 5, y, sensed, 4.5);
    return;
  }
  s.line(x0, y, x2, y, { dash: 'dash', width: 0.7 });
  if (op === 'mushroom') {
    s.arc(x0 + 3, y, 5, 90, 270, { width: 1.2 });
    s.line(x0 + 3, y - 5, x0 + 3, y + 5, { width: 1.2 });
  } else s.path([x0 + 4, y - 4, x0, y - 4, x0, y + 4, x0 + 4, y + 4]);
  if (op === 'detent' || op === 'mushroom') s.path([x0 + 6, y, x0 + 8, y - 3, x0 + 10, y]);
}

/** Contato deitado (escada IEC ou NEMA). */
function lyingContact(kind: Kind, state: string | undefined, nema: boolean, operator: Operator): SymbolDef {
  const changeover = kind === 'changeover';
  const s = changeover ? new Sym(6 * M, 5 * M) : lying('A', 'B', 2 * M, 4 * M, { h: 5 * M, dA: DESIG[kind][0], dB: DESIG[kind][1] });
  const cy = 2 * M;
  if (changeover) {
    // A comum à esquerda; B (repouso) à direita em cima e C à direita embaixo.
    s.line(0, cy, 2 * M, cy).pin('A', 'electric', 0, cy, 'w', '11');
    s.path([6 * M, M, 4 * M, M, 4 * M, cy - 1]).pin('B', 'electric', 6 * M, M, 'e', '12');
    s.path([6 * M, 3 * M, 4 * M, 3 * M, 4 * M, cy + 2]).pin('C', 'electric', 6 * M, 3 * M, 'e', '14');
  }
  const x1 = 2 * M;
  const x2 = 4 * M;
  if (nema && !changeover) {
    s.line(x1 + 3, cy - 5, x1 + 3, cy + 5).line(x2 - 3, cy - 5, x2 - 3, cy + 5);
    s.line(x1, cy, x1 + 3, cy).line(x2 - 3, cy, x2, cy);
    const closedAtRest = kind === 'break';
    const slash = () => s.line(x1 + 1, cy + 6, x2 - 1, cy - 6, { width: 1 });
    if (state) {
      s.when('Inactive', off(state));
      if (closedAtRest) slash();
      s.when('Active', on(state));
      if (!closedAtRest) slash();
    } else if (closedAtRest) slash();
  } else {
    const rest = kind === 'make' ? [x2 - 1, cy - 7] : kind === 'break' ? [x2 + 1, cy + 4] : [x2 + 1, cy - 4];
    const act = kind === 'make' ? [x2, cy] : kind === 'break' ? [x2 - 1, cy - 7] : [x2 + 1, cy + 4];
    if (kind === 'break' && !changeover) s.line(x2, cy, x2, cy + 4);
    if (state) {
      s.when('Inactive', off(state)).line(x1, cy, rest[0], rest[1], { width: 1.2 });
      s.when('Active', on(state)).line(x1, cy, act[0], act[1], { width: 1.2, color: ACTIVE });
    } else s.line(x1, cy, rest[0], rest[1], { width: 1.2 });
  }
  s.on('StaticLayer');
  if (operator !== 'none') {
    const x = 3 * M;
    s.line(x, cy - 6, x, cy - 2 * M + 1, { dash: 'dash', width: 0.7 });
    if (operator === 'mushroom') s.arc(x, cy - 2 * M + 1, 4, 0, 180, { width: 1.2 });
    else s.line(x - 4, cy - 2 * M + 1, x + 4, cy - 2 * M + 1, { width: 1.2 });
    if (operator !== 'push') s.path([x - 3, cy - M - 2, x, cy - M + 1, x + 3, cy - M - 2]);
  }
  s.label('S', 'electric-label', 3 * M, 4 * M + 3);
  return s.done();
}

type Sensing = 'cap' | 'ind' | 'mag' | 'opt';

/** Sensor de proximidade de três fios: A positivo em cima, B negativo embaixo, C saída à direita. */
function proximity(kind: Sensing): SymbolDef {
  const s = new Sym(6 * M, 6 * M);
  s.rect(M, M, 4 * M, 4 * M);
  s.line(3 * M, 0, 3 * M, M).pin('A', 'electric', 3 * M, 0, 'n', '+');
  s.line(3 * M, 5 * M, 3 * M, 6 * M).pin('B', 'electric', 3 * M, 6 * M, 's', '−');
  s.line(5 * M, 3 * M, 6 * M, 3 * M).pin('C', 'electric', 6 * M, 3 * M, 'e');
  s.text(3 * M + 1.5, 3, '+', TEXT, { align: 'left' }).text(3 * M + 1.5, 6 * M - 3, '−', TEXT, { align: 'left' });
  const cx = 2.2 * M;
  const cy = 2.2 * M;
  s.poly([cx, cy - 5, cx + 5, cy, cx, cy + 5, cx - 5, cy]);
  if (kind === 'cap') s.line(cx - 2, cy - 3, cx - 2, cy + 3).line(cx + 2, cy - 3, cx + 2, cy + 3);
  else if (kind === 'ind') for (let i = 0; i < 3; i++) s.arc(cx - 2 + i * 2, cy, 1, 0, 180, { width: 0.6 });
  else if (kind === 'mag') s.rect(cx - 2.5, cy - 1.5, 5, 3, { width: 0.6 });
  else s.line(cx - 6, cy - 6, cx - 2.5, cy - 2.5, { end: 'arrow', width: 0.6 }).line(cx - 8, cy - 4, cx - 4.5, cy - 0.5, { end: 'arrow', width: 0.6 });
  // Saída: contato fechador pequeno.
  s.line(4 * M, 3.5 * M, 4 * M, 4.2 * M).line(4 * M, 2.4 * M, 4 * M, 2.8 * M);
  s.when('Inactive', off('mode')).line(4 * M, 3.5 * M, 4 * M - 3, 2.6 * M, { width: 1 });
  s.when('Active', on('mode')).line(4 * M, 3.5 * M, 4 * M, 2.8 * M, { width: 1, color: ACTIVE });
  s.rect(M + 1, M + 1, 4 * M - 2, 4 * M - 2, { fill: 'rgba(255,208,0,0.35)', color: 'transparent' });
  s.on('StaticLayer');
  s.label('S', 'mechanical-label', 0.5 * M, 0.5 * M);
  return s.done();
}

type Delay = 'none' | 'on' | 'off';

/** Bobina de relé (retângulo IEC) com marcação de retardo; acesa quando energizada (estados 1 e 2). */
function coil(a: string, b: string, delay: Delay, dA: string, dB: string, signal = 'S', solenoid = false): SymbolDef {
  const w = delay === 'none' ? 6 * M : 8 * M;
  const s = new Sym(w, 6 * M);
  const cx = 2 * M;
  s.line(cx, 0, cx, 2 * M).line(cx, 4 * M, cx, 6 * M);
  s.pin(a, 'electric', cx, 0, 'n', dA).pin(b, 'electric', cx, 6 * M, 's', dB);
  s.text(cx - 1.5, 3, dA, TEXT, { align: 'right' }).text(cx - 1.5, 6 * M - 3, dB, TEXT, { align: 'right' });
  const energized: Condition = solenoid ? above('mode', 0.5) : { or: [{ v: 'mode', op: '=', value: 1 }, { v: 'mode', op: '=', value: 2 }] };
  s.when('Active', energized);
  s.rect(cx - 1.5 * M, 2 * M, 3 * M, 2 * M, { fill: 'rgba(208,0,0,0.25)', color: 'transparent' });
  s.on('StaticLayer');
  s.rect(cx - 1.5 * M, 2 * M, 3 * M, 2 * M);
  if (solenoid) s.line(cx - 1.5 * M, 4 * M, cx + 1.5 * M, 2 * M);
  if (delay !== 'none') {
    const bx = cx + 1.5 * M;
    s.rect(bx, 2 * M, 2 * M, 2 * M, delay === 'off' ? { fill: 'stroke' } : {});
    if (delay === 'on') s.line(bx, 2 * M, bx + 2 * M, 4 * M).line(bx, 4 * M, bx + 2 * M, 2 * M);
    s.display({ v: 'switchingTimeRel', x: bx + M, y: 5 * M, size: 4, decimals: 1, suffix: ' s', abs: true });
  }
  s.label(signal, 'electric-label', w - M, 3 * M);
  return s.done();
}

/** Bobina deitada (escada): círculo NEMA ou retângulo IEC. */
function lyingCoil(delay: Delay, nema: boolean, a = 'A', b = 'B', signal = 'S', solenoid = false): SymbolDef {
  const s = lying(a, b, 2 * M, 4 * M, { h: 5 * M });
  const energized: Condition = solenoid ? above('mode', 0.5) : { or: [{ v: 'mode', op: '=', value: 1 }, { v: 'mode', op: '=', value: 2 }] };
  s.when('Active', energized);
  if (nema && !solenoid) s.circle(3 * M, 2 * M, M, { fill: 'rgba(208,0,0,0.25)', color: 'transparent' });
  else s.rect(2 * M, M + 2, 2 * M, 2 * M - 4, { fill: 'rgba(208,0,0,0.25)', color: 'transparent' });
  s.on('StaticLayer');
  if (nema && !solenoid) s.circle(3 * M, 2 * M, M);
  else s.rect(2 * M, M + 2, 2 * M, 2 * M - 4);
  if (solenoid) s.line(2 * M, 3 * M - 2, 4 * M, M + 2);
  if (delay !== 'none') s.text(3 * M, 3.6 * M, delay === 'on' ? 'TON' : 'TOF', 4);
  s.label(signal, 'electric-label', 3 * M, 0.6 * M);
  return s.done();
}

/** Relé contador: bobina de contagem A–B e de reposição C–D. */
function counterRelay(nema: boolean): SymbolDef {
  const s = new Sym(8 * M, 6 * M);
  for (const [i, [a, b]] of [['A', 'B'], ['C', 'D']].entries()) {
    const cx = 2 * M + i * 4 * M;
    s.line(cx, 0, cx, 2 * M).line(cx, 4 * M, cx, 6 * M);
    s.pin(a, 'electric', cx, 0, 'n', a).pin(b, 'electric', cx, 6 * M, 's', b);
    s.text(cx - 1.5, 3, a, TEXT, { align: 'right' }).text(cx - 1.5, 6 * M - 3, b, TEXT, { align: 'right' });
    if (nema) s.circle(cx, 3 * M, M);
    else s.rect(cx - M, 2 * M, 2 * M, 2 * M);
  }
  s.text(4 * M, 3 * M, 'R', 4);
  s.display({ v: 'counter', x: 4 * M, y: 1.2 * M, size: 4, decimals: 0 });
  s.when('Active', { v: 'mode', op: '=', value: 2 });
  const lit = { fill: 'rgba(208,0,0,0.25)', color: 'transparent' };
  if (nema) s.circle(2 * M, 3 * M, M, lit);
  else s.rect(M, 2 * M, 2 * M, 2 * M, lit);
  s.on('StaticLayer');
  s.label('S', 'electric-label', 4 * M, 5 * M);
  return s.done();
}

export function registerElectricSwitches(r: SymbolRegistry): void {
  const sw = (name: string) => `ET.Switch.${name}`;
  // Contatos acionados por rótulo.
  r.register([sw('MakeSwitch'), sw('MakeSwitchFS4')], () => contact('make', 'mode', 'none', 'S'));
  r.register([sw('BreakSwitch'), sw('BreakSwitchFS4')], () => contact('break', 'mode', 'none', 'S'));
  r.register([sw('ChangeoverSwitch'), sw('ChangeoverSwitchFS4')], () => contact('changeover', 'mode', 'none', 'S'));
  r.register(sw('MakeSwitchLadder'), () => lyingContact('make', 'mode', false, 'none'));
  r.register(sw('BreakSwitchLadder'), () => lyingContact('break', 'mode', false, 'none'));
  r.register(sw('MakeContact_NEMA'), () => lyingContact('make', 'mode', true, 'none'));
  r.register(sw('BreakContact_NEMA'), () => lyingContact('break', 'mode', true, 'none'));
  r.register(sw('ChangeoverContact_NEMA'), () => lyingContact('changeover', 'mode', true, 'none'));
  // Botões.
  r.register([sw('MakeSwitchManualNoDetent'), sw('MakeSwitchManualFS4')], () => contact('make', 'signal', 'push', 'S'));
  r.register(sw('MakeSwitchManualDetent'), () => contact('make', 'signal', 'detent', 'S'));
  r.register([sw('BreakSwitchManualNoDetent'), sw('BreakSwitchManualFS4')], () => contact('break', 'signal', 'push', 'S'));
  r.register(sw('BreakSwitchManualDetent'), () => contact('break', 'signal', 'detent', 'S'));
  r.register([sw('ChangeoverSwitchManualNoDetent'), sw('ChangeoverSwitchManualFS4')], () => contact('changeover', 'signal_14', 'push', 'S'));
  r.register(sw('ChangeoverSwitchManualDetent'), () => contact('changeover', 'signal_14', 'detent', 'S'));
  r.register(sw('MakeSwitchManualNoDetent_NEMA'), () => lyingContact('make', 'signal', true, 'push'));
  r.register(sw('MakeSwitchManualDetent_NEMA'), () => lyingContact('make', 'signal', true, 'detent'));
  r.register(sw('BreakSwitchManualNoDetent_NEMA'), () => lyingContact('break', 'signal', true, 'push'));
  r.register(sw('BreakSwitchManualDetent_NEMA'), () => lyingContact('break', 'signal', true, 'detent'));
  r.register(sw('ChangeoverSwitchManualNoDetent_NEMA'), () => lyingContact('changeover', 'signal_14', true, 'push'));
  r.register(sw('ChangeoverSwitchManualDetent_NEMA'), () => lyingContact('changeover', 'signal_14', true, 'detent'));
  r.register(sw('MushroomHeadSafetyMakeSwitchManual'), () => contact('make', undefined, 'mushroom', 'S'));
  r.register(sw('MushroomHeadSafetyBreakSwitchManual'), () => contact('break', undefined, 'mushroom', 'S'));
  r.register(sw('MushroomHeadSafetyMakeSwitchManual_NEMA'), () => lyingContact('make', undefined, true, 'mushroom'));
  r.register(sw('MushroomHeadSafetyBreakSwitchManual_NEMA'), () => lyingContact('break', undefined, true, 'mushroom'));
  // Sensores de proximidade.
  const prox: [Sensing, string][] = [
    ['cap', 'cap'],
    ['ind', 'ind'],
    ['mag', 'mag'],
    ['opt', 'opt'],
  ];
  for (const [kind, name] of prox) r.register([sw(`ProximitySwitch_${name}`), sw(`ProximitySwitch_${name}2`), sw(`ProximitySwitch_${name}_NEMA`)], () => proximity(kind));
  r.register(sw('ProximitySwitchFS4'), () => proximity('ind'));

  // Relés.
  const rl = (name: string) => `ET.Relay.${name}`;
  r.register(rl('RelayCoil'), () => coil('A1', 'A2', 'none', 'A1', 'A2'));
  r.register(rl('Relay'), () => coil('A', 'B', 'none', 'A1', 'A2'));
  r.register(rl('RelayDelayOn'), () => coil('A', 'B', 'on', 'A1', 'A2'));
  r.register(rl('RelayDelayOff'), () => coil('A', 'B', 'off', 'A1', 'A2'));
  r.register(rl('RelayCoil_NEMA'), () => lyingCoil('none', true, 'A1', 'A2'));
  r.register(rl('RelayLadder'), () => lyingCoil('none', false));
  r.register(rl('RelayDelayOnLadder'), () => lyingCoil('on', false));
  r.register(rl('RelayDelayOffLadder'), () => lyingCoil('off', false));
  r.register([rl('RelayCounter'), rl('RelayCounter2')], () => counterRelay(false));
  r.register(rl('RelayCounter_NEMA'), () => counterRelay(true));
  r.register(rl('ValveSolenoid'), () => coil('A', 'B', 'none', 'A1', 'A2', 'E', true));
  r.register(rl('ValveSolenoidLadder'), () => lyingCoil('none', false, 'A', 'B', 'E', true));
}
