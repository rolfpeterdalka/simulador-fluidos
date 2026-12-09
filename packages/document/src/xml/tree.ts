/**
 * Árvore XML mínima e sem perdas: guarda a ordem dos atributos e dos filhos.
 * É usada para tudo o que o modelo tipado não conhece (19.7, regra 2).
 */

export type XmlAttrs = [name: string, value: string][];

export interface XmlElement {
  name: string;
  attrs: XmlAttrs;
  children: XmlNode[];
}

export interface XmlText {
  text: string;
}

export type XmlNode = XmlElement | XmlText;

export function isElement(n: XmlNode): n is XmlElement {
  return (n as XmlElement).name !== undefined;
}

export function el(name: string, attrs: XmlAttrs = [], children: XmlNode[] = []): XmlElement {
  return { name, attrs, children };
}

export function attr(e: XmlElement, name: string): string | undefined {
  for (const [k, v] of e.attrs) if (k === name) return v;
  return undefined;
}

export function setAttr(e: XmlElement, name: string, value: string | undefined): void {
  const i = e.attrs.findIndex(([k]) => k === name);
  if (value === undefined) {
    if (i >= 0) e.attrs.splice(i, 1);
  } else if (i >= 0) {
    e.attrs[i] = [name, value];
  } else {
    e.attrs.push([name, value]);
  }
}

export function elements(e: XmlElement, name?: string): XmlElement[] {
  const out: XmlElement[] = [];
  for (const c of e.children) if (isElement(c) && (name === undefined || c.name === name)) out.push(c);
  return out;
}

export function firstElement(e: XmlElement, name: string): XmlElement | undefined {
  for (const c of e.children) if (isElement(c) && c.name === name) return c;
  return undefined;
}

/** Texto direto do elemento (concatenação dos nós de texto filhos). */
export function textOf(e: XmlElement): string {
  let s = '';
  for (const c of e.children) if (!isElement(c)) s += c.text;
  return s;
}

/**
 * Separa os atributos conhecidos dos desconhecidos. Devolve um leitor dos
 * conhecidos e a lista dos que sobraram, na ordem original.
 */
export function splitAttrs(
  e: XmlElement,
  known: readonly string[],
): { get: (name: string) => string | undefined; rest: XmlAttrs } {
  const set = new Set(known);
  const map = new Map<string, string>();
  const rest: XmlAttrs = [];
  for (const [k, v] of e.attrs) {
    if (set.has(k)) map.set(k, v);
    else rest.push([k, v]);
  }
  return { get: (name) => map.get(name), rest };
}
