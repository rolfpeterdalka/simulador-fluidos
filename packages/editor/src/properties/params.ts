/**
 * Parâmetros de componentes no diálogo de propriedades (5.12): campos com o
 * valor na unidade de exibição (4.9), faixa do Anexo A, conversão para a
 * unidade do modelo ao gravar e edição de vários componentes da mesma classe
 * (valores diferentes ficam indeterminados).
 */
import { fluidContextOf, getClass, getEnumeration, type ParameterInfo } from '@sf/catalog';
import { cleanNumber, type CircuitPage, commands, type ComponentObject } from '@sf/document';
import { type FluidContext, fromSI, quantity, resolveUnit, toSI } from '@sf/units';
import type { Draft } from 'immer';
import { EDITOR_CONFIG } from '../editor-config.ts';
import { CYLINDER_PARAMS, isConfigurableCylinder } from './cylinder.ts';

/** O que tem parâmetros: componente ou objeto `<line>` (5.5). */
export type ModelHolder = Pick<ComponentObject, 'objectRef' | 'consts' | 'parameters'>;

/** Unidade de exibição escolhida por grandeza (4.9). */
export type DisplayUnits = Readonly<Record<string, string>>;

export type FieldKind = 'real' | 'integer' | 'boolean' | 'string' | 'enum';

export interface ParamField {
  ident: string;
  label: string;
  kind: FieldKind;
  /** Valor exibido; ausente quando os componentes selecionados diferem. */
  value?: string;
  /** Unidade de exibição e as outras da mesma grandeza. */
  unit?: string;
  units?: readonly string[];
  quantity?: string;
  /** Faixa na unidade de exibição. */
  min?: number;
  max?: number;
  options?: readonly { value: string; label: string }[];
  /** Nível avançado (19.5 `user-level` 2). */
  advanced: boolean;
  /** Pode mudar durante a simulação (8.5). */
  live: boolean;
  /** Gravado como `<const>` com unidade (a do modelo) ou como `<parameter>`. */
  modelUnit?: string;
  context: FluidContext;
}


/** Número para exibição: até 6 algarismos significativos, vírgula decimal. */
export function formatValue(v: number): string {
  if (!Number.isFinite(v)) return String(v);
  return String(Number(v.toPrecision(6))).replace('.', ',');
}

/** Número digitado com vírgula ou ponto; undefined se não for número. */
export function parseNumber(text: string): number | undefined {
  const t = text.trim().replace(',', '.');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(t)) return undefined;
  return Number(t);
}

/** "TorquePassive" -> "Torque passive". */
export function humanize(name: string): string {
  const words = name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1).toLowerCase();
}

function kindOf(p: ParameterInfo): FieldKind {
  if (p.type === 'Real') return 'real';
  if (p.type === 'Integer') return 'integer';
  if (p.type === 'Boolean') return 'boolean';
  if (getEnumeration(p.type)) return 'enum';
  return 'string';
}

const bool = (v: string) => (v.toLowerCase() === 'true' ? 'true' : 'false');

/** Valor gravado no componente (ou o padrão), como texto na unidade de exibição. */
function shown(o: ModelHolder, p: ParameterInfo, f: Omit<ParamField, 'value'>): string {
  const c = o.consts.find((x) => x.ident === p.ident);
  const raw = c?.value ?? o.parameters.find((x) => x.ident === p.ident)?.value;
  if (f.kind === 'boolean') return bool(raw ?? p.default);
  if (f.kind !== 'real') return raw ?? p.default;
  const n = raw === undefined ? undefined : parseNumber(raw);
  if (f.unit && f.quantity) {
    const si = n !== undefined && c?.unit && resolveUnit(c.unit, f.context, f.quantity) ? toSI(n, c.unit, f.context, f.quantity) : n === undefined ? p.si?.default : undefined;
    if (si !== undefined) return formatValue(fromSI(si, f.unit, f.context, f.quantity));
  }
  return n === undefined ? p.default.replace('.', ',') : formatValue(n);
}

function fieldOf(p: ParameterInfo, context: FluidContext, units: DisplayUnits): Omit<ParamField, 'value'> {
  const kind = kindOf(p);
  const base = { ident: p.ident, label: p.label || p.ident, kind, advanced: p.advanced, live: p.simParam, context };
  if (kind === 'enum') {
    const e = getEnumeration(p.type);
    return { ...base, options: (e?.members ?? []).map((m) => ({ value: m.name, label: m.label ?? humanize(m.name) })) };
  }
  const q = p.si?.quantity;
  const info = q ? quantity(q) : undefined;
  if (kind === 'real' && p.unit && q && info) {
    const chosen = units[q];
    const unit = chosen && resolveUnit(chosen, context, q) ? chosen : p.unit;
    const range = (si?: number) => (si === undefined ? undefined : Number(fromSI(si, unit, context, q).toPrecision(12)));
    const list = info.display.includes(p.unit) ? info.display : [p.unit, ...info.display];
    const modelUnit = p.modelUnit && resolveUnit(p.modelUnit, context, q) ? p.modelUnit : p.unit;
    return { ...base, unit, units: list.filter((u) => resolveUnit(u, context, q)), quantity: q, modelUnit, ...opt('min', range(p.si?.min)), ...opt('max', range(p.si?.max)) };
  }
  const min = p.min === undefined ? undefined : parseNumber(p.min);
  const max = p.max === undefined ? undefined : parseNumber(p.max);
  return { ...base, ...(kind === 'real' && p.unit ? { unit: p.unit } : {}), ...opt('min', min), ...opt('max', max) };
}

function opt<K extends string, V>(key: K, v: V | undefined): Partial<Record<K, V>> {
  return v === undefined ? {} : ({ [key]: v } as Record<K, V>);
}

/** Campos dos parâmetros da classe; todos os componentes têm de ser da mesma classe. */
export function parameterFields(objects: readonly ModelHolder[], units: DisplayUnits = {}): ParamField[] {
  const first = objects[0];
  const cls = first?.objectRef ? getClass(first.objectRef) : undefined;
  if (!first || !cls) return [];
  const context = fluidContextOf(cls.domains);
  return cls.parameters
    .filter((p) => p.ident !== EDITOR_CONFIG && !(isConfigurableCylinder(cls.id) && CYLINDER_PARAMS.has(p.ident)))
    .map((p) => {
      const f = fieldOf(p, context, units);
      const values = new Set(objects.map((o) => shown(o, p, f)));
      return values.size === 1 ? { ...f, value: [...values][0] as string } : f;
    });
}

/** Mesma unidade de exibição, outra unidade: o texto convertido. */
export function convertShown(f: ParamField, text: string, to: string): string {
  const n = parseNumber(text);
  if (n === undefined || !f.unit || !f.quantity) return text;
  return formatValue(fromSI(toSI(n, f.unit, f.context, f.quantity), to, f.context, f.quantity));
}

/** Faixa do campo na unidade dada (a do campo, se ausente). */
export function rangeIn(f: ParamField, unit = f.unit): { min?: number; max?: number } {
  const convert = (v: number | undefined) => {
    if (v === undefined || !unit || !f.unit || unit === f.unit || !f.quantity) return v;
    return Number(fromSI(toSI(v, f.unit, f.context, f.quantity), unit, f.context, f.quantity).toPrecision(12));
  };
  return { ...opt('min', convert(f.min)), ...opt('max', convert(f.max)) };
}

export type Parsed = { ok: true; value: string; unit?: string } | { ok: false; error: string };

/**
 * Valida o texto do campo (na unidade `unit`, padrão a do campo) e devolve
 * como gravar: reais com unidade na unidade do modelo (4.9).
 */
export function parseField(f: ParamField, text: string, unit = f.unit): Parsed {
  if (f.kind === 'boolean') return { ok: true, value: bool(text) };
  if (f.kind === 'string') return { ok: true, value: text };
  if (f.kind === 'enum') return f.options?.some((o) => o.value === text) ? { ok: true, value: text } : { ok: false, error: 'Escolha um valor da lista' };
  const n = parseNumber(text);
  if (n === undefined) return { ok: false, error: 'Digite um número' };
  if (f.kind === 'integer' && !Number.isInteger(n)) return { ok: false, error: 'Digite um número inteiro' };
  const { min, max } = rangeIn(f, unit);
  const eps = 1e-9 * Math.max(1, Math.abs(n));
  const u = unit ? ` ${unit}` : '';
  if (min !== undefined && n < min - eps) return { ok: false, error: `Mínimo ${formatValue(min)}${u}` };
  if (max !== undefined && n > max + eps) return { ok: false, error: `Máximo ${formatValue(max)}${u}` };
  if (f.kind === 'integer') return { ok: true, value: String(n) };
  if (!f.unit) return { ok: true, value: cleanNumber(n) };
  const target = f.modelUnit ?? f.unit;
  if (f.quantity && unit) return { ok: true, value: cleanNumber(fromSI(toSI(n, unit, f.context, f.quantity), target, f.context, f.quantity)), unit: target };
  return { ok: true, value: cleanNumber(n), unit: target };
}

/** Valor em SI na unidade de exibição do campo (8.5); sem unidade, o próprio número. */
export function siToShown(f: ParamField, si: number): number {
  return f.unit ? fromSI(si, f.unit, f.context, f.quantity) : si;
}

/** Número na unidade de exibição do campo, em SI (como a tradução lê o gravado). */
export function shownToSI(f: ParamField, n: number): number {
  return f.unit ? toSI(n, f.unit, f.context, f.quantity) : n;
}

/** Grava um parâmetro já validado em cada componente (receita de edição). */
export function writeParameter(page: Draft<CircuitPage>, idents: readonly string[], ident: string, parsed: { value: string; unit?: string }): void {
  for (const id of idents) {
    if (parsed.unit !== undefined) commands.setConst(page, id, ident, parsed.value, parsed.unit);
    else commands.setParameter(page, id, ident, parsed.value);
  }
}

/**
 * Parâmetros ligados (14.10): áreas do cilindro derivadas dos diâmetros.
 * Editar um diâmetro recalcula as áreas; editar uma área recalcula o diâmetro.
 * Recebe e devolve valores em SI por ident.
 */
export function linkedParameters(changed: string, si: Readonly<Record<string, number>>): Record<string, number> {
  const area = (d: number) => (Math.PI * d * d) / 4;
  const diameter = (a: number) => Math.sqrt((4 * Math.max(0, a)) / Math.PI);
  const { d_piston: dp, d_rod: dr, A_piston: ap, A_ring: ar } = si;
  if (dp === undefined || dr === undefined) return {};
  switch (changed) {
    case 'd_piston':
    case 'd_rod':
      return { A_piston: area(dp), A_ring: area(dp) - area(dr) };
    case 'A_piston': {
      const d = diameter(ap ?? area(dp));
      return { d_piston: d, A_ring: area(d) - area(dr) };
    }
    case 'A_ring':
      return { d_rod: diameter(area(dp) - (ar ?? 0)) };
    default:
      return {};
  }
}

/** Texto e unidade de um campo no diálogo. */
export interface FieldText {
  text: string;
  unit?: string;
}

const LINKED = ['d_piston', 'd_rod', 'A_piston', 'A_ring'];

/**
 * Os outros campos ligados (14.10) depois que o usuário mudou `changed`:
 * texto novo de cada um, na unidade em que está no diálogo.
 */
export function linkedTexts(fields: readonly ParamField[], current: Readonly<Record<string, FieldText>>, changed: string): Record<string, FieldText> {
  if (!LINKED.includes(changed)) return {};
  const byId = new Map(fields.map((f) => [f.ident, f]));
  const unitOf = (f: ParamField) => current[f.ident]?.unit ?? f.unit;
  const si: Record<string, number> = {};
  for (const id of LINKED) {
    const f = byId.get(id);
    const unit = f && unitOf(f);
    const n = parseNumber(current[id]?.text ?? f?.value ?? '');
    if (f?.quantity && unit && n !== undefined) si[id] = toSI(n, unit, f.context, f.quantity);
  }
  const out: Record<string, FieldText> = {};
  for (const [id, v] of Object.entries(linkedParameters(changed, si))) {
    const f = byId.get(id);
    const unit = f && unitOf(f);
    if (f?.quantity && unit) out[id] = { text: formatValue(fromSI(v, unit, f.context, f.quantity)), unit };
  }
  return out;
}
