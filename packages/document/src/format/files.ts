/**
 * Entrada e saída de documentos: bytes (GZIP ou não) <-> modelo. Não depende
 * de sistema de arquivos; a gravação atômica fica em node/.
 */
import { getClass } from '@sf/catalog';
import { walkPages } from '../model/tree.ts';
import type { CircuitPage, CircuitTree, CircuitTreeKind, LoadWarning } from '../model/types.ts';
import { parseXml } from '../xml/parse.ts';
import { writeXml } from '../xml/write.ts';
import type { XmlElement } from '../xml/tree.ts';
import { decodeFileBytes, encodeFileBytes } from './bytes.ts';
import { unitWarnings } from './checks.ts';
import { COORDINATE_COMMENT, FORMAT } from './names.ts';
import type { ReadContext } from './objects-read.ts';
import { FormatError, pageOrigin, readPageElement } from './page-read.ts';
import { writePageElement } from './page-write.ts';
import { readTreeElement, treeKindOf } from './tree-read.ts';
import { writeTreeElement } from './tree-write.ts';

export interface LoadOptions {
  /** Classes conhecidas; padrão: o catálogo. `null` desliga o aviso. */
  isKnownClass?: ((classId: string) => boolean) | null;
  /** Tipo de árvore esperado (pela extensão), para raízes da referência. */
  treeKind?: CircuitTreeKind;
}

export interface SaveOptions {
  /** Compactar com GZIP (padrão ligado, 4.8). */
  compress?: boolean;
  /** Gravar a página como arquivo de quadro de desenho (6.2). */
  asFrame?: boolean;
}

export type LoadedDocument =
  | { kind: 'page'; page: CircuitPage; warnings: LoadWarning[] }
  | { kind: 'tree'; tree: CircuitTree; warnings: LoadWarning[] };

const knownInCatalog = (id: string) => getClass(id) !== undefined;

function context(opts: LoadOptions): ReadContext {
  const isKnownClass = opts.isKnownClass === undefined ? knownInCatalog : (opts.isKnownClass ?? undefined);
  return isKnownClass ? { warnings: [], isKnownClass } : { warnings: [] };
}

function rootOf(input: Uint8Array | string): XmlElement {
  return parseXml(typeof input === 'string' ? input : decodeFileBytes(input));
}

/** Lê página, projeto, modelo ou biblioteca, decidindo pela raiz. */
export function loadDocument(input: Uint8Array | string, opts: LoadOptions = {}): LoadedDocument {
  const root = rootOf(input);
  const ctx = context(opts);
  if (pageOrigin(root)) {
    const page = readPageElement(root, ctx);
    return { kind: 'page', page, warnings: [...ctx.warnings, ...unitWarnings(page)] };
  }
  if (treeKindOf(root, opts.treeKind)) {
    const tree = readTreeElement(root, ctx, opts.treeKind);
    const warnings = ctx.warnings;
    for (const p of walkPages(tree.root)) {
      for (const w of unitWarnings(p.page)) warnings.push({ ...w, message: `${p.name}: ${w.message}` });
    }
    return { kind: 'tree', tree, warnings };
  }
  throw new FormatError(`arquivo não reconhecido (raiz <${root.name}>)`);
}

export function loadPage(input: Uint8Array | string, opts: LoadOptions = {}): { page: CircuitPage; warnings: LoadWarning[] } {
  const d = loadDocument(input, opts);
  if (d.kind !== 'page') throw new FormatError('o arquivo é um projeto ou biblioteca, não uma página');
  return d;
}

export function loadTree(input: Uint8Array | string, opts: LoadOptions = {}): { tree: CircuitTree; warnings: LoadWarning[] } {
  const d = loadDocument(input, opts);
  if (d.kind !== 'tree') throw new FormatError('o arquivo é uma página, não um projeto ou biblioteca');
  return d;
}

export function pageToXml(page: CircuitPage, asFrame = false): string {
  return writeXml(writePageElement(page, asFrame ? FORMAT.roots.frame : FORMAT.roots.page), { comment: COORDINATE_COMMENT });
}

export function treeToXml(tree: CircuitTree): string {
  return writeXml(writeTreeElement(tree), { comment: COORDINATE_COMMENT });
}

export function savePage(page: CircuitPage, opts: SaveOptions = {}): Uint8Array {
  return encodeFileBytes(pageToXml(page, opts.asFrame), opts.compress ?? true);
}

export function saveTree(tree: CircuitTree, opts: SaveOptions = {}): Uint8Array {
  return encodeFileBytes(treeToXml(tree), opts.compress ?? true);
}
