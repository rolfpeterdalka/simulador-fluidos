/**
 * Unidades de exibição (4.9): por grandeza, a unidade dos campos dos
 * diálogos, dos valores de grandezas (8.7) e dos instrumentos virtuais
 * (9.2). Vazia, cada parâmetro aparece na unidade de tela do Anexo A e os
 * valores na unidade escolhida em 8.7. Arquivos e núcleo ficam sempre na
 * unidade do modelo. Modelo proposto (D113).
 */
import { DEFAULT_QUANTITIES, type QuantityKey, type QuantitySettings } from '@sf/editor';
import { quantity, resolveUnit } from '@sf/units';

/** Grandezas da tabela de 4.9, pelos nomes de `@sf/units`. */
export type UnitQuantity =
  | 'pressure'
  | 'massFlow'
  | 'volumeFlow'
  | 'force'
  | 'mass'
  | 'velocity'
  | 'acceleration'
  | 'volume'
  | 'angularSpeed'
  | 'voltage'
  | 'current'
  | 'length'
  | 'temperature';

export type UnitChoices = Record<UnitQuantity, string>;

export interface UnitRow {
  key: UnitQuantity;
  label: string;
  /** Grandeza de 8.7 que a unidade também muda (a vazão, pelo fluido). */
  values?: QuantityKey;
}

export const UNIT_ROWS: readonly UnitRow[] = [
  { key: 'pressure', label: 'Pressão', values: 'pressure' },
  { key: 'massFlow', label: 'Vazão pneumática', values: 'flow' },
  { key: 'volumeFlow', label: 'Vazão hidráulica', values: 'flow' },
  { key: 'force', label: 'Força', values: 'force' },
  { key: 'mass', label: 'Massa' },
  { key: 'velocity', label: 'Velocidade', values: 'velocity' },
  { key: 'acceleration', label: 'Aceleração', values: 'acceleration' },
  { key: 'volume', label: 'Volume' },
  { key: 'angularSpeed', label: 'Rotação', values: 'rotation' },
  { key: 'voltage', label: 'Tensão', values: 'voltage' },
  { key: 'current', label: 'Corrente', values: 'current' },
  { key: 'length', label: 'Comprimento' },
  { key: 'temperature', label: 'Temperatura' },
];

/** Nenhuma escolha: as unidades do Anexo A. */
export const DEFAULT_UNITS: UnitChoices = Object.fromEntries(UNIT_ROWS.map((r) => [r.key, ''])) as UnitChoices;

/** Unidades oferecidas na grandeza (as mínimas de 4.9, na ordem da tabela de unidades). */
export function unitOptions(key: UnitQuantity): readonly string[] {
  return quantity(key)?.display ?? [];
}

/** Conjuntos prontos ("sistema de unidades", 4.8). */
export const UNIT_SYSTEMS: readonly { id: string; label: string; units: Partial<UnitChoices> }[] = [
  { id: 'annex', label: 'Do Anexo A', units: {} },
  {
    id: 'si',
    label: 'SI',
    units: { pressure: 'Pa', massFlow: 'kg/s', volumeFlow: 'm3/s', force: 'N', mass: 'kg', velocity: 'm/s', acceleration: 'm/s2', volume: 'm3', angularSpeed: 'rad/s', voltage: 'V', current: 'A', length: 'm', temperature: 'K' },
  },
  {
    id: 'imperial',
    label: 'Unidades inglesas',
    units: { pressure: 'psi', massFlow: 'scfm', volumeFlow: 'gpm', force: 'lbf', mass: 'lb', velocity: 'in/s', volume: 'in3', length: 'in', temperature: '°F' },
  },
];

export function systemUnits(id: string): UnitChoices {
  return { ...DEFAULT_UNITS, ...(UNIT_SYSTEMS.find((s) => s.id === id)?.units ?? {}) };
}

/** O conjunto pronto que dá exatamente estas escolhas, se houver. */
export function matchSystem(units: UnitChoices): string | undefined {
  return UNIT_SYSTEMS.find((s) => UNIT_ROWS.every((r) => (s.units[r.key] ?? '') === units[r.key]))?.id;
}

/** Só as escolhas que a grandeza aceita; o resto volta ao Anexo A. */
export function cleanUnits(units: Partial<Record<string, string>>): UnitChoices {
  const out = { ...DEFAULT_UNITS };
  for (const r of UNIT_ROWS) {
    const u = units[r.key];
    if (u && resolveUnit(u, 'none', r.key)) out[r.key] = u;
  }
  return out;
}

/**
 * Os valores de 8.7 e os instrumentos seguem as unidades escolhidas: cada
 * grandeza muda a sua unidade em 8.7 (a vazão, a do fluido); vazia, fica a
 * de 8.7.
 */
export function quantitiesWithUnits(quantities: QuantitySettings, units: UnitChoices): QuantitySettings {
  const out = { ...quantities };
  for (const r of UNIT_ROWS) {
    if (!r.values || r.values === 'flow') continue;
    if (units[r.key]) out[r.values] = { ...out[r.values], unit: units[r.key] };
  }
  out.flow = { ...out.flow, byContext: { pneumatic: units.massFlow, hydraulic: units.volumeFlow } };
  return out;
}

/**
 * O caminho de volta: a unidade trocada no diálogo de 8.7 vira a escolha
 * da grandeza; a vazão trocada lá vale para os dois fluidos.
 */
export function unitsFromQuantities(units: UnitChoices, before: QuantitySettings, after: QuantitySettings): { units: UnitChoices; quantities: QuantitySettings } {
  const out = { ...units };
  let quantities = after;
  for (const r of UNIT_ROWS) {
    if (!r.values || r.values === 'flow') continue;
    if (after[r.values].unit !== before[r.values].unit) out[r.key] = after[r.values].unit;
  }
  if (after.flow.unit !== before.flow.unit) {
    out.massFlow = '';
    out.volumeFlow = '';
    quantities = { ...after, flow: { ...after.flow, byContext: { pneumatic: '', hydraulic: '' } } };
  }
  return { units: out, quantities };
}

/** Padrão da vazão de 8.7 com a unidade por fluido (para testes e Redefinir). */
export const DEFAULT_FLOW_BY_CONTEXT = DEFAULT_QUANTITIES.flow.byContext;
