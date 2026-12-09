import { type ComponentObject, createPage, createProject, findObject, loadPage, loadTree, savePage, saveTree } from '@sf/document';
import { describe, expect, it } from 'vitest';
import { applyLayers, factoryLayers, itemAt, layerEntries, nodeLayers, PageEditor, type PointerInput, withNodeLayers } from '../src/index.ts';

function editor(): PageEditor {
  const ed = new PageEditor(createPage());
  ed.setView({ zoom: 1, x: 0, y: 0 });
  return ed;
}

const at = (x: number, y: number, mods: Partial<PointerInput> = {}): PointerInput => ({ screen: { x, y }, button: 0, shift: false, ctrl: false, alt: false, ...mods });
const component = (ed: PageEditor, id: string) => findObject(ed.state.page.objects, id) as ComponentObject;
const centre = (ed: PageEditor, id: string) => {
  const b = ed.state.scene.byIdent.get(id)?.bounds ?? { x: 0, y: 0, w: 0, h: 0 };
  return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
};

describe('camadas de desenho (5.10)', () => {
  it('cada nível guarda só o que muda e a herança refaz a tabela', () => {
    const factory = factoryLayers();
    expect(factory).toHaveLength(256);
    expect(factory[0]).toMatchObject({ ident: '0', editable: false });
    const project = factory.map((l) => (l.ident === '5' ? { ...l, name: 'Cotas', color: '#e00000', dash: 'dash' as const, width: 2 } : l));
    const entries = layerEntries(project, factory);
    expect(entries).toEqual([{ ident: '5', name: 'Cotas', color: '#FFE00000', dash: 'dash', width: 2, extra: [] }]);
    const props = withNodeLayers([], entries);
    expect(applyLayers(factory, nodeLayers(props))[5]).toEqual(project[5]);
    expect(withNodeLayers(props, [])).toEqual([]);
    const tree = createProject('P');
    tree.root.properties = withNodeLayers(tree.root.properties, entries);
    expect(nodeLayers(loadTree(saveTree(tree)).tree.root.properties)).toEqual(entries);
    // A pasta tira a cor que o projeto deu: entrada com cor vazia.
    const folder = project.map((l) => (l.ident === '5' ? { ident: '5', name: 'Cotas', visible: true, editable: true, dash: 'dash' as const, width: 2 } : l));
    expect(layerEntries(folder, project)).toEqual([{ ident: '5', color: '', extra: [] }]);
    expect(applyLayers(project, layerEntries(folder, project))[5]?.color).toBeUndefined();
  });

  it('camada oculta: some e não se seleciona; sem "editar": aparece mas não se seleciona', () => {
    const ed = editor();
    const a = ed.insert('ET.Basic.Resistor', { x: 300, y: 300 });
    const b = ed.insert('ET.Basic.Resistor', { x: 500, y: 300 });
    ed.setLayers({ active: '2' });
    const c = ed.insert('ET.Basic.Resistor', { x: 700, y: 300 });
    expect(component(ed, a).layerRef).toBeUndefined();
    expect(component(ed, c).layerRef).toBe('2');
    const table = ed.layers.map((l) => (l.ident === '1' ? { ...l, editable: false } : l.ident === '2' ? { ...l, visible: false } : l));
    ed.setPageLayers(table);
    const scene = ed.state.scene;
    expect(scene.hidden.has(c)).toBe(true);
    expect(scene.hidden.has(a)).toBe(false);
    expect(scene.frozen.has(a)).toBe(true);
    expect(itemAt(scene, centre(ed, b))).toBeUndefined();
    ed.selectAll();
    expect(ed.state.selection.size).toBe(0);
    // Só o que difere do herdado vai para a página; 0 e 1 sempre declaradas.
    expect(ed.state.page.layers.map((l) => l.ident)).toEqual(['0', '1', '2']);
    const back = loadPage(savePage(ed.state.page)).page;
    expect(back.layers[2]).toMatchObject({ ident: '2', visible: false });
    expect(back.layers[1]).toMatchObject({ ident: '1', editable: false });
    ed.history.undo();
    expect(ed.state.scene.hidden.size).toBe(0);
  });

  it('somente a camada ativa; colar leva à camada ativa quando não mantém a original', () => {
    const ed = editor();
    const a = ed.insert('ET.Basic.Resistor', { x: 300, y: 300 });
    ed.setLayers({ active: '3' });
    const b = ed.insert('ET.Basic.Resistor', { x: 500, y: 300 });
    ed.setLayers({ onlyActive: true });
    ed.selectAll();
    expect([...ed.state.selection]).toEqual([b]);
    ed.pointerDown(at(centre(ed, a).x, centre(ed, a).y));
    ed.pointerUp(at(centre(ed, a).x, centre(ed, a).y));
    expect([...ed.state.selection]).toEqual([]);
    ed.setLayers({ onlyActive: false, active: '4' });
    ed.keepLayerOnPaste = false;
    ed.paste([component(ed, a), component(ed, b)], 0, 120);
    const pasted = [...ed.state.selection].map((id) => component(ed, id).layerRef);
    expect(pasted).toEqual(['4', '4']);
    ed.keepLayerOnPaste = true;
    ed.paste([component(ed, a), component(ed, b)], 0, 240);
    expect([...ed.state.selection].map((id) => component(ed, id).layerRef)).toEqual([undefined, '3']);
  });
});
