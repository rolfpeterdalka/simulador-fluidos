/**
 * Índice das unidades de catalog/units.json.
 *
 * Para acrescentar ou corrigir uma unidade, edite só o JSON; este módulo não
 * precisa mudar.
 */
import raw from '../../../catalog/units.json' with { type: 'json' };
import { evalFactor } from './expr.ts';

/** Contexto que desfaz ambiguidades como "l/min" (vazão mássica normal ou volumétrica). */
export type FluidContext = 'pneumatic' | 'hydraulic' | 'none';

export interface UnitDef {
  /** Grafia da unidade no JSON. */
  unit: string;
  quantity: string;
  /** valor_SI = factor * valor + offset */
  factor: number;
  offset: number;
}

export interface QuantityInfo {
  name: string;
  si: string;
  units: ReadonlyMap<string, UnitDef>;
  /** Unidades oferecidas no diálogo de unidades de exibição (4.9). */
  display: readonly string[];
}

type RawFactor = number | string;
interface RawQuantity {
  si: string;
  units: Record<string, RawFactor | RawFactor[]>;
  display?: string[];
}
interface RawPreference {
  pneumatic?: string;
  hydraulic?: string;
  default?: string;
}
interface RawTable {
  quantities: Record<string, RawQuantity>;
  preferred: Record<string, RawPreference | string>;
}

/** Grafias equivalentes: sobrescritos, ponto médio, ômega e micro. */
export function normalizeUnit(unit: string): string {
  return unit
    .trim()
    .replace(/³/g, '3')
    .replace(/²/g, '2')
    .replace(/·/g, '.')
    .replace(/Ω/g, 'Ohm')
    .replace(/[µμ]/g, 'u');
}

const quantities = new Map<string, QuantityInfo>();
const byUnit = new Map<string, UnitDef[]>();
const preferred = new Map<string, RawPreference>();

function build(): void {
  const table = raw as unknown as RawTable;
  for (const [name, q] of Object.entries(table.quantities)) {
    const units = new Map<string, UnitDef>();
    for (const [unit, spec] of Object.entries(q.units)) {
      const [f, o] = Array.isArray(spec) ? spec : [spec, 0];
      const def: UnitDef = {
        unit,
        quantity: name,
        factor: evalFactor(f ?? 1),
        offset: evalFactor(o ?? 0),
      };
      const key = normalizeUnit(unit);
      units.set(key, def);
      const list = byUnit.get(key) ?? [];
      list.push(def);
      byUnit.set(key, list);
    }
    quantities.set(name, { name, si: q.si, units, display: q.display ?? [] });
  }
  for (const [unit, pref] of Object.entries(table.preferred)) {
    if (typeof pref === 'string') continue; // campo "description"
    preferred.set(normalizeUnit(unit), pref);
  }
}
build();

export function quantity(name: string): QuantityInfo | undefined {
  return quantities.get(name);
}

export function allQuantities(): QuantityInfo[] {
  return [...quantities.values()];
}

/**
 * Encontra a definição de uma unidade. Com `inQuantity`, procura só nessa
 * grandeza; sem ela, usa a preferência do JSON para unidades ambíguas.
 */
export function resolveUnit(
  unit: string,
  context: FluidContext = 'none',
  inQuantity?: string,
): UnitDef | undefined {
  const key = normalizeUnit(unit);
  if (inQuantity !== undefined) return quantities.get(inQuantity)?.units.get(key);
  const defs = byUnit.get(key);
  if (!defs || defs.length === 0) return undefined;
  if (defs.length === 1) return defs[0];
  const pref = preferred.get(key);
  const wanted = (context !== 'none' ? pref?.[context] : undefined) ?? pref?.default;
  return defs.find((d) => d.quantity === wanted) ?? defs[0];
}
