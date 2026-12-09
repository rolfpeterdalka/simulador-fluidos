/**
 * Descrição, número e atributos do usuário da página e do projeto (5.12,
 * 6.1, 19.6). A descrição da página é o atributo `name` da seção
 * `properties`; o número, `page-number`. Os atributos da página ficam num
 * `<user-data>` dentro das propriedades dela; os do projeto (e de cada
 * pasta) num `<user-data>` entre as propriedades do nó. A página herda os
 * do projeto e das pastas acima dela; um atributo dela com o mesmo nome
 * sobrescreve o herdado. Modelo proposto (D99).
 */
import { attr, el, elements, isElement, type XmlAttrs, type XmlElement } from '../xml/tree.ts';
import { type DrawingFrame, type PageDivisions, setDrawingFrame, setDrawingModule, setDrawingSize, setPageDivisions } from './frame.ts';
import { applyGroupChanges, type GroupChanges } from './properties.ts';
import type { PageProperties, TreeFolder, UserAttribute } from './types.ts';

const USER_DATA = 'user-data';

/** Par nome e valor editado nos diálogos. */
export interface NamedValue {
  name: string;
  value: string;
}

function readAttributes(e: XmlElement | undefined): UserAttribute[] {
  if (!e) return [];
  return elements(e, 'attribute').map((a) => {
    const u: UserAttribute = { name: attr(a, 'name') ?? '', value: attr(a, 'value') ?? '' };
    const userIdent = attr(a, 'user-ident');
    if (userIdent !== undefined) u.userIdent = userIdent;
    const extra = a.attrs.filter(([k]) => k !== 'name' && k !== 'value' && k !== 'user-ident');
    if (extra.length) u.extra = extra;
    return u;
  });
}

/** `<user-data>` com a lista dada; mantém `user-ident` e atributos desconhecidos dos que ficam. */
function writeAttributes(old: XmlElement | undefined, list: readonly NamedValue[]): XmlElement {
  const before = new Map(readAttributes(old).map((u) => [u.name, u]));
  const attrs = list.map((a) => {
    const prev = before.get(a.name);
    const out: XmlAttrs = [];
    if (prev?.userIdent !== undefined) out.push(['user-ident', prev.userIdent]);
    out.push(['name', a.name], ['value', a.value]);
    if (prev?.extra) out.push(...prev.extra);
    return el('attribute', out);
  });
  const others = old ? old.children.filter((c) => !isElement(c) || c.name !== 'attribute') : [];
  return el(USER_DATA, old?.attrs ?? [], [...attrs, ...others]);
}

/** Lista sem linhas vazias nem nomes repetidos (fica o último). */
export function cleanAttributes(list: readonly NamedValue[]): NamedValue[] {
  const out = new Map<string, NamedValue>();
  for (const a of list) {
    const name = a.name.trim();
    if (name) out.set(name, { name, value: a.value });
  }
  return [...out.values()];
}

export function pageAttributes(props: PageProperties): UserAttribute[] {
  return readAttributes(props.groups.find((g) => g.name === USER_DATA));
}

/** Troca os atributos da página (use dentro de uma edição). */
export function setPageAttributes(props: PageProperties, list: readonly NamedValue[]): void {
  const i = props.groups.findIndex((g) => g.name === USER_DATA);
  const clean = cleanAttributes(list);
  const old = i >= 0 ? props.groups[i] : undefined;
  if (!clean.length && !(old && (old.attrs.length || old.children.some((c) => !isElement(c) || c.name !== 'attribute')))) {
    if (i >= 0) props.groups.splice(i, 1);
    return;
  }
  const next = writeAttributes(old, clean);
  if (i >= 0) props.groups[i] = next;
  else props.groups.push(next);
}

export function folderAttributes(folder: TreeFolder): UserAttribute[] {
  return readAttributes(folder.properties.find((e) => e.name === USER_DATA));
}

/** Troca os atributos do projeto ou da pasta. */
export function setFolderAttributes(folder: TreeFolder, list: readonly NamedValue[]): void {
  const i = folder.properties.findIndex((e) => e.name === USER_DATA);
  const clean = cleanAttributes(list);
  if (!clean.length) {
    if (i >= 0) folder.properties.splice(i, 1);
    return;
  }
  const next = writeAttributes(i >= 0 ? folder.properties[i] : undefined, clean);
  if (i >= 0) folder.properties[i] = next;
  else folder.properties.push(next);
}

/** Atributos herdados: do nó de fora para o de dentro, o de dentro sobrescreve pelo nome. */
export function mergeAttributes(...levels: readonly (readonly NamedValue[])[]): NamedValue[] {
  const out = new Map<string, NamedValue>();
  for (const level of levels) for (const a of level) out.set(a.name, { name: a.name, value: a.value });
  return [...out.values()];
}

const pageAttr = (props: PageProperties, name: string): string | undefined => props.attrs.find(([k]) => k === name)?.[1];

function setPageAttr(props: PageProperties, name: string, value: string | undefined): void {
  const i = props.attrs.findIndex(([k]) => k === name);
  if (value === undefined || value === '') {
    if (i >= 0) props.attrs.splice(i, 1);
  } else if (i >= 0) props.attrs[i] = [name, value];
  else props.attrs.push([name, value]);
}

/** Descrição da página (título da janela e da árvore, %PageDescription). */
export function pageDescription(props: PageProperties): string {
  return pageAttr(props, 'name') ?? '';
}

/** Número da página, texto livre (%PageNumber). */
export function pageNumber(props: PageProperties): string {
  return pageAttr(props, 'page-number') ?? '';
}

export interface PageInfo {
  description?: string;
  pageNumber?: string;
  attributes?: readonly NamedValue[];
  /** Grupos herdáveis mudados (6.1). */
  groups?: GroupChanges;
  /** Tamanho da folha, em mm (6.1). */
  size?: { width: number; height: number };
  /** Módulo M, em mm (6.1). */
  module?: number;
  /** Quadro de desenho (6.2). */
  frame?: DrawingFrame;
  /** Divisões de página (6.3). */
  divisions?: PageDivisions;
}

/** Muda descrição, número e atributos da página (use dentro de uma edição). */
export function setPageInfo(props: PageProperties, info: PageInfo): void {
  if (info.description !== undefined) setPageAttr(props, 'name', info.description.trim());
  if (info.pageNumber !== undefined) setPageAttr(props, 'page-number', info.pageNumber.trim());
  if (info.attributes) setPageAttributes(props, info.attributes);
  if (info.groups) applyGroupChanges(props.groups, info.groups);
  if (info.frame) setDrawingFrame(props, info.frame);
  if (info.size) setDrawingSize(props, info.size.width, info.size.height);
  if (info.module !== undefined && info.module > 0) setDrawingModule(props, info.module);
  if (info.divisions) setPageDivisions(props, info.divisions);
}
