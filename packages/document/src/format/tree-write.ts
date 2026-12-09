/** Gravação de projetos, modelos de projeto e bibliotecas (19.6) no formato próprio. */
import type { CircuitTree, CircuitTreeKind, TreeFolder, TreePage } from '../model/types.ts';
import { el, type XmlElement } from '../xml/tree.ts';
import { AttrWriter } from './attrs.ts';
import { FORMAT } from './names.ts';
import { writePageElement } from './page-write.ts';

const ROOT_OF: Record<CircuitTreeKind, string> = {
  project: FORMAT.roots.project,
  'project-template': FORMAT.roots.projectTemplate,
  library: FORMAT.roots.library,
};

export function writeTreeElement(tree: CircuitTree): XmlElement {
  const w = new AttrWriter()
    .str('creator', FORMAT.creator)
    .str('version', FORMAT.version)
    .num('format', FORMAT.generation)
    .extra(tree.rootExtra);
  return el(ROOT_OF[tree.kind], w.attrs, [writeFolder(tree.root), ...tree.extraElements]);
}

/** Páginas na própria pasta e na subárvore. */
export function pageCounts(folder: TreeFolder): { count: number; total: number } {
  let count = 0;
  let total = 0;
  for (const item of folder.items) {
    if (item.kind === 'page') {
      count++;
      total++;
    } else total += pageCounts(item).total;
  }
  return { count, total };
}

function writeFolder(f: TreeFolder): XmlElement {
  const { count, total } = pageCounts(f);
  const w = new AttrWriter().str('type', 'circuits').str('name', f.name).num('count', count).num('total-count', total).extra(f.extra);
  return el('section', w.attrs, [...f.properties, ...f.items.map((i) => (i.kind === 'folder' ? writeFolder(i) : writeFile(i)))]);
}

function writeFile(p: TreePage): XmlElement {
  return el('file', new AttrWriter().str('name', p.name).extra(p.extra).attrs, [writePageElement(p.page)]);
}
