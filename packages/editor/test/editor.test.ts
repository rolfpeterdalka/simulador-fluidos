import { createComponent, createPage, findObject, type ComponentObject } from '@sf/document';
import { M, standardSymbols } from '@sf/symbols';
import { describe, expect, it } from 'vitest';
import { PageEditor, placedSize, placementMatrix, reorient, SceneBuilder, type PointerInput } from '../src/index.ts';

const CYL = 'Pneu.Actuator.CYL_CONF';

/** Editor com a vista em 1 pixel por unidade e origem no canto da folha. */
function editor(): PageEditor {
  const ed = new PageEditor(createPage());
  ed.setView({ zoom: 1, x: 0, y: 0 });
  return ed;
}

function input(x: number, y: number, mods: Partial<PointerInput> = {}): PointerInput {
  return { screen: { x, y }, button: 0, shift: false, ctrl: false, alt: false, ...mods };
}

function drag(ed: PageEditor, from: [number, number], to: [number, number], mods: Partial<PointerInput> = {}): void {
  ed.pointerDown(input(...from, mods));
  ed.pointerMove(input(from[0] + (to[0] - from[0]) / 2, from[1] + (to[1] - from[1]) / 2, mods));
  ed.pointerMove(input(...to, mods));
  ed.pointerUp(input(...to, mods));
}

function component(ed: PageEditor, ident: string): ComponentObject {
  return findObject(ed.state.page.objects, ident) as ComponentObject;
}

describe('posição dos componentes', () => {
  it('em qualquer múltiplo de 90°, com o canto na grade, os conectores ficam na grade', () => {
    const symbols = standardSymbols();
    const scenes = new SceneBuilder(symbols);
    for (const classId of symbols.classIds()) {
      for (const rotation of [0, 90, 180, 270]) {
        for (const scaleX of [1, -1]) {
          const c = createComponent(classId, { ident: 'O1', x1: 10 * M, y1: 20 * M });
          Object.assign(c, { rotation, scaleX });
          const item = scenes.item(c);
          if (item?.kind !== 'component') throw new Error(classId);
          for (const k of item.connectors.filter((x) => x.wired)) {
            const on = Number.isInteger(Math.round(k.at.x * 1e9) / 1e9 / M) && Number.isInteger(Math.round(k.at.y * 1e9) / 1e9 / M);
            expect(on, `${classId} ${rotation}° ${scaleX}: ${k.name} (${k.at.x}, ${k.at.y})`).toBe(true);
          }
        }
      }
    }
  });

  it('girar mantém o centro e troca largura e altura', () => {
    const sym = { width: 12 * M, height: 6 * M };
    expect(placedSize(sym, { rotation: 90 })).toEqual({ w: 6 * M, h: 12 * M });
    const at = reorient(sym, { x1: 10 * M, y1: 10 * M }, { rotation: 90 });
    expect(at).toEqual({ x1: 13 * M, y1: 7 * M, width: 6 * M, height: 12 * M });
    const back = reorient(sym, { ...at, rotation: 90 }, { rotation: 0 });
    expect(back).toMatchObject({ x1: 10 * M, y1: 10 * M });
    expect(placementMatrix(sym, { x1: 6, y1: 12 })).toEqual([1, 0, 0, 1, 6, 12]);
  });
});

describe('editor de página', () => {
  it('insere centrado no ponto, na grade, com identificação automática, e desfaz', () => {
    const ed = editor();
    const id = ed.insert(CYL, { x: 200, y: 100 });
    const c = component(ed, id);
    expect(id).toBe('O1');
    expect(c.dki?.designation).toEqual({ value: '?1', auto: true });
    expect([c.x1 % M, c.y1 % M]).toEqual([0, 0]);
    expect(Math.abs(c.x1 + c.width / 2 - 200)).toBeLessThanOrEqual(M / 2);
    expect(ed.state.selection).toEqual(new Set([id]));
    expect(ed.insert(CYL, { x: 400, y: 300 })).toBe('O2');
    expect(component(ed, 'O2').dki?.designation?.value).toBe('?2');
    ed.undo();
    ed.undo();
    expect(ed.state.page.objects).toHaveLength(0);
    expect(ed.state.selection.size).toBe(0);
    ed.redo();
    expect(ed.state.page.objects).toHaveLength(1);
  });

  it('seleciona com clique, alterna com Ctrl e seleciona por retângulo', () => {
    const ed = editor();
    ed.insert(CYL, { x: 100, y: 100 });
    ed.insert(CYL, { x: 300, y: 100 });
    ed.pointerDown(input(100, 100));
    ed.pointerUp(input(100, 100));
    expect([...ed.state.selection]).toEqual(['O1']);
    ed.pointerDown(input(300, 100, { ctrl: true }));
    ed.pointerUp(input(300, 100, { ctrl: true }));
    expect(ed.state.selection).toEqual(new Set(['O1', 'O2']));
    ed.pointerDown(input(100, 100, { ctrl: true }));
    ed.pointerUp(input(100, 100, { ctrl: true }));
    expect([...ed.state.selection]).toEqual(['O2']);
    ed.pointerDown(input(500, 500));
    ed.pointerUp(input(500, 500));
    expect(ed.state.selection.size).toBe(0);
    drag(ed, [20, 20], [220, 200]);
    expect([...ed.state.selection]).toEqual(['O1']);
    expect(ed.state.overlay).toEqual({});
  });

  it('arrastar move na grade; Ctrl move livre; Esc cancela', () => {
    const ed = editor();
    ed.insert(CYL, { x: 100, y: 100 });
    const { x1, y1 } = component(ed, 'O1');
    drag(ed, [100, 100], [110, 104]);
    expect(component(ed, 'O1')).toMatchObject({ x1: x1 + 2 * M, y1: y1 + M });
    // Ctrl apertado depois de começar o arrasto desliga a grade (5.10); no clique, alterna a seleção.
    ed.pointerDown(input(112, 106));
    ed.pointerMove(input(118, 106, { ctrl: true }));
    ed.pointerUp(input(115, 107, { ctrl: true }));
    expect(component(ed, 'O1')).toMatchObject({ x1: x1 + 2 * M + 3, y1: y1 + M + 1 });
    ed.undo();
    ed.undo();
    expect(component(ed, 'O1')).toMatchObject({ x1, y1 });
    ed.pointerDown(input(100, 100));
    ed.pointerMove(input(160, 100));
    expect(ed.state.overlay.drag).toMatchObject({ dx: 60, dy: 0 });
    ed.escape();
    ed.pointerUp(input(160, 100));
    expect(component(ed, 'O1')).toMatchObject({ x1, y1 });
    expect(ed.state.canRedo).toBe(true);
  });

  it('Shift+arrasto copia com identificação nova', () => {
    const ed = editor();
    ed.insert(CYL, { x: 100, y: 100 });
    drag(ed, [100, 100], [100, 160], { shift: true });
    const copy = component(ed, 'O2');
    expect(copy.dki?.designation?.value).toBe('?2');
    expect(copy.y1 - component(ed, 'O1').y1).toBe(60);
    expect([...ed.state.selection]).toEqual(['O2']);
    const clip = ed.copied();
    const other = editor();
    other.paste(clip, 2 * M, 2 * M);
    expect(component(other, 'O1')).toMatchObject({ x1: copy.x1 + 2 * M, dki: { designation: { value: '?1', auto: true } } });
  });

  it('exclui, gira e move pelo teclado', () => {
    const ed = editor();
    ed.insert(CYL, { x: 100, y: 100 });
    const before = component(ed, 'O1');
    ed.rotateSelection(90);
    expect(component(ed, 'O1')).toMatchObject({ rotation: 90, width: before.height, height: before.width });
    ed.rotateSelection(-90);
    expect(component(ed, 'O1')).toMatchObject({ x1: before.x1, y1: before.y1, width: before.width });
    for (let i = 0; i < 4; i++) ed.rotateSelection(90);
    expect(component(ed, 'O1')).toMatchObject({ x1: before.x1, y1: before.y1 });
    expect(component(ed, 'O1').rotation).toBeUndefined();
    ed.moveSelection(M, 0);
    expect(component(ed, 'O1').x1).toBe(before.x1 + M);
    ed.deleteSelection();
    expect(ed.state.page.objects).toHaveLength(0);
    ed.undo();
    expect(ed.state.page.objects).toHaveLength(1);
    expect([...ed.state.selection]).toEqual(['O1']);
  });

  it('zoom com a roda mantém o ponto sob o mouse; última vista volta', () => {
    const ed = editor();
    ed.resize({ width: 800, height: 600 });
    ed.setView({ zoom: 1, x: 0, y: 0 });
    ed.wheel({ screen: { x: 100, y: 50 }, dx: 0, dy: -500, ctrl: true, shift: false });
    const v = ed.state.view;
    expect(v.zoom).toBeGreaterThan(1);
    expect(ed.toPage({ x: 100, y: 50 }).x).toBeCloseTo(100);
    ed.zoomPercent(100);
    expect(ed.lastView()).toBe(true);
    expect(ed.state.view).toEqual(v);
    ed.insert(CYL, { x: 100, y: 100 });
    ed.zoomAll();
    const b = ed.state.scene.bounds;
    expect(b && ed.toPage({ x: 400, y: 300 }).x).toBeCloseTo((b?.x ?? 0) + (b?.w ?? 0) / 2);
  });

  it('zoom por área mostra o retângulo arrastado', () => {
    const ed = editor();
    ed.resize({ width: 800, height: 600 });
    ed.setView({ zoom: 1, x: 0, y: 0 });
    ed.startZoomArea();
    drag(ed, [100, 100], [300, 250]);
    expect(ed.state.view.zoom).toBeCloseTo(Math.min(800 / 200, 600 / 150));
    expect(ed.hasLastView).toBe(true);
  });
});
