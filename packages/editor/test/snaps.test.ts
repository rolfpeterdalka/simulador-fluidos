import { type ComponentObject, createPage } from '@sf/document';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SNAPS, PageEditor, type PointerInput, snapPoint } from '../src/index.ts';

const at = (x: number, y: number, mods: Partial<PointerInput> = {}): PointerInput => ({ screen: { x, y }, button: 0, shift: false, ctrl: false, alt: false, ...mods });

function click(ed: PageEditor, x: number, y: number, mods: Partial<PointerInput> = {}) {
  ed.pointerDown(at(x, y, mods));
  ed.pointerUp(at(x, y, mods));
}

/** Página com uma linha de (60, 60) a (120, 60) e outra de (96, 30) a (96, 90). */
function crossed(): PageEditor {
  const ed = new PageEditor(createPage());
  ed.setView({ zoom: 1, x: 0, y: 0 });
  ed.startDrawing('line');
  click(ed, 60, 60);
  click(ed, 120, 60);
  ed.startDrawing('line');
  click(ed, 96, 30);
  click(ed, 96, 90);
  return ed;
}

const graphics = (ed: PageEditor) => ed.state.page.objects.filter((o): o is ComponentObject => o.kind === 'component' && !!o.graphic);

describe('encaixes de objeto (5.10)', () => {
  it('extremidade, ponto médio, interseção e centro; sem nenhum perto, a grade', () => {
    const ed = crossed();
    const scene = ed.state.scene;
    const near = (x: number, y: number, on = DEFAULT_SNAPS) => snapPoint(scene, { x, y }, 5, 6, on);
    expect(near(118, 61)).toEqual({ at: { x: 120, y: 60 }, kind: 'end' });
    expect(near(97, 58)).toEqual({ at: { x: 96, y: 60 }, kind: 'intersection' });
    expect(near(89, 62)).toEqual({ at: { x: 90, y: 60 }, kind: 'middle' });
    expect(near(100, 100)).toEqual({ at: { x: 102, y: 102 }, kind: 'grid' });
    expect(near(100, 100, { ...DEFAULT_SNAPS, grid: false })).toEqual({ at: { x: 100, y: 100 } });
    ed.startDrawing('circle');
    click(ed, 300, 300);
    click(ed, 330, 300);
    expect(snapPoint(ed.state.scene, { x: 302, y: 297 }, 5, 6, DEFAULT_SNAPS)).toEqual({ at: { x: 300, y: 300 }, kind: 'center' });
  });

  it('o desenho usa os encaixes ligados e mostra a marca; Ctrl desliga', () => {
    const ed = crossed();
    ed.startDrawing('line');
    ed.pointerMove(at(97, 61));
    expect(ed.state.overlay.target).toEqual({ at: { x: 96, y: 60 }, ok: true, snap: 'intersection' });
    click(ed, 97, 61);
    click(ed, 151, 61, { ctrl: true });
    const line = graphics(ed).at(-1);
    expect(line).toMatchObject({ x1: 96, y1: 60, width: 55, height: 1 });
    ed.snaps = { ...DEFAULT_SNAPS, end: false, middle: false, intersection: false, center: false, connector: false };
    ed.showSnapRadius = true;
    ed.startDrawing('line');
    ed.pointerMove(at(97, 61));
    expect(ed.state.overlay.target).toEqual({ at: { x: 96, y: 60 }, ok: true, snap: 'grid' });
    expect(ed.state.overlay.snapRadius?.at).toEqual({ x: 97, y: 61 });
  });
});
