/**
 * Arquivos em disco (Node/Electron): gravação atômica com verificação
 * opcional e cópia de segurança (19.7 regra 1, 4.8).
 */
import { readFile } from 'node:fs/promises';
import { type AtomicWriteOptions, writeFileAtomic } from './atomic.ts';
import { loadDocument, savePage, saveTree, type LoadOptions, type LoadedDocument, type SaveOptions } from '../format/files.ts';
import type { CircuitPage, CircuitTree } from '../model/types.ts';

export { type AtomicWriteOptions, writeFileAtomic } from './atomic.ts';

export interface SaveFileOptions extends SaveOptions {
  /** Reler e interpretar o arquivo antes de substituir o anterior. */
  verify?: boolean;
  backup?: boolean;
}

function atomic(opts: SaveFileOptions): AtomicWriteOptions {
  return {
    ...(opts.verify ? { verify: (b: Uint8Array) => void loadDocument(b, { isKnownClass: null }) } : {}),
    ...(opts.backup ? { backup: true } : {}),
  };
}

export async function savePageFile(path: string, page: CircuitPage, opts: SaveFileOptions = {}): Promise<void> {
  await writeFileAtomic(path, savePage(page, opts), atomic(opts));
}

export async function saveTreeFile(path: string, tree: CircuitTree, opts: SaveFileOptions = {}): Promise<void> {
  await writeFileAtomic(path, saveTree(tree, opts), atomic(opts));
}

export async function loadFile(path: string, opts: LoadOptions = {}): Promise<LoadedDocument> {
  return loadDocument(new Uint8Array(await readFile(path)), opts);
}
