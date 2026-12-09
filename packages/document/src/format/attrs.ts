import type { XmlAttrs, XmlElement } from '../xml/tree.ts';
import { formatBool, formatNumber, parseBool, parseNumber } from './values.ts';

/**
 * Lê os atributos conhecidos de um elemento e devolve os demais, na ordem
 * original, para serem gravados de volta. Um atributo conhecido opcional com
 * valor ilegível também volta como estava.
 */
export class AttrReader {
  private readonly values = new Map<string, string>();
  private readonly order: XmlAttrs;
  private readonly known: Set<string>;
  private readonly returned = new Set<string>();

  constructor(e: XmlElement, known: readonly string[]) {
    this.known = new Set(known);
    this.order = e.attrs;
    for (const [k, v] of e.attrs) if (this.known.has(k) && !this.values.has(k)) this.values.set(k, v);
  }

  str(name: string): string | undefined {
    return this.values.get(name);
  }

  /** Número obrigatório; ausente ou ilegível vale `fallback`. */
  num(name: string, fallback = 0): number {
    return parseNumber(this.values.get(name)) ?? fallback;
  }

  optNum(name: string): number | undefined {
    const raw = this.values.get(name);
    if (raw === undefined) return undefined;
    const v = parseNumber(raw);
    if (v === undefined) this.returned.add(name);
    return v;
  }

  optBool(name: string): boolean | undefined {
    const raw = this.values.get(name);
    if (raw === undefined) return undefined;
    const v = parseBool(raw);
    if (v === undefined) this.returned.add(name);
    return v;
  }

  /** Atributos desconhecidos, repetidos ou ilegíveis, na ordem original. */
  extra(): XmlAttrs {
    const seen = new Set<string>();
    const out: XmlAttrs = [];
    for (const [k, v] of this.order) {
      const firstKnown = this.known.has(k) && !seen.has(k);
      seen.add(k);
      if (!firstKnown || this.returned.has(k)) out.push([k, v]);
    }
    return out;
  }
}

/** Monta a lista de atributos na ordem de gravação, omitindo os ausentes. */
export class AttrWriter {
  readonly attrs: XmlAttrs = [];

  str(name: string, v: string | undefined): this {
    if (v !== undefined) this.attrs.push([name, v]);
    return this;
  }

  num(name: string, v: number | undefined): this {
    if (v !== undefined) this.attrs.push([name, formatNumber(v)]);
    return this;
  }

  bool(name: string, v: boolean | undefined): this {
    if (v !== undefined) this.attrs.push([name, formatBool(v)]);
    return this;
  }

  extra(extra: XmlAttrs | undefined): this {
    if (extra) for (const [k, v] of extra) if (!this.attrs.some(([n]) => n === k)) this.attrs.push([k, v]);
    return this;
  }
}

/** Atribui só valores definidos (mantém objetos comparáveis campo a campo). */
export function setDefined<T extends object, K extends keyof T>(obj: T, key: K, value: T[K] | undefined): void {
  if (value !== undefined) obj[key] = value;
}
