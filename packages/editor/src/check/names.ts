/** Nomes de objetos, linhas e conectores nas mensagens da verificação (5.14). */
import { getClass } from '@sf/catalog';
import type { CircuitObject } from '@sf/document';
import type { LineItem, PlacedConnector, SceneItem } from '../scene.ts';
import type { CheckContext } from './types.ts';

/** Identificação dada pelo usuário; as automáticas ("?3") não contam. */
export function userDesignation(o: CircuitObject | undefined): string | undefined {
  const v = o && 'dki' in o ? o.dki?.designation?.value.trim() : undefined;
  return v && !v.startsWith('?') ? v : undefined;
}

/** A identificação, ou o ident. */
export function shortName(o: CircuitObject | undefined, ident: string): string {
  return userDesignation(o) ?? ident;
}

/** A identificação, ou o nome da classe com o ident: "Válvula 3/2 (O12)". */
export function objectName(o: CircuitObject | undefined, ident: string): string {
  const d = userDesignation(o);
  if (d) return d;
  const ref = o?.kind === 'component' || o?.kind === 'line' ? o.objectRef : undefined;
  const title = ref ? getClass(ref)?.title : undefined;
  return title ? `${title} (${ident})` : ident;
}

/** Rótulo do conector: o dado pelo usuário (5.6), o do catálogo ou o nome no modelo. */
export function connectorName(o: CircuitObject | undefined, k: PlacedConnector): string {
  if (k.label?.text) return k.label.text;
  const ref = o?.kind === 'component' ? o.objectRef : undefined;
  return (ref ? getClass(ref)?.connectors.find((c) => c.ident === k.name)?.label : undefined) || k.name;
}

/** Ponta de linha: "1V1.2" num conector, o ident numa derivação. */
function endName(ctx: CheckContext, key: string): string {
  const e = ctx.scene.ends.get(key);
  if (!e) return key;
  if (e.junction) return e.object;
  const c = ctx.scene.components.get(e.object);
  const k = c?.connectors.find((x) => `${c.ident}.${x.key}` === key);
  return `${shortName(c?.object, e.object)}.${k ? connectorName(c?.object, k) : key.slice(e.object.length + 1)}`;
}

/** "linha L3" (identificação do objeto `<line>`) ou "linha 1V1.2–1A1.A". */
export function lineName(ctx: CheckContext, line: LineItem): string {
  const ref = line.object.lineRef;
  const doc = ref ? ctx.page.objects.find((o) => o.kind === 'line' && o.ident === ref) : undefined;
  const d = userDesignation(doc);
  return d ? `linha ${d}` : `linha ${endName(ctx, line.ends[0])}–${endName(ctx, line.ends[1])}`;
}

/** Nome de qualquer item da cena. */
export function itemName(ctx: CheckContext, item: SceneItem): string {
  switch (item.kind) {
    case 'line':
      return lineName(ctx, item);
    case 'junction':
      return `derivação ${item.ident}`;
    case 'instrument':
      return `instrumento ${item.ident}`;
    case 'diagram':
      return `diagrama ${item.ident}`;
    case 'text':
      return `texto ${item.ident}`;
    case 'group':
      return userDesignation(item.object) ?? `grupo ${item.ident}`;
    case 'component':
      return item.graphic ? `elemento gráfico ${item.ident}` : objectName(item.object, item.ident);
  }
}

/** "a", "a e b", "a, b e c". */
export function listing(names: readonly string[]): string {
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}
