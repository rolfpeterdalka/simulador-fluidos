/** Leitura de projetos, modelos de projeto e bibliotecas (19.6). */
import type { CircuitTree, CircuitTreeKind, SourceFormat, TreeFolder, TreePage } from '../model/types.ts';
import { attr, elements, type XmlElement } from '../xml/tree.ts';
import { AttrReader, setDefined } from './attrs.ts';
import { FORMAT, looksLikeReferenceRoot } from './names.ts';
import type { ReadContext } from './objects-read.ts';
import { FormatError, pageOrigin, readPageElement } from './page-read.ts';

const OWN_TREE_ROOTS: Record<string, CircuitTreeKind> = {
  [FORMAT.roots.project]: 'project',
  [FORMAT.roots.projectTemplate]: 'project-template',
  [FORMAT.roots.library]: 'library',
};

const isCircuitsSection = (e: XmlElement) => e.name === 'section' && attr(e, 'type') === 'circuits';

/**
 * Tipo de árvore pela raiz. Na referência, projetos e modelos usam a mesma
 * raiz (geração 2) e bibliotecas a geração 4; `hint` (pela extensão) decide.
 */
export function treeKindOf(root: XmlElement, hint?: CircuitTreeKind): { kind: CircuitTreeKind; origin: SourceFormat } | undefined {
  const own = OWN_TREE_ROOTS[root.name];
  if (own) return { kind: own, origin: 'own' };
  if (looksLikeReferenceRoot(root.name) && elements(root).some(isCircuitsSection)) {
    return { kind: hint ?? (root.name.endsWith('4') ? 'library' : 'project'), origin: 'reference' };
  }
  return undefined;
}

export function readTreeElement(root: XmlElement, ctx: ReadContext, hint?: CircuitTreeKind): CircuitTree {
  const k = treeKindOf(root, hint);
  if (!k) throw new FormatError(`a raiz <${root.name}> não é de projeto nem de biblioteca`);
  const a = new AttrReader(root, k.origin === 'own' ? ['creator', 'version', 'format'] : ['creator', 'version']);
  if (k.origin === 'own') {
    const generation = a.optNum('format');
    if (generation !== undefined && generation > FORMAT.generation) {
      ctx.warnings.push({ kind: 'format', message: `arquivo de uma geração mais nova do formato (${generation})` });
    }
  }
  let rootFolder: TreeFolder | undefined;
  const extraElements: XmlElement[] = [];
  for (const c of elements(root)) {
    if (!rootFolder && isCircuitsSection(c)) rootFolder = readFolder(c, ctx);
    else extraElements.push(c);
  }
  const tree: CircuitTree = {
    kind: k.kind,
    rootExtra: a.extra(),
    root: rootFolder ?? { kind: 'folder', name: '', extra: [], properties: [], items: [] },
    extraElements,
    origin: k.origin,
  };
  setDefined(tree, 'creator', a.str('creator'));
  setDefined(tree, 'version', a.str('version'));
  return tree;
}

/** `count` e `total-count` são recalculados na gravação (19.6). */
function readFolder(e: XmlElement, ctx: ReadContext): TreeFolder {
  const a = new AttrReader(e, ['type', 'name', 'count', 'total-count']);
  const folder: TreeFolder = { kind: 'folder', name: a.str('name') ?? '', extra: a.extra(), properties: [], items: [] };
  for (const c of elements(e)) {
    if (isCircuitsSection(c)) folder.items.push(readFolder(c, ctx));
    else if (c.name === 'file') {
      const page = readFile(c, ctx);
      if (page) folder.items.push(page);
      else folder.properties.push(c);
    } else folder.properties.push(c);
  }
  return folder;
}

/** `<file name>` com uma página embutida; undefined se o conteúdo não for página. */
function readFile(e: XmlElement, ctx: ReadContext): TreePage | undefined {
  const kids = elements(e);
  const pageRoot = kids[0];
  if (kids.length !== 1 || !pageRoot || !pageOrigin(pageRoot)) return undefined;
  const a = new AttrReader(e, ['name']);
  const name = a.str('name') ?? '';
  const local: ReadContext = { ...ctx, warnings: [] };
  const page = readPageElement(pageRoot, local);
  for (const w of local.warnings) ctx.warnings.push({ ...w, message: `${name}: ${w.message}` });
  return { kind: 'page', name, extra: a.extra(), page };
}
