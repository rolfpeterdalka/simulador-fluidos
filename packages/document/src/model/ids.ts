/** Identificadores: file-id da página (19.2) e idents de objetos (19.3). */
import { identOf, walkObjects } from './objects.ts';
import type { CircuitObject } from './types.ts';

/** 24 dígitos hexadecimais, sorteados. */
export function newFileId(): string {
  const bytes = new Uint8Array(12);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Próximo ident livre com o prefixo dado ("O" objetos, "J" derivações). */
export function nextIdent(objects: readonly CircuitObject[], prefix: string): string {
  let max = 0;
  for (const o of walkObjects(objects)) {
    const id = identOf(o);
    if (id?.startsWith(prefix)) {
      const n = Number(id.slice(prefix.length));
      if (Number.isInteger(n) && n > max) max = n;
    }
  }
  return `${prefix}${max + 1}`;
}

/** Próxima identificação automática: "?" seguido de número (3.6). */
export function nextAutoDesignation(objects: readonly CircuitObject[]): string {
  let max = 0;
  for (const o of walkObjects(objects)) {
    const m = o.kind === 'component' || (o.kind === 'group' && o.macro) ? /^\?(\d+)$/.exec(o.dki?.designation?.value ?? '') : null;
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `?${max + 1}`;
}

export const OBJECT_PREFIX = 'O';
export const JUNCTION_PREFIX = 'J';
