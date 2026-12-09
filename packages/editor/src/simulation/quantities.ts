/**
 * Valores de grandezas na página durante a simulação (8.7). Cada grandeza
 * tem um modo (nenhum, individual ou todos), a unidade, se mostra a unidade
 * e as casas decimais. Pressão, vazão, tensão, corrente e estado digital
 * ficam junto aos conectores; velocidade, aceleração, força, rotação e
 * abertura, junto ao componente, pelas saídas da classe (classificadas pela
 * grandeza da unidade no Anexo A).
 *
 * Regras de exibição: fluxos com sinal (positivo entrando no componente);
 * pressões relativas; valor que arredonda para zero sem ser ruído numérico
 * aparece como "> 0" ou "< 0". Modo individual: só nos conectores marcados
 * no diálogo do conector (5.6); as grandezas do componente aparecem se um
 * conector dele marcar a grandeza.
 */
import { fluidContextOf, getClass } from '@sf/catalog';
import { bindingIndex, type ComponentObject } from '@sf/document';
import type { Direction } from '@sf/symbols';
import { type FluidContext, fromSI, quantityOf, resolveUnit } from '@sf/units';
import type { Point } from '../geometry.ts';
import type { ComponentItem, PlacedConnector, Scene } from '../scene.ts';

export type QuantityKey = 'velocity' | 'acceleration' | 'force' | 'pressure' | 'flow' | 'opening' | 'rotation' | 'voltage' | 'current' | 'digital';
export type QuantityMode = 'none' | 'individual' | 'all';

export interface QuantitySetting {
  mode: QuantityMode;
  /** Unidade de exibição (vazia no estado digital). */
  unit: string;
  showUnit: boolean;
  decimals: number;
  /** Vazão: a unidade de cada fluido escolhida nas unidades de exibição (4.9); vazia, vale `unit`. */
  byContext?: { pneumatic: string; hydraulic: string };
}

export type QuantitySettings = Readonly<Record<QuantityKey, QuantitySetting>>;

export interface QuantityDef {
  key: QuantityKey;
  label: string;
  /** Tecla que alterna os três modos (4.2: só na área de desenho). */
  shortcut: string;
  /** Grandeza das unidades (`@sf/units`); a vazão depende do fluido. */
  quantity?: string;
  /** Unidades oferecidas. */
  units: readonly string[];
  at: 'connector' | 'component';
  /** Abaixo disto (SI) o valor é ruído numérico e aparece como zero. */
  noise: number;
}

export const QUANTITIES: readonly QuantityDef[] = [
  { key: 'velocity', label: 'Velocidade', shortcut: 'V', quantity: 'velocity', units: ['m/s', 'mm/s', 'in/s'], at: 'component', noise: 1e-8 },
  { key: 'acceleration', label: 'Aceleração', shortcut: 'A', quantity: 'acceleration', units: ['m/s2', 'mm/s2'], at: 'component', noise: 1e-6 },
  { key: 'force', label: 'Força', shortcut: 'F', quantity: 'force', units: ['N', 'kN', 'lbf'], at: 'component', noise: 1e-6 },
  { key: 'pressure', label: 'Pressão', shortcut: 'P', quantity: 'pressure', units: ['bar', 'kPa', 'MPa', 'Pa', 'psi', 'hPa'], at: 'connector', noise: 1 },
  { key: 'flow', label: 'Vazão', shortcut: 'Q', units: ['l/min', 'm3/h', 'l/s'], at: 'connector', noise: 1e-9 },
  { key: 'opening', label: 'Abertura', shortcut: 'O', quantity: 'ratio', units: ['%'], at: 'component', noise: 1e-9 },
  { key: 'rotation', label: 'Rotação', shortcut: 'N', quantity: 'angularSpeed', units: ['1/min', '1/s', 'rad/s'], at: 'component', noise: 1e-6 },
  { key: 'voltage', label: 'Tensão', shortcut: 'U', quantity: 'voltage', units: ['V', 'mV', 'kV'], at: 'connector', noise: 1e-5 },
  { key: 'current', label: 'Corrente', shortcut: 'I', quantity: 'current', units: ['A', 'mA'], at: 'connector', noise: 1e-8 },
  { key: 'digital', label: 'Estado digital', shortcut: 'D', units: [], at: 'connector', noise: 0 },
];

export const QUANTITY_DEF: ReadonlyMap<QuantityKey, QuantityDef> = new Map(QUANTITIES.map((q) => [q.key, q]));

const setting = (unit: string, decimals: number): QuantitySetting => ({ mode: 'none', unit, showUnit: true, decimals });

export const DEFAULT_QUANTITIES: QuantitySettings = {
  velocity: setting('m/s', 3),
  acceleration: setting('m/s2', 2),
  force: setting('N', 1),
  pressure: setting('bar', 2),
  flow: { ...setting('l/min', 1), byContext: { pneumatic: '', hydraulic: '' } },
  opening: setting('%', 1),
  rotation: setting('1/min', 0),
  voltage: setting('V', 2),
  current: setting('A', 3),
  digital: setting('', 0),
};

/** Próximo modo da tecla de atalho: nenhum, individual, todos. */
export function nextMode(mode: QuantityMode): QuantityMode {
  return mode === 'none' ? 'individual' : mode === 'individual' ? 'all' : 'none';
}

/** Grandeza de uma saída da classe pela unidade (e o rótulo, na abertura). */
export function outputQuantity(o: { unit?: string; label?: string }, context: FluidContext): QuantityKey | undefined {
  const q = o.unit ? quantityOf(o.unit, context) : undefined;
  if (q === 'velocity') return 'velocity';
  if (q === 'acceleration') return 'acceleration';
  if (q === 'force') return 'force';
  if (q === 'angularSpeed') return 'rotation';
  if ((q === 'ratio' || !o.unit) && /abertura|opening/i.test(o.label ?? '')) return 'opening';
  return undefined;
}

/** Grandezas de um conector pelo tipo. */
export function connectorQuantities(type: string | undefined): QuantityKey[] {
  if (type === 'pneumatic' || type === 'hydraulic') return ['pressure', 'flow'];
  if (type === 'electric') return ['voltage', 'current'];
  if (type === 'digital') return ['digital'];
  return [];
}

/** Grandezas do componente pelas saídas da classe, com a saída de cada uma. */
export function componentQuantities(classId: string | undefined): { key: QuantityKey; output: string }[] {
  const cls = classId ? getClass(classId) : undefined;
  if (!cls) return [];
  const context = fluidContextOf(cls.domains);
  const out: { key: QuantityKey; output: string }[] = [];
  for (const o of cls.outputs ?? []) {
    const key = outputQuantity(o, context);
    // Uma saída por grandeza: a primeira (a principal, pela ordem do Anexo A).
    if (key && !out.some((x) => x.key === key)) out.push({ key, output: o.ident });
  }
  return out;
}

/**
 * Unidade com que a grandeza aparece no fluido dado: a da vazão daquele
 * fluido (4.9), senão a da grandeza; a que não vale no fluido (litro por
 * segundo na pneumática) dá lugar à primeira da lista que vale.
 */
export function unitFor(s: QuantitySetting, def: QuantityDef, context: FluidContext = 'none'): string {
  const own = (context === 'pneumatic' || context === 'hydraulic') && s.byContext?.[context];
  const unit = own || s.unit;
  const q = quantityIn(def, context);
  const valid = (u: string) => (q ? resolveUnit(u, context, q) : resolveUnit(u, context)) !== undefined;
  if (!unit || valid(unit)) return unit;
  return def.units.find(valid) ?? '';
}

/** Grandeza das unidades no fluido: a vazão é mássica na pneumática e volumétrica na hidráulica. */
function quantityIn(def: QuantityDef, context: FluidContext): string | undefined {
  if (def.quantity || def.key !== 'flow') return def.quantity;
  return context === 'pneumatic' ? 'massFlow' : context === 'hydraulic' ? 'volumeFlow' : undefined;
}

/** Valor em SI como texto, pelas regras de 8.7. */
export function formatQuantity(si: number, def: QuantityDef, s: QuantitySetting, context: FluidContext = 'none'): string {
  if (def.key === 'digital') return si >= 0.5 ? '1' : '0';
  const shownUnit = unitFor(s, def, context);
  const unit = s.showUnit && shownUnit ? ` ${shownUnit}` : '';
  const v = shownUnit ? fromSI(si, shownUnit, context, quantityIn(def, context)) : si;
  const decimals = Math.max(0, Math.min(6, Math.round(s.decimals)));
  if (Math.abs(v) < 0.5 * 10 ** -decimals) {
    if (Math.abs(si) > def.noise) return `${v > 0 ? '>' : '<'} 0${unit}`;
    return `${(0).toFixed(decimals).replace('.', ',')}${unit}`;
  }
  return `${v.toFixed(decimals).replace('.', ',')}${unit}`;
}

/** Leitura do quadro da simulação, pelo ident do componente na página. */
export interface FrameReader {
  values(ident: string): ((name: string) => number | undefined) | undefined;
  port(ident: string, connector: string): { effort?: number; flow?: number; signal?: number } | undefined;
  /** Esforço do nó de uma extremidade de ligação ("J3.1"), para as pontas dos instrumentos virtuais (9.2). */
  node?(end: string): number | undefined;
  /** Pressão atmosférica (Pa), para as pressões relativas. */
  readonly pAtm: number;
}

export interface ValueLabel {
  key: QuantityKey;
  text: string;
  /** Ponto de referência: o conector ou o meio da base do componente. */
  at: Point;
  /** Lado de saída do conector; ausente, junto ao componente. */
  dir?: Direction;
  /** Ordem na pilha de valores do mesmo lugar, e o tamanho da pilha. */
  row: number;
  of: number;
}

const marked = (o: ComponentObject, k: PlacedConnector, key: QuantityKey) => o.connectors[bindingIndex(o.connectors, k.key)]?.showValues?.includes(key) === true;

const wants = (s: QuantitySetting, individual: () => boolean) => s.mode === 'all' || (s.mode === 'individual' && individual());

function connectorValue(key: QuantityKey, v: { effort?: number; flow?: number; signal?: number }, pAtm: number): number | undefined {
  switch (key) {
    case 'pressure':
      return v.effort === undefined ? undefined : v.effort - pAtm;
    case 'voltage':
      return v.effort;
    case 'flow':
    case 'current':
      return v.flow;
    case 'digital':
      return v.signal;
    default:
      return undefined;
  }
}

/** Valores a exibir na página, pelos modos escolhidos. */
export function quantityLabels(scene: Scene, settings: QuantitySettings, read: FrameReader): ValueLabel[] {
  const active = QUANTITIES.filter((q) => settings[q.key].mode !== 'none');
  if (!active.length) return [];
  const labels: ValueLabel[] = [];
  for (const item of scene.components.values()) {
    const o = item.object;
    if (item.graphic || !o.objectRef) continue;
    for (const k of item.connectors) {
      if (!k.wired) continue;
      const kinds = connectorQuantities(k.type);
      const here: ValueLabel[] = [];
      for (const def of active) {
        if (def.at !== 'connector' || !kinds.includes(def.key)) continue;
        const s = settings[def.key];
        if (!wants(s, () => marked(o, k, def.key))) continue;
        const v = read.port(item.ident, k.name);
        const si = v ? connectorValue(def.key, v, read.pAtm) : undefined;
        if (si === undefined) continue;
        const context: FluidContext = k.type === 'pneumatic' || k.type === 'hydraulic' ? k.type : 'none';
        here.push({ key: def.key, text: formatQuantity(si, def, s, context), at: k.at, dir: k.dir, row: here.length, of: 0 });
      }
      for (const l of here) labels.push({ ...l, of: here.length });
    }
    labels.push(...componentLabels(item, settings, read, active));
  }
  return labels;
}

function componentLabels(item: ComponentItem, settings: QuantitySettings, read: FrameReader, active: readonly QuantityDef[]): ValueLabel[] {
  const wanted = active.filter((d) => d.at === 'component');
  if (!wanted.length) return [];
  const outputs = componentQuantities(item.object.objectRef);
  const values = outputs.length ? read.values(item.ident) : undefined;
  if (!values) return [];
  const cls = getClass(item.object.objectRef as string);
  const context = cls ? fluidContextOf(cls.domains) : 'none';
  const at = { x: item.bounds.x + item.bounds.w / 2, y: item.bounds.y + item.bounds.h };
  const out: ValueLabel[] = [];
  for (const def of wanted) {
    const s = settings[def.key];
    const output = outputs.find((x) => x.key === def.key);
    if (!output || !wants(s, () => item.connectors.some((k) => marked(item.object, k, def.key)))) continue;
    const si = values(output.output);
    if (si === undefined) continue;
    out.push({ key: def.key, text: formatQuantity(si, def, s, context), at, row: out.length, of: 0 });
  }
  return out.map((l) => ({ ...l, of: out.length }));
}
