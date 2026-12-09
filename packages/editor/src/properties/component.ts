/**
 * Diálogo de propriedades de componentes (5.12): os campos das abas Geral,
 * Dados de catálogo, Atributos do usuário e Desenho, para um ou vários
 * componentes. Campo `undefined` está indeterminado (os componentes diferem)
 * e só muda se o usuário alterar. As mudanças viram uma única edição.
 */
import { getClass, INTERRUPTION, TERMINAL } from '@sf/catalog';
import { type CircuitObject, type CircuitPage, commands, type ComponentObject, DEFAULT_LAYER, findObject, type GroupObject, walkObjects } from '@sf/document';
import type { Draft } from 'immer';
import { EDITOR_CONFIG } from '../editor-config.ts';
import { writeParameter } from './params.ts';

/** Fabricante: chave de tradução de 19.3. */
export const SUPPLIER_ATTR = '~DKISupplier';
/** Número de peça: nome escolhido aqui, no mesmo padrão (D93). */
export const PART_NUMBER_ATTR = '~DKIPartNumber';

const CATALOG_ATTRS = new Set([SUPPLIER_ATTR, PART_NUMBER_ATTR]);
/**
 * Atributos que a aba Atributos do usuário não mostra nem apaga: os de
 * catálogo (aba própria) e os reservados do programa, com "@" (`@tabela`,
 * `@opc`).
 */
export const isCatalogAttribute = (name: string): boolean => CATALOG_ATTRS.has(name) || name.startsWith('@');

/** Objeto com documentação própria: componente ou objeto macro (5.9, D97). */
export type DocumentedObject = ComponentObject | (GroupObject & { macro: true });

export const isDocumented = (o: CircuitObject | undefined): o is DocumentedObject => o?.kind === 'component' || (o?.kind === 'group' && o.macro === true);

/** Título da classe mostrado no diálogo de um objeto macro. */
export const MACRO_TITLE = 'Objeto macro';

export interface Attribute {
  name: string;
  value: string;
}

export interface ComponentFields {
  count: number;
  /** Classe comum a todos (a aba Parâmetros só existe com ela). */
  classId?: string;
  classTitle?: string;
  /** Identificação: só com um componente. */
  designation?: string;
  designationShown?: boolean;
  description?: string;
  partsList?: boolean;
  layer?: string;
  partNumber?: string;
  type?: string;
  supplier?: string;
  /** Atributos do usuário (sem os de catálogo): só com um componente. */
  attributes?: readonly Attribute[];
  /** Propriedades de desenho (5.8): rotação em graus; escala negativa espelha. */
  rotation?: number;
  scaleX?: number;
  scaleY?: number;
}

/** O valor comum a todos, ou undefined se diferem. */
function common<T>(objects: readonly DocumentedObject[], get: (o: DocumentedObject) => T): T | undefined {
  const first = objects[0];
  if (!first) return undefined;
  const v = get(first);
  return objects.every((o) => get(o) === v) ? v : undefined;
}

const attribute = (o: DocumentedObject, name: string) => (o.userData ?? []).find((a) => a.name === name)?.value ?? '';

/** A caixa de texto que exibe a identificação existe na página. */
export function designationShown(page: CircuitPage, o: DocumentedObject): boolean {
  const ref = o.dki?.designation?.displayRef;
  return ref !== undefined && findObject(page.objects, ref)?.kind === 'text-box';
}

export function componentFields(page: CircuitPage, objects: readonly DocumentedObject[]): ComponentFields {
  const single = objects.length === 1 ? objects[0] : undefined;
  const classId = common(objects, (o) => (o.kind === 'component' ? (o.objectRef ?? '') : ''));
  const cls = classId ? getClass(classId) : undefined;
  const fields: ComponentFields = { count: objects.length };
  const set = <K extends keyof ComponentFields>(key: K, v: ComponentFields[K] | undefined) => {
    if (v !== undefined) fields[key] = v;
  };
  set('classId', classId || undefined);
  set('classTitle', cls?.title ?? (objects.every((o) => o.kind === 'group') ? MACRO_TITLE : undefined));
  set('designation', single?.dki?.designation?.value ?? (single ? '' : undefined));
  set('designationShown', common(objects, (o) => designationShown(page, o)));
  set('description', common(objects, (o) => o.dki?.description ?? ''));
  set('partsList', common(objects, (o) => o.partsList !== false));
  set('layer', common(objects, (o) => o.layerRef ?? DEFAULT_LAYER));
  set('partNumber', common(objects, (o) => attribute(o, PART_NUMBER_ATTR)));
  set('type', common(objects, (o) => o.classificationType ?? ''));
  set('supplier', common(objects, (o) => attribute(o, SUPPLIER_ATTR)));
  if (single) fields.attributes = (single.userData ?? []).filter((a) => !isCatalogAttribute(a.name)).map((a) => ({ name: a.name, value: a.value }));
  set('rotation', common(objects, (o) => o.rotation ?? 0));
  set('scaleX', common(objects, (o) => o.scaleX ?? 1));
  set('scaleY', common(objects, (o) => o.scaleY ?? 1));
  return fields;
}

/** O que o usuário mudou no diálogo; o resto fica como está em cada componente. */
export interface ComponentChanges {
  designation?: string;
  designationShown?: boolean;
  description?: string;
  partsList?: boolean;
  layer?: string;
  partNumber?: string;
  type?: string;
  supplier?: string;
  attributes?: readonly Attribute[];
  /** Pose nova (5.8), gravada pelo editor com as linhas presas traçadas de novo. */
  rotation?: number;
  scaleX?: number;
  scaleY?: number;
  /** Parâmetros já validados (`parseField`), por ident. */
  params?: ReadonlyMap<string, { value: string; unit?: string }>;
  /** Configuração dos editores de 5.7 (válvula, cilindro), gravada como JSON (D91). */
  config?: unknown;
}

export const hasChanges = (c: ComponentChanges): boolean => Object.values(c).some((v) => v !== undefined && !(v instanceof Map && v.size === 0));

/**
 * Grava as mudanças em cada componente. Mostrar e esconder a identificação
 * (caixas de texto) fica com o editor, que sabe onde pôr a caixa.
 */
export function writeComponentChanges(page: Draft<CircuitPage>, idents: readonly string[], c: ComponentChanges): void {
  for (const id of idents) {
    if (c.designation !== undefined) commands.setDesignation(page, id, c.designation, c.designation.startsWith('?'));
    if (c.description !== undefined) commands.setDescription(page, id, c.description);
    if (c.partsList !== undefined) commands.setPartsList(page, id, c.partsList);
    if (c.layer !== undefined) commands.setLayer(page, id, c.layer);
    if (c.partNumber !== undefined) commands.setUserAttribute(page, id, PART_NUMBER_ATTR, c.partNumber);
    if (c.type !== undefined) commands.setClassificationType(page, id, c.type);
    if (c.supplier !== undefined) commands.setUserAttribute(page, id, SUPPLIER_ATTR, c.supplier);
    if (c.attributes !== undefined) commands.setUserAttributes(page, id, c.attributes, isCatalogAttribute);
  }
  for (const [ident, parsed] of c.params ?? []) writeParameter(page, idents, ident, parsed);
  if (c.config !== undefined) for (const id of idents) commands.setParameter(page, id, EDITOR_CONFIG, JSON.stringify(c.config));
}

/**
 * Outro componente da página já tem a identificação (aviso de 3.6); as
 * automáticas não contam, nem interrupções e bornes, que repetem a
 * identificação de propósito (pares e réguas, 6.4, 6.6).
 */
export function designationTaken(page: CircuitPage, ident: string, value: string): boolean {
  if (!value || value.startsWith('?')) return false;
  const shared = (o: CircuitObject) => o.kind === 'component' && (o.objectRef === INTERRUPTION || o.objectRef === TERMINAL);
  const self = findObject(page.objects, ident);
  if (self && shared(self)) return false;
  for (const o of walkObjects(page.objects)) if (isDocumented(o) && !shared(o) && o.ident !== ident && o.dki?.designation?.value === value) return true;
  return false;
}
