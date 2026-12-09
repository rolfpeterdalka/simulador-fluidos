/**
 * Árvore do projeto (4.4, 19.6): criar, achar, inserir, remover, mover,
 * renumerar e dar nome aos arquivos das páginas. As funções mudam a árvore
 * no lugar; quem chama avisa a interface.
 *
 * Um item é achado pelo caminho (índices a partir da raiz); a raiz é o nó do
 * projeto, com as propriedades herdáveis logo abaixo dele (19.6).
 */
import { FORMAT } from '../format/names.ts';
import { el, type XmlElement } from '../xml/tree.ts';
import { pageDescription, setPageInfo } from './attributes.ts';
import { createPage } from './page.ts';
import type { CircuitPage, CircuitTree, TreeFolder, TreeItem, TreePage } from './types.ts';

/** Índices desde a raiz; `[]` é o próprio nó do projeto. */
export type TreePath = readonly number[];

/** Propriedades herdáveis do nó de um projeto novo (19.6), com os padrões de 19.2. */
function projectProperties(): XmlElement[] {
  return [
    el('basic-length', [
      ['M', '1.5'],
      ['unit', 'mm'],
    ]),
    el('designation-format-strings', [
      ['fluidic', '[%IN%-][%CT%][%CM%][:%CN%]'],
      ['electric', '[=%IN%][+%LC%][-%CM%][:%CN%]'],
      ['user-defined', '[%CM%]'],
      ['frame-fluidic', 'true'],
      ['frame-free-input', 'false'],
    ]),
    el('detailed-designation', [
      ['installation-id', ''],
      ['circuit-id', ''],
      ['location-id', ''],
    ]),
    el('cross-reference', [['format-string', '[/%PN%][.%CL%]']]),
  ];
}

/** Página do projeto (o nome do arquivo é dado na gravação, `assignFileNames`). */
export function treePage(page: CircuitPage, name = ''): TreePage {
  return { kind: 'page', name, extra: [], page };
}

/** Pasta vazia. */
export function treeFolder(name: string): TreeFolder {
  return { kind: 'folder', name, extra: [], properties: [], items: [] };
}

/** Projeto novo com uma página (4.4). */
export function createProject(description = 'Projeto'): CircuitTree {
  const page = createPage('1');
  setPageInfo(page.properties, { description: 'Página 1' });
  return {
    kind: 'project',
    rootExtra: [],
    root: { kind: 'folder', name: description, extra: [], properties: projectProperties(), items: [treePage(page)] },
    extraElements: [],
    origin: 'own',
  };
}

/** Item no caminho; `[]` é a raiz. */
export function itemAt(root: TreeFolder, path: TreePath): TreeItem | undefined {
  let node: TreeItem = root;
  for (const i of path) {
    if (node.kind !== 'folder') return undefined;
    const next: TreeItem | undefined = node.items[i];
    if (!next) return undefined;
    node = next;
  }
  return node;
}

/** Caminho do item (pela identidade do objeto). */
export function pathOf(root: TreeFolder, item: TreeItem): number[] | undefined {
  if (item === root) return [];
  for (let i = 0; i < root.items.length; i++) {
    const child = root.items[i] as TreeItem;
    if (child === item) return [i];
    if (child.kind === 'folder') {
      const sub = pathOf(child, item);
      if (sub) return [i, ...sub];
    }
  }
  return undefined;
}

/** Pastas da raiz até o pai do item, de fora para dentro. */
export function ancestorsOf(root: TreeFolder, item: TreeItem): TreeFolder[] {
  const path = pathOf(root, item);
  if (!path) return [];
  const out: TreeFolder[] = [root];
  let node: TreeFolder = root;
  for (const i of path.slice(0, -1)) {
    node = node.items[i] as TreeFolder;
    out.push(node);
  }
  return out;
}

function folderAt(root: TreeFolder, path: TreePath): TreeFolder | undefined {
  const f = itemAt(root, path);
  return f?.kind === 'folder' ? f : undefined;
}

/** Insere na pasta do caminho, na posição dada (no fim, por padrão). Devolve o caminho novo. */
export function insertItem(root: TreeFolder, parent: TreePath, item: TreeItem, index?: number): number[] | undefined {
  const folder = folderAt(root, parent);
  if (!folder) return undefined;
  const at = index === undefined ? folder.items.length : Math.max(0, Math.min(index, folder.items.length));
  folder.items.splice(at, 0, item);
  return [...parent, at];
}

/** Tira o item da árvore (a raiz não sai). */
export function removeItem(root: TreeFolder, path: TreePath): TreeItem | undefined {
  if (!path.length) return undefined;
  const folder = folderAt(root, path.slice(0, -1));
  const i = path[path.length - 1] as number;
  if (!folder || i >= folder.items.length) return undefined;
  return folder.items.splice(i, 1)[0];
}

/**
 * Move o item para a pasta `parent`, antes do item que hoje está em `index`
 * (arrastar na árvore, 4.4). Recusa mover uma pasta para dentro dela mesma.
 * Devolve o caminho novo.
 */
export function moveItem(root: TreeFolder, from: TreePath, parent: TreePath, index: number): number[] | undefined {
  const item = itemAt(root, from);
  const target = folderAt(root, parent);
  if (!from.length || !item || !target) return undefined;
  if (item.kind === 'folder' && (item === target || pathOf(item, target))) return undefined;
  removeItem(root, from);
  // Tirar o item antes do ponto de chegada, na mesma pasta, desloca o índice.
  const same = from.length === parent.length + 1 && parent.every((v, k) => from[k] === v);
  const at = same && (from[from.length - 1] as number) < index ? index - 1 : index;
  const path = pathOf(root, target);
  return path ? insertItem(root, path, item, at) : undefined;
}

export type MoveDirection = 'up' | 'down' | 'out' | 'in';

/**
 * Ctrl + setas (4.4): acima e abaixo trocam com o vizinho; esquerda tira da
 * pasta (fica logo depois dela); direita põe no fim da pasta logo acima.
 */
export function moveStep(root: TreeFolder, path: TreePath, direction: MoveDirection): number[] | undefined {
  if (!path.length) return undefined;
  const parent = path.slice(0, -1);
  const i = path[path.length - 1] as number;
  const folder = folderAt(root, parent);
  if (!folder) return undefined;
  switch (direction) {
    case 'up':
      return i > 0 ? moveItem(root, path, parent, i - 1) : undefined;
    case 'down':
      return i < folder.items.length - 1 ? moveItem(root, path, parent, i + 2) : undefined;
    case 'out':
      return parent.length ? moveItem(root, path, parent.slice(0, -1), (parent[parent.length - 1] as number) + 1) : undefined;
    case 'in': {
      const above = folder.items[i - 1];
      if (i === 0 || above?.kind !== 'folder') return undefined;
      return moveItem(root, path, [...parent, i - 1], above.items.length);
    }
  }
}

export interface RenumberOptions {
  prefix: string;
  start: number;
  suffix: string;
  /** Quantidade mínima de dígitos, com zeros à esquerda. */
  digits: number;
  /** Só as páginas da própria pasta; sem ela, também as das subpastas (4.4). */
  onlyThisNode: boolean;
}

/** Números novos das páginas da pasta, na ordem da árvore (4.4). Quem chama grava cada um na página. */
export function renumberPages(folder: TreeFolder, opts: RenumberOptions): { page: TreePage; number: string }[] {
  const out: { page: TreePage; number: string }[] = [];
  let n = Math.trunc(opts.start);
  const visit = (f: TreeFolder) => {
    for (const item of f.items) {
      if (item.kind === 'page') {
        const digits = String(Math.abs(n)).padStart(Math.max(1, Math.trunc(opts.digits)), '0');
        out.push({ page: item, number: `${opts.prefix}${n < 0 ? '-' : ''}${digits}${opts.suffix}` });
        n++;
      } else if (!opts.onlyThisNode) visit(item);
    }
  };
  visit(folder);
  return out;
}

/** Trecho do nome do arquivo tirado da descrição: letras, dígitos, `-` e `_`. */
function slug(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
}

/**
 * Nomes dos arquivos embutidos (`<file name="N_nome.ext">`, 19.6): número de
 * ordem na árvore e a descrição da página; páginas lidas mantêm o nome
 * enquanto ele for único.
 */
export function assignFileNames(root: TreeFolder): void {
  const used = new Set<string>();
  let n = 0;
  const visit = (f: TreeFolder) => {
    for (const item of f.items) {
      if (item.kind === 'folder') {
        visit(item);
        continue;
      }
      n++;
      if (item.name && !used.has(item.name.toLowerCase())) {
        used.add(item.name.toLowerCase());
        continue;
      }
      const base = `${n}_${slug(pageDescription(item.page.properties)) || 'pagina'}`;
      let name = `${base}${FORMAT.extensions.page}`;
      for (let k = 2; used.has(name.toLowerCase()); k++) name = `${base}_${k}${FORMAT.extensions.page}`;
      used.add(name.toLowerCase());
      item.name = name;
    }
  };
  visit(root);
}

/** Quantidade de páginas da árvore. */
export function pageCount(folder: TreeFolder): number {
  return folder.items.reduce((n, i) => n + (i.kind === 'page' ? 1 : pageCount(i)), 0);
}
