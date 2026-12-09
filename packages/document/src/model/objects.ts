/** Percurso e busca de objetos (inclusive dentro de grupos). */
import { attr } from '../xml/tree.ts';
import type { CircuitObject } from './types.ts';

export function* walkObjects(objects: readonly CircuitObject[]): Generator<CircuitObject> {
  for (const o of objects) {
    yield o;
    if (o.kind === 'group') yield* walkObjects(o.children);
  }
}

/** Ident do objeto; uma ligação sem ident recebe o habitual con1 + "_" + con2 (19.3). */
export function identOf(o: CircuitObject): string | undefined {
  if (o.kind === 'raw') return attr(o.element, 'ident');
  if (o.kind === 'connect') return o.ident ?? connectIdent(o.con1, o.con2);
  return o.ident;
}

export function connectIdent(con1: string, con2: string): string {
  return `${con1}_${con2}`;
}

export function findObject(objects: readonly CircuitObject[], ident: string): CircuitObject | undefined {
  for (const o of walkObjects(objects)) if (identOf(o) === ident) return o;
  return undefined;
}

/** Objeto de uma extremidade de ligação ("O15.A" -> "O15", "J3.1" -> "J3"). */
export function endpointObject(endpoint: string): string {
  const i = endpoint.indexOf('.');
  return i < 0 ? endpoint : endpoint.slice(0, i);
}

/**
 * Posição em `bindings` da ligação do conector `key`: o nome, ou nome#n na
 * n-ésima ocorrência de um nome repetido (D89); -1 se não houver.
 */
export function bindingIndex(bindings: readonly { ident: string }[], key: string): number {
  const [name, nth] = key.split('#');
  let skip = nth ? Number(nth) - 1 : 0;
  for (let i = 0; i < bindings.length; i++) {
    if ((bindings[i] as { ident: string }).ident !== name) continue;
    if (skip-- === 0) return i;
  }
  return -1;
}
