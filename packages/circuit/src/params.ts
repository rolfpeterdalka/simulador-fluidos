/**
 * Parâmetros de um objeto com modelo (componente ou linha) para o núcleo
 * (8.2, passo 6): reais em SI pela unidade gravada (4.9), booleanos 0 ou 1,
 * enumerações pelo valor do membro; textos vão às opções e a configuração
 * dos editores de 5.7 (`editor-config`, D91) vai em `config`. Os não
 * gravados ficam com o padrão do núcleo, que é o do Anexo A. Fora da faixa,
 * o valor é corrigido para o limite, com aviso, a menos que a faixa seja
 * ignorada.
 */
import { fluidContextOf, getClass, getEnumeration, type ParameterInfo } from '@sf/catalog';
import type { ComponentFailure, ComponentObject } from '@sf/document';
import { type FluidContext, resolveUnit, toSI } from '@sf/units';

/** Parâmetro com o JSON da configuração dos editores de 5.7 (D91). */
export const EDITOR_CONFIG = 'editor-config';

/** O que tem parâmetros: componente ou objeto `<line>`. */
export type ModelObject = Pick<ComponentObject, 'objectRef' | 'parameters' | 'consts'>;

/** Parâmetro fora da faixa, corrigido para o limite (valores em SI). */
export interface Correction {
  /** Ident do objeto na página. */
  object: string;
  param: string;
  label: string;
  value: number;
  corrected: number;
}

export interface ModelValues {
  params: Record<string, number>;
  options: Record<string, string>;
  config?: unknown;
  corrections: Correction[];
  /** Parâmetros gravados que não se puderam ler (número inválido, unidade desconhecida). */
  invalid: string[];
}

const isNumber = (text: string) => /^\s*[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?\s*$/.test(text);

/** Faixa em SI, quando o Anexo A dá uma. */
function rangeOf(p: ParameterInfo): { min?: number; max?: number } {
  if (p.si) return { ...(p.si.min !== undefined ? { min: p.si.min } : {}), ...(p.si.max !== undefined ? { max: p.si.max } : {}) };
  const num = (t?: string) => (t !== undefined && isNumber(t) ? Number(t) : undefined);
  const min = num(p.min);
  const max = num(p.max);
  return { ...(min !== undefined ? { min } : {}), ...(max !== undefined ? { max } : {}) };
}

/** Texto gravado de um parâmetro sem unidade: número, ou undefined se não se aplica. */
function plainNumber(p: ParameterInfo | undefined, raw: string): number | undefined {
  if (p?.type === 'Boolean') return raw.trim().toLowerCase() === 'true' ? 1 : 0;
  // Valor hexadecimal (chave hexadecimal): texto em base 16, D122.
  if (p?.type === 'HexValue') return /^[0-9a-f]{1,8}$/i.test(raw.trim()) ? Number.parseInt(raw.trim(), 16) : undefined;
  const members = p ? getEnumeration(p.type)?.members : undefined;
  if (members) {
    const m = members.find((x) => x.name === raw);
    if (m && isNumber(m.value)) return Number(m.value);
  }
  return isNumber(raw) ? Number(raw) : undefined;
}

/**
 * Falha de um objeto (11.1): `error_mode` com o índice do modelo de falha
 * e os parâmetros de falha em SI pela unidade gravada. Índice fora da lista
 * da classe (ou 0) não entra; ilegíveis vão para `invalid`.
 */
export function failureValues(ident: string, classId: string | undefined, f: ComponentFailure): { params: Record<string, number>; invalid: string[] } {
  const cls = classId ? getClass(classId) : undefined;
  const out: { params: Record<string, number>; invalid: string[] } = { params: {}, invalid: [] };
  if (f.failureCase === 0) return out;
  if (!cls?.failureModes.some((m) => m.index === f.failureCase && m.index > 0)) {
    out.invalid.push(`${ident}.error_mode`);
    return out;
  }
  out.params[ERROR_MODE] = f.failureCase;
  const context: FluidContext = fluidContextOf(cls.domains);
  const info = new Map(cls.failureParameters.map((p) => [p.ident, p]));
  for (const c of f.consts) {
    const q = info.get(c.ident)?.si?.quantity;
    if (!isNumber(c.value) || (c.unit && !resolveUnit(c.unit, context, q))) {
      out.invalid.push(`${ident}.${c.ident}`);
      continue;
    }
    const n = Number(c.value);
    out.params[c.ident] = c.unit ? toSI(n, c.unit, context, q) : n;
  }
  return out;
}

/** Parâmetro do núcleo com o índice da falha (11.1). */
export const ERROR_MODE = 'error_mode';

/** Valores do modelo do objeto `ident`. */
export function modelValues(ident: string, o: ModelObject, ignoreRange = false): ModelValues {
  const cls = o.objectRef ? getClass(o.objectRef) : undefined;
  const context: FluidContext = cls ? fluidContextOf(cls.domains) : 'none';
  const info = new Map((cls?.parameters ?? []).map((p) => [p.ident, p]));
  const out: ModelValues = { params: {}, options: {}, corrections: [], invalid: [] };
  const put = (name: string, value: number, p: ParameterInfo | undefined) => {
    const { min, max } = p && p.type !== 'Boolean' ? rangeOf(p) : {};
    const clamped = Math.min(max ?? Infinity, Math.max(min ?? -Infinity, value));
    if (clamped !== value && !ignoreRange) {
      out.corrections.push({ object: ident, param: name, label: p?.label || name, value, corrected: clamped });
      out.params[name] = clamped;
    } else out.params[name] = value;
  };

  for (const c of o.consts) {
    const p = info.get(c.ident);
    const q = p?.si?.quantity;
    if (!isNumber(c.value) || (c.unit && !resolveUnit(c.unit, context, q))) {
      out.invalid.push(`${ident}.${c.ident}`);
      continue;
    }
    const n = Number(c.value);
    put(c.ident, c.unit ? toSI(n, c.unit, context, q) : n, p);
  }
  for (const v of o.parameters) {
    if (v.ident === EDITOR_CONFIG) {
      try {
        out.config = JSON.parse(v.value) as unknown;
      } catch {
        out.invalid.push(`${ident}.${v.ident}`);
      }
      continue;
    }
    const p = info.get(v.ident);
    // Vazio com o padrão do Anexo A vazio (CH2-ref do osciloscópio) é "sem valor", não ilegível.
    if (p?.type === 'String' || (p && v.value.trim() === '' && p.default.trim() === '')) {
      out.options[v.ident] = v.value;
      continue;
    }
    const n = plainNumber(p, v.value);
    if (n !== undefined) put(v.ident, n, p);
    else if (p) out.invalid.push(`${ident}.${v.ident}`);
    else out.options[v.ident] = v.value;
  }
  return out;
}
