/**
 * Consultas ao catálogo de classes (catalog/classes.json, gerado do Anexo A).
 */
import data from '../../../catalog/classes.json' with { type: 'json' };
import ownIdsFile from '../../../catalog/own-ids.json' with { type: 'json' };
import { DOC_CLASSES, DOC_ENUMERATIONS } from './doc-classes.ts';
import type { CatalogFile, ClassInfo, EnumerationInfo, ParameterInfo } from './types.ts';

export type * from './types.ts';
export { fluidContextOf } from './context.ts';
export { CABLE, DOC_CLASSES, DOC_ENUMERATIONS, DOC_GROUP, INTERRUPTION, isDocClass, TERMINAL } from './doc-classes.ts';

const catalog = data as unknown as CatalogFile;

const byId = new Map<string, ClassInfo[]>();
for (const c of catalog.classes) {
  const list = byId.get(c.id) ?? [];
  list.push(c);
  byId.set(c.id, list);
}
// Classes próprias de documentação (D143): achadas pelo id, fora de `allEntries` (que é o Anexo A).
const docById = new Map<string, ClassInfo[]>(DOC_CLASSES.map((c) => [c.id, [c]]));
const enums = new Map<string, EnumerationInfo>([...catalog.enumerations, ...DOC_ENUMERATIONS].map((e) => [e.name, e]));

/** Classes com "…" no id, com a expressão que reconhece o id completo num arquivo. */
const masked: { pattern: RegExp; id: string }[] = [...byId.keys()]
  .filter((id) => id.includes('…'))
  .map((id) => ({
    id,
    pattern: new RegExp(
      '^' +
        id
          .split('…')
          .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
          .join('.+') +
        '$',
    ),
  }));

/** Nome próprio de cada entrada mascarada (catalog/own-ids.json) e o caminho inverso. */
const ownIdOfEntry = new Map<ClassInfo, string>();
const entryOfOwnId = new Map<string, ClassInfo>();
for (const [id, names] of Object.entries((ownIdsFile as { ids: Record<string, string[]> }).ids)) {
  (byId.get(id) ?? []).forEach((entry, i) => {
    const own = names[i];
    if (own === undefined) return;
    ownIdOfEntry.set(entry, own);
    entryOfOwnId.set(own, entry);
  });
}

/**
 * Id gravado em `object-ref` ao criar um componente: o do Anexo A, ou o nome
 * próprio quando o do Anexo A está mascarado.
 */
export function fileIdOf(entry: ClassInfo): string {
  return ownIdOfEntry.get(entry) ?? entry.id;
}

export function catalogInfo(): { source: string; sourceVersion: string; entries: number; classes: number } {
  return {
    source: catalog.source,
    sourceVersion: catalog.sourceVersion,
    entries: catalog.classes.length,
    classes: byId.size,
  };
}

/** Todas as entradas (inclui variantes). */
export function allEntries(): readonly ClassInfo[] {
  return catalog.classes;
}

/** Ids distintos. */
export function allClassIds(): string[] {
  return [...byId.keys()];
}

/**
 * Entrada principal (variante 0) de uma classe. Aceita também o nome próprio
 * de uma classe mascarada (fileIdOf) e o id completo lido de um arquivo da
 * referência, reconhecido pelas partes visíveis do id mascarado.
 */
export function getClass(id: string): ClassInfo | undefined {
  return getVariants(id)[0];
}

/** Todas as variantes de uma classe (mesmo id, outros símbolos ou padrões). */
export function getVariants(id: string): readonly ClassInfo[] {
  const exact = byId.get(id) ?? docById.get(id);
  if (exact) return exact;
  const own = entryOfOwnId.get(id);
  if (own) return [own];
  const m = masked.find((x) => x.pattern.test(id));
  return m ? (byId.get(m.id) ?? []) : [];
}

/** Id do catálogo que corresponde a um id lido de arquivo (o próprio, o nome próprio ou o mascarado). */
export function catalogIdFor(id: string): string | undefined {
  if (byId.has(id) || docById.has(id)) return id;
  const own = entryOfOwnId.get(id);
  if (own) return own.id;
  return masked.find((x) => x.pattern.test(id))?.id;
}

/**
 * Classe do núcleo e dos símbolos para o `object-ref` de um componente
 * (D129): o id do catálogo, com os mascarados como o núcleo os registra
 * ("…"), e o índice da variante quando o id é o nome próprio de uma
 * variante (os blocos de segurança A e B).
 */
export function modelClassOf(id: string): { classId: string; variant: number } {
  const own = entryOfOwnId.get(id);
  if (own) return { classId: own.id, variant: own.variant };
  return { classId: catalogIdFor(id) ?? id, variant: 0 };
}

export function getParameter(classId: string, ident: string): ParameterInfo | undefined {
  return getClass(classId)?.parameters.find((p) => p.ident === ident);
}

/** Valores padrão (texto, na unidade de tela) de todos os parâmetros de uma classe. */
export function defaultParameters(classId: string): Map<string, string> {
  return new Map((getClass(classId)?.parameters ?? []).map((p) => [p.ident, p.default]));
}

export function getEnumeration(name: string): EnumerationInfo | undefined {
  return enums.get(name);
}

/** Tipos de parâmetro que não são enumerações. */
export const BASIC_TYPES: ReadonlySet<string> = new Set(['Real', 'Integer', 'Boolean', 'String']);
