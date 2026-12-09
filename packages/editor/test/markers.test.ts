import { commands, createComponent, createPage, findObject, folderAttributes, loadPage, mergeAttributes, pageAttributes, pageDescription, pageNumber, savePage, setFolderAttributes, type TreeFolder } from '@sf/document';
import { describe, expect, it } from 'vitest';
import { createTextBox, DEFAULT_TEXT_STYLE, inheritedAttributes, markerValues, PageEditor, resolveLinked, type TextItem, textScope } from '../src/index.ts';

const FILTER = 'Pneu.Supply.AirFilter';

describe('atributos de página e de projeto (5.12)', () => {
  it('página: descrição, número e atributos, com gravação e leitura', () => {
    const ed = new PageEditor(createPage('3'));
    ed.setPageProperties({ description: 'Prensa', pageNumber: '42-01', attributes: [{ name: 'Revisão', value: 'B' }, { name: '', value: 'x' }, { name: 'Autor', value: 'Ana' }] });
    const props = ed.state.page.properties;
    expect(pageDescription(props)).toBe('Prensa');
    expect(pageNumber(props)).toBe('42-01');
    expect(pageAttributes(props).map((a) => `${a.name}=${a.value}`)).toEqual(['Revisão=B', 'Autor=Ana']);
    expect(ed.state.undoLabel).toBe('Propriedades da página');
    const again = loadPage(savePage(ed.state.page)).page;
    expect(pageDescription(again.properties)).toBe('Prensa');
    expect(pageAttributes(again.properties).map((a) => a.name)).toEqual(['Revisão', 'Autor']);
    ed.setPageProperties({ attributes: [] });
    expect(pageAttributes(ed.state.page.properties)).toEqual([]);
    expect(ed.state.page.properties.groups.some((g) => g.name === 'user-data')).toBe(false);
  });

  it('projeto e pastas: a página herda, a de dentro sobrescreve pelo nome', () => {
    const folder: TreeFolder = { kind: 'folder', name: 'Projeto', extra: [], properties: [], items: [] };
    setFolderAttributes(folder, [{ name: 'Cliente', value: 'ACME' }, { name: 'Revisão', value: 'A' }]);
    expect(folderAttributes(folder).map((a) => a.value)).toEqual(['ACME', 'A']);
    expect(mergeAttributes([{ name: 'a', value: '1' }], [{ name: 'a', value: '2' }, { name: 'b', value: '3' }])).toEqual([
      { name: 'a', value: '2' },
      { name: 'b', value: '3' },
    ]);
    const env = { project: { description: 'Linha 4', path: 'C:/p/linha4.sfp', attributes: folderAttributes(folder) }, folders: [[{ name: 'Setor', value: 'Usinagem' }]] };
    expect(inheritedAttributes(env).map((a) => a.name)).toEqual(['Cliente', 'Revisão', 'Setor']);
    const ed = new PageEditor(createPage('1'));
    ed.setPageProperties({ attributes: [{ name: 'Revisão', value: 'C' }] });
    const scope = textScope(ed.state.page, env);
    expect(scope.page.get('Revisão')).toBe('C');
    expect(scope.page.get('Cliente')).toBe('ACME');
    expect(scope.project.get('Revisão')).toBe('A');
    expect(resolveLinked('Page.Revisão\nProject.Revisão\nPage.Setor\nPage.Nada', undefined, scope)).toBe('C\nA\nUsinagem\n');
  });

  it('marcadores predefinidos', () => {
    const page = createPage('7');
    const m = markerValues(page, {
      file: { name: '7_prensa.sfc', path: 'C:/p/7_prensa.sfc', modified: new Date(2026, 11, 7, 9, 5) },
      parentDescription: 'Hidráulica',
      project: { description: 'Linha 4', path: 'C:/p/linha4.sfp', attributes: [] },
      totalPages: 12,
    });
    expect(m).toMatchObject({
      PageNumber: '7',
      PageFileName: '7_prensa.sfc',
      PageFullFilePath: 'C:/p/7_prensa.sfc',
      PageFileDateTime: '07/12/2026 09:05',
      PageFileDate: '07/12/2026',
      PageFileTime: '09:05',
      ParentDescription: 'Hidráulica',
      ProjectDescription: 'Linha 4',
      ProjectFullFilePath: 'C:/p/linha4.sfp',
      TotalPages: '12',
    });
    expect(markerValues(page).TotalPages).toBe('1');
    expect(markerValues(page).PageFileName).toBe('');
  });

  it('texto ligado sem objeto acompanha a página e o ambiente', () => {
    const ed = new PageEditor(createPage('5'));
    const tb = createTextBox('O1', 0, 0, 'Texto');
    ed.apply('Texto', (p) => commands.addObject(p, tb));
    ed.applyTextProperties('O1', { text: '"Folha"\n%PageNumber\n%TotalPages\nPage.Autor', style: DEFAULT_TEXT_STYLE, linked: true });
    const text = () => (ed.state.scene.byIdent.get('O1') as TextItem).text;
    expect(text()).toBe('Folha\n5\n1\n');
    ed.setPageProperties({ pageNumber: '6', attributes: [{ name: 'Autor', value: 'Ana' }] });
    expect(text()).toBe('Folha\n6\n1\nAna');
    ed.setEnvironment({ totalPages: 9 });
    expect(text()).toBe('Folha\n6\n9\nAna');
    const o = ed.state.page.objects[0];
    expect(o?.kind === 'text-box' && o.isLink && o.linkRefs === undefined).toBe(true);
  });
});

describe('edição múltipla (5.12)', () => {
  it('estilo de várias caixas numa edição; lote junta edições de tipos diferentes', () => {
    const ed = new PageEditor(createPage());
    ed.apply('Textos', (p) => {
      commands.addObject(p, createTextBox('O1', 0, 0, 'A'));
      commands.addObject(p, createTextBox('O2', 0, 30, 'Bb', { style: { ...DEFAULT_TEXT_STYLE, halign: 'right', color: '#FFFF0000' } }));
      commands.addObject(p, createComponent(FILTER, { ident: 'O3', x1: 60, y1: 0 }));
    });
    ed.applyTextStyles(['O1', 'O2'], { height: 20, frame: true });
    const style = (id: string) => (ed.state.scene.byIdent.get(id) as TextItem).style;
    expect(style('O1')).toMatchObject({ height: 20, frame: true, halign: 'left' });
    expect(style('O2')).toMatchObject({ height: 20, frame: true, halign: 'right', color: '#FFFF0000' });
    ed.applyTextStyles(['O2'], { color: undefined });
    expect(style('O2').color).toBeUndefined();
    ed.batch('Propriedades', () => {
      ed.applyTextStyles(['O1'], { font: 'Verdana' });
      ed.applyComponentProperties(['O3'], { description: 'Filtro' });
    });
    const described = () => { const o = findObject(ed.state.page.objects, 'O3'); return o?.kind === 'component' ? o.dki?.description : undefined; };
    expect(ed.state.undoLabel).toBe('Propriedades');
    expect(style('O1').font).toBe('Verdana');
    expect(described()).toBe('Filtro');
    ed.undo();
    expect(style('O1').font).toBe('Arial');
    expect(described()).toBeUndefined();
    expect(style('O1').frame).toBe(true);
  });
});
