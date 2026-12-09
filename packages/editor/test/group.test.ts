import { commands, type ComponentObject, createComponent, createPage, findObject, type GroupObject, loadPage, nextIdent, savePage } from '@sf/document';
import { describe, expect, it } from 'vitest';
import { PageEditor } from '../src/index.ts';
import { mirrorAxis, turnAxis } from '../src/placement.ts';

const FILTER = 'Pneu.Supply.AirFilter';

function setup(xs = [60, 200]) {
  const ed = new PageEditor(createPage());
  ed.setView({ zoom: 1, x: 0, y: 0 });
  const ids = xs.map((x1) => {
    const ident = nextIdent(ed.state.page.objects, 'O');
    ed.apply('Inserir', (p) => commands.addObject(p, createComponent(FILTER, { ident, x1, y1: 60 })));
    return ident;
  });
  return { ed, ids };
}

describe('grupos e objetos macro (5.9)', () => {
  it('agrupa no lugar, desagrupa só o nível de fora e desfaz', () => {
    const { ed, ids } = setup();
    ed.setSelection(ids);
    const g = ed.groupSelection() as string;
    expect(ed.state.page.objects.map((o) => o.kind)).toEqual(['group']);
    ed.setSelection([g]);
    ed.ungroupSelection();
    expect(ed.state.page.objects.map((o) => (o.kind === 'component' ? o.ident : o.kind))).toEqual(ids);
    ed.undo();
    expect(ed.state.page.objects.map((o) => o.kind)).toEqual(['group']);
  });

  it('o macro tem identificação própria, vai para o arquivo e o duplo clique o edita', () => {
    const { ed, ids } = setup();
    ed.setSelection(ids);
    const m = ed.groupSelection(true) as string;
    ed.applyComponentProperties([m], { designation: 'M1', description: 'Unidade de preparo', supplier: 'X' });
    const { page } = loadPage(savePage(ed.state.page));
    const g = findObject(page.objects, m) as GroupObject;
    expect(g).toMatchObject({ kind: 'group', macro: true, dki: { designation: { value: 'M1' }, description: 'Unidade de preparo' } });
    expect(g.userData?.[0]).toMatchObject({ value: 'X' });
    expect(g.children.map((c) => c.kind)).toEqual(['component', 'component']);
    const b = ed.state.scene.components.get(ids[0] as string)?.bounds;
    expect(ed.propertiesTarget({ x: (b?.x ?? 0) + 1, y: (b?.y ?? 0) + 1 })).toBe(m);
  });

  it('eixo comum: nó da grade ou centro de casa; no meio da aresta, a ponta par', () => {
    expect(turnAxis({ x: 60, y: 60 })).toEqual({ x: 60, y: 60 });
    expect(turnAxis({ x: 63, y: 63 })).toEqual({ x: 63, y: 63 });
    expect(turnAxis({ x: 61, y: 59 })).toEqual({ x: 60, y: 60 });
    // Os quatro meios de aresta em volta de (60, 60) dão o mesmo eixo.
    for (const c of [
      { x: 63, y: 60 },
      { x: 60, y: 63 },
      { x: 57, y: 60 },
      { x: 60, y: 57 },
    ])
      expect(turnAxis(c)).toEqual({ x: 60, y: 60 });
    expect(turnAxis({ x: 61.5, y: 61.5 })).toEqual({ x: 60, y: 60 });
    expect(mirrorAxis(64)).toBe(63);
    expect(mirrorAxis(62)).toBe(63);
  });

  const centre = (ed: PageEditor, id: string) => {
    const b = ed.state.scene.components.get(id)?.bounds ?? { x: NaN, y: NaN, w: 0, h: 0 };
    return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  };

  it('o grupo gira em torno do eixo comum e quatro giros voltam ao início', () => {
    const { ed, ids } = setup([60, 192]);
    ed.setSelection(ids);
    const g = ed.groupSelection() as string;
    ed.setSelection([g]);
    const start = JSON.stringify(ed.state.page.objects);
    const [a0, b0] = ids.map((id) => centre(ed, id));
    ed.rotateSelection(90);
    const [a1, b1] = ids.map((id) => centre(ed, id));
    // Lado a lado viram um embaixo do outro, à mesma distância.
    expect(a1?.x).toBeCloseTo(b1?.x ?? NaN);
    expect((b1?.y ?? 0) - (a1?.y ?? 0)).toBeCloseTo((b0?.x ?? 0) - (a0?.x ?? 0));
    expect((findObject(ed.state.page.objects, ids[0] as string) as ComponentObject).rotation).toBe(90);
    // O retângulo gravado do grupo acompanha.
    const group = findObject(ed.state.page.objects, g) as GroupObject;
    const b = ed.state.scene.byIdent.get(g)?.bounds;
    expect([group.x1, group.y1, group.width, group.height]).toEqual([b?.x, b?.y, b?.w, b?.h]);
    for (let i = 0; i < 3; i++) ed.rotateSelection(90);
    const cycle = JSON.stringify(ed.state.page.objects);
    for (let i = 0; i < 4; i++) ed.rotateSelection(-90);
    expect(JSON.stringify(ed.state.page.objects)).toBe(cycle);
    expect(ids.map((id) => centre(ed, id))).toEqual([a0, b0]);
    ed.undo();
    expect(ids.map((id) => centre(ed, id))).not.toEqual([a0, b0]);
    for (let i = 0; i < 7; i++) ed.undo();
    expect(JSON.stringify(ed.state.page.objects)).toBe(start);
  });

  it('o grupo espelha em torno do eixo comum e dois espelhamentos voltam ao início', () => {
    const { ed, ids } = setup([60, 192]);
    ed.setSelection(ids);
    const g = ed.groupSelection() as string;
    ed.setSelection([g]);
    const [a0, b0] = ids.map((id) => centre(ed, id));
    ed.mirrorSelection('h');
    const [a1, b1] = ids.map((id) => centre(ed, id));
    expect(a1?.x).toBeCloseTo(b0?.x ?? NaN);
    expect(b1?.x).toBeCloseTo(a0?.x ?? NaN);
    expect((findObject(ed.state.page.objects, ids[0] as string) as ComponentObject).scaleX).toBe(-1);
    ed.mirrorSelection('h');
    expect(ids.map((id) => centre(ed, id))).toEqual([a0, b0]);
    ed.mirrorSelection('v');
    ed.mirrorSelection('v');
    expect(ids.map((id) => centre(ed, id))).toEqual([a0, b0]);
  });
});
