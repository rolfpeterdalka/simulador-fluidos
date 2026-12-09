/**
 * Campos dos grupos herdáveis (19.2) nos diálogos de opções (4.8) e de
 * propriedades (6.1): rótulo, tipo, grandeza e faixa (em SI). As faixas são
 * Modelo proposto (D110). O rascunho dos diálogos guarda os números como
 * digitados (vírgula decimal); a gravação volta ao ponto (19.7, regra 3) e,
 * nas propriedades gravadas como atributo, à unidade de 19.2.
 */
import { findGroup, groupInherits, groupValues, type InheritableGroup, INHERITABLE_GROUPS, type PageProperties, PROPERTY_SPECS, type PropertyValue, type XmlElement } from '@sf/document';
import { convert, fromSI, quantity, toSI } from '@sf/units';
import { FLUIDS } from './settings.ts';

interface Base {
  ident: string;
  label: string;
}

export type GroupField =
  | (Base & { kind: 'bool' })
  | (Base & { kind: 'choice'; choices: readonly { value: string; label: string }[] })
  | (Base & { kind: 'number'; min: number; max: number; minExclusive?: boolean })
  | (Base & { kind: 'quantity'; quantity: string; min: number; max: number });

const bool = (ident: string, label: string): GroupField => ({ ident, label, kind: 'bool' });
const qty = (ident: string, label: string, q: string, min: number, max: number): GroupField => ({ ident, label, kind: 'quantity', quantity: q, min, max });

export const GROUP_FIELDS: Readonly<Record<InheritableGroup, readonly GroupField[]>> = {
  'simulation-properties': [
    { ident: 'slow-motion-factor', label: 'Fator de câmera lenta (1:n)', kind: 'number', min: 0, max: 10000, minExclusive: true },
    bool('sync-screen', 'Sincronizar com a tela'),
    bool('ideal-lines', 'Tratar linhas de conexão como ideais'),
    qty('output-interval', 'Intervalo de saída', 'time', 1e-4, 0.1),
    bool('auto-step', 'Passo de integração automático'),
  ],
  'grafcet-properties': [
    {
      ident: 'grafcet-mode',
      label: 'Modo',
      kind: 'choice',
      choices: [
        { value: '0', label: 'Somente desenho' },
        { value: '1', label: 'Observação' },
        { value: '2', label: 'Controle' },
      ],
    },
    bool('grafcet-enable-monitoring', 'Monitoramento'),
    bool('grafcet-pause-on-action-failed', 'Pausar a simulação quando uma ação de monitoramento falhar'),
    bool('grafcet-sound_on-action-failed', 'Tocar som quando uma ação de monitoramento falhar'),
  ],
  'physical-env-properties': [qty('env_temp', 'Temperatura ambiente', 'temperature', 233.15, 373.15), qty('atmos_press', 'Pressão atmosférica', 'pressure', 5e4, 1.1e5)],
  'physical-fluid-properties': [
    qty('init_temp', 'Temperatura inicial', 'temperature', 233.15, 423.15),
    qty('density40', 'Densidade a 40 °C', 'density', 500, 2000),
    qty('density100', 'Densidade a 100 °C', 'density', 500, 2000),
    qty('kin_visco40', 'Viscosidade cinemática a 40 °C', 'kinematicViscosity', 1e-6, 1e-3),
    qty('kin_visco100', 'Viscosidade cinemática a 100 °C', 'kinematicViscosity', 1e-6, 1e-3),
    qty('spec_heat', 'Calor específico', 'specificHeat', 500, 10000),
    qty('bulk_mod_sim', 'Módulo de compressibilidade para simulação', 'pressure', 1e8, 1e10),
  ],
};

/** Valores de um grupo no diálogo: números como digitados. */
export type GroupDraft = Record<string, PropertyValue>;

const specOf = (group: string, ident: string) => PROPERTY_SPECS.find((s) => s.group === group && s.ident === ident);
const fieldOf = (group: InheritableGroup, ident: string) => GROUP_FIELDS[group].find((f) => f.ident === ident);
const numeric = (f: GroupField): f is Extract<GroupField, { kind: 'number' | 'quantity' }> => f.kind === 'number' || f.kind === 'quantity';
/** Até 12 algarismos: tira o ruído das conversões. */
const clean = (n: number) => Number(n.toPrecision(12));
const shown = (n: number) => String(clean(n)).replace('.', ',');

/** Número digitado com vírgula ou ponto; undefined se não for número. */
export function parseDecimal(text: string): number | undefined {
  const t = text.trim().replace(',', '.');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(t)) return undefined;
  return Number(t);
}

export const isOn = (v: PropertyValue | undefined): boolean => /^(true|1)$/i.test(v?.value.trim() ?? '');

/** Valores gravados para o diálogo: vírgula decimal e a unidade de 19.2 onde faltar. */
export function toDraft(group: InheritableGroup, values: Readonly<Record<string, PropertyValue>>): GroupDraft {
  const out: GroupDraft = { ...values };
  for (const f of GROUP_FIELDS[group]) {
    const v = values[f.ident];
    if (!v || !numeric(f)) continue;
    const unit = f.kind === 'quantity' ? (v.unit ?? specOf(group, f.ident)?.unit) : undefined;
    out[f.ident] = { value: v.value.trim().replace('.', ','), ...(unit !== undefined ? { unit } : {}) };
  }
  return out;
}

/** O rascunho pronto para gravar. Supõe o rascunho sem erros (`groupErrors`). */
export function fromDraft(group: InheritableGroup, draft: Readonly<GroupDraft>): Record<string, PropertyValue> {
  const out: Record<string, PropertyValue> = { ...draft };
  for (const f of GROUP_FIELDS[group]) {
    const v = draft[f.ident];
    const n = v && numeric(f) ? parseDecimal(v.value) : undefined;
    if (!v || n === undefined) continue;
    const spec = specOf(group, f.ident);
    // Gravada como atributo, a propriedade não leva unidade: vai na de 19.2.
    if (f.kind === 'quantity' && spec?.unit && !spec.asParameter) out[f.ident] = { value: String(clean(v.unit && v.unit !== spec.unit ? convert(n, v.unit, spec.unit) : n)) };
    else out[f.ident] = { value: String(n), ...(f.kind === 'quantity' && v.unit !== undefined ? { unit: v.unit } : {}) };
  }
  return out;
}

const fmt = (n: number) => String(Number(n.toPrecision(6))).replace('.', ',');

/** Faixa do campo, na unidade dada. */
export function rangeText(f: GroupField, unit?: string): string {
  if (f.kind === 'number') return f.minExclusive ? `maior que ${fmt(f.min)}, até ${fmt(f.max)}` : `${fmt(f.min)} a ${fmt(f.max)}`;
  if (f.kind !== 'quantity') return '';
  const u = unit ?? quantity(f.quantity)?.si ?? '';
  try {
    return `${fmt(fromSI(f.min, u, 'none', f.quantity))} a ${fmt(fromSI(f.max, u, 'none', f.quantity))} ${u}`;
  } catch {
    return '';
  }
}

/** Erro do campo, ou undefined. */
export function fieldError(f: GroupField, v: PropertyValue | undefined): string | undefined {
  if (!numeric(f)) return undefined;
  const n = parseDecimal(v?.value ?? '');
  if (n === undefined) return 'Digite um número.';
  let si = n;
  if (f.kind === 'quantity') {
    try {
      si = toSI(n, v?.unit ?? '', 'none', f.quantity);
    } catch {
      return 'Unidade desconhecida.';
    }
  }
  const below = f.kind === 'number' && f.minExclusive ? si <= f.min : si < f.min * (1 - 1e-12);
  return below || si > f.max * (1 + 1e-12) ? `Fora da faixa (${rangeText(f, v?.unit)}).` : undefined;
}

/** Erros do grupo por ident. */
export function groupErrors(group: InheritableGroup, draft: Readonly<GroupDraft>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of GROUP_FIELDS[group]) {
    const e = fieldError(f, draft[f.ident]);
    if (e) out[f.ident] = e;
  }
  return out;
}

/** Unidades oferecidas para o campo (com a atual, se não estiver na lista). */
export function unitsOf(f: GroupField, current?: string): string[] {
  if (f.kind !== 'quantity') return [];
  const q = quantity(f.quantity);
  const list = q?.display.length ? [...q.display] : [...(q?.units.keys() ?? [])];
  return current && !list.includes(current) ? [current, ...list] : list;
}

/** Troca a unidade convertendo o valor digitado, se for número. */
export function changeUnit(f: GroupField, v: PropertyValue, to: string): PropertyValue {
  const n = parseDecimal(v.value);
  if (f.kind !== 'quantity' || !v.unit || n === undefined) return { value: v.value, unit: to };
  try {
    return { value: shown(convert(n, v.unit, to)), unit: to };
  } catch {
    return { value: v.value, unit: to };
  }
}

const FLUID: InheritableGroup = 'physical-fluid-properties';

/** Óleo pronto (4.8, Fluido) com os valores do rascunho, se houver. */
export function matchFluid(draft: Readonly<GroupDraft>): string | undefined {
  return FLUIDS.find((p) =>
    Object.entries(p.values).every(([ident, value]) => {
      const f = fieldOf(FLUID, ident);
      const v = draft[ident];
      const n = v ? parseDecimal(v.value) : undefined;
      if (f?.kind !== 'quantity' || n === undefined) return false;
      try {
        const a = toSI(n, v?.unit ?? '', 'none', f.quantity);
        const b = toSI(Number(value), specOf(FLUID, ident)?.unit ?? '', 'none', f.quantity);
        return Math.abs(a - b) <= 1e-9 * Math.abs(b);
      } catch {
        return false;
      }
    }),
  )?.id;
}

/** Valores do óleo pronto no rascunho. */
export function applyFluid(draft: Readonly<GroupDraft>, id: string): GroupDraft {
  const preset = FLUIDS.find((x) => x.id === id);
  if (!preset) return { ...draft };
  const out: GroupDraft = { ...draft };
  for (const [ident, value] of Object.entries(preset.values)) out[ident] = { value: value.replace('.', ','), unit: specOf(FLUID, ident)?.unit ?? '' };
  return out;
}

/** Estado de um grupo herdável no diálogo de propriedades (6.1). */
export interface GroupState {
  inherit: boolean;
  /** Valores próprios (ou, sem grupo próprio, os herdados como ponto de partida). */
  draft: GroupDraft;
  /** Valores que valem herdando. */
  inherited: GroupDraft;
  /** Mexido no diálogo: só esses grupos são regravados. */
  changed: boolean;
}

export type GroupStates = Record<InheritableGroup, GroupState>;

/** Estados dos grupos de um nó ou página: `own`, os grupos dele; `above`, o que herda de cima. */
export function groupStates(own: readonly XmlElement[], above: PageProperties): GroupStates {
  const out = {} as GroupStates;
  for (const g of INHERITABLE_GROUPS) {
    const mine = own.find((e) => e.name === g);
    const inherited = toDraft(g, groupValues(g, findGroup(above, g)));
    out[g] = { inherit: groupInherits(mine, g), draft: mine ? toDraft(g, groupValues(g, mine)) : inherited, inherited, changed: false };
  }
  return out;
}

/** Grupos com erro (os que herdam não contam). */
export function invalidGroups(states: GroupStates): InheritableGroup[] {
  return INHERITABLE_GROUPS.filter((g) => !states[g].inherit && Object.keys(groupErrors(g, states[g].draft)).length > 0);
}

/** O que gravar: por grupo mexido, os valores próprios ou null (herda). */
export function groupChanges(states: GroupStates): Partial<Record<InheritableGroup, Record<string, PropertyValue> | null>> {
  const out: Partial<Record<InheritableGroup, Record<string, PropertyValue> | null>> = {};
  for (const g of INHERITABLE_GROUPS) {
    const s = states[g];
    if (s.changed) out[g] = s.inherit ? null : fromDraft(g, s.draft);
  }
  return out;
}
