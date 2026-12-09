import { describe, expect, it } from 'vitest';
import { loadTree, saveTree, treeToXml } from '../src/format/files.ts';
import { pageCounts } from '../src/format/tree-write.ts';
import { createPage } from '../src/model/page.ts';
import type { CircuitTree } from '../src/model/types.ts';
import { el } from '../src/xml/tree.ts';
import { samplePage } from './fixtures.ts';

function sampleProject(): CircuitTree {
  return {
    kind: 'project',
    rootExtra: [],
    origin: 'own',
    extraElements: [el('future-root-child')],
    root: {
      kind: 'folder',
      name: 'Projeto',
      extra: [],
      properties: [el('basic-length', [['M', '1.5'], ['unit', 'mm']]), el('language', [['ident', 'pt-BR']])],
      items: [
        { kind: 'page', name: '1_principal.sfdc', extra: [], page: samplePage() },
        {
          kind: 'folder',
          name: 'Pasta',
          extra: [['future', '1']],
          properties: [],
          items: [
            { kind: 'page', name: '2_a.sfdc', extra: [], page: createPage('2') },
            { kind: 'page', name: '3_b.sfdc', extra: [], page: createPage('3') },
          ],
        },
      ],
    },
  };
}

describe('projeto e biblioteca (19.6)', () => {
  it('ida e volta de projeto com pastas e páginas embutidas', () => {
    const tree = sampleProject();
    const { tree: back, warnings } = loadTree(saveTree(tree));
    expect(warnings).toEqual([]);
    const { creator: _c, version: _v, ...rest } = back;
    const strip = (t: CircuitTree): unknown => JSON.parse(JSON.stringify(t, (k, v) => (k === 'creator' || k === 'version' ? undefined : v)));
    expect(strip(rest as CircuitTree)).toEqual(strip(tree));
  });

  it('count e total-count são derivados das páginas', () => {
    const tree = sampleProject();
    expect(pageCounts(tree.root)).toEqual({ count: 1, total: 3 });
    const xml = treeToXml(tree);
    expect(xml).toContain('<section type="circuits" name="Projeto" count="1" total-count="3">');
    expect(xml).toContain('<section type="circuits" name="Pasta" count="2" total-count="2" future="1">');
  });

  it('biblioteca da referência é reconhecida pela geração 4', () => {
    const lib = { ...sampleProject(), kind: 'library' as const };
    const xml = treeToXml(lib).replace(/<sfd-library /, '<xyz4 ').replace('</sfd-library>', '</xyz4>');
    const { tree } = loadTree(xml);
    expect(tree.kind).toBe('library');
    expect(tree.origin).toBe('reference');
  });
});
