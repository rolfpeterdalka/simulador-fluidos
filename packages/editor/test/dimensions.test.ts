import { type ComponentObject, createPage, loadPage, savePage } from '@sf/document';
import { dimensionMeasure, dimensionText, graphicSymbolXml, type Shape, symbolFromXml } from '@sf/symbols';
import { describe, expect, it } from 'vitest';
import { type ComponentItem, DEFAULT_DIMENSIONS, dimensionShape, itemAt, PageEditor, type PointerInput } from '../src/index.ts';

const at = (x: number, y: number, mods: Partial<PointerInput> = {}): PointerInput => ({ screen: { x, y }, button: 0, shift: false, ctrl: false, alt: false, ...mods });
const click = (ed: PageEditor, x: number, y: number) => {
  ed.pointerDown(at(x, y));
  ed.pointerUp(at(x, y));
};
const graphics = (ed: PageEditor) => ed.state.page.objects.filter((o): o is ComponentObject => o.kind === 'component' && !!o.graphic);

function editor(): PageEditor {
  const ed = new PageEditor(createPage());
  ed.setView({ zoom: 1, x: 0, y: 0 });
  ed.snaps = { end: false, middle: false, intersection: false, center: false, grid: true, connector: false };
  return ed;
}

describe('cotas (5.13)', () => {
  it('valor automático, unidade, casas, fator e valor manual', () => {
    const h = dimensionShape('horizontal', [{ x: 0, y: 0 }, { x: 60, y: 30 }, { x: 30, y: -12 }], DEFAULT_DIMENSIONS);
    expect(h.kind === 'dimension' && dimensionMeasure(h)).toBe(15);
    expect(h.kind === 'dimension' && dimensionText(h)).toBe('15,0');
    const v = dimensionShape('vertical', [{ x: 0, y: 0 }, { x: 60, y: 30 }, { x: -12, y: 15 }], { ...DEFAULT_DIMENSIONS, lengthUnit: 'cm', decimals: 2, showUnit: true, factor: 2 });
    expect(v.kind === 'dimension' && dimensionText(v)).toBe('1,50 cm');
    const a = dimensionShape('angle', [{ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 0, y: -40 }, { x: 30, y: -30 }], { ...DEFAULT_DIMENSIONS, decimals: 0, showUnit: true });
    expect(a.kind === 'dimension' && dimensionText(a)).toBe('90°');
    // O clique do outro lado mede o ângulo de fora.
    const out = dimensionShape('angle', [{ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 0, y: -40 }, { x: -30, y: 30 }], { ...DEFAULT_DIMENSIONS, decimals: 0 });
    expect(out.kind === 'dimension' && dimensionText(out)).toBe('270');
    const fixed = dimensionShape('aligned', [{ x: 0, y: 0 }, { x: 30, y: 40 }, { x: 0, y: 10 }], { ...DEFAULT_DIMENSIONS, auto: false });
    expect(fixed.kind === 'dimension' && fixed.text).toBe('12,5');
    expect(fixed.kind === 'dimension' && dimensionText(fixed, 2)).toBe('12,5');
  });

  it('três cliques criam a cota; ela vai e volta no arquivo e se acerta com o mouse', () => {
    const ed = editor();
    ed.dimensionDefaults = { ...DEFAULT_DIMENSIONS, layer: '7' };
    ed.startDimension('horizontal');
    click(ed, 60, 60);
    click(ed, 120, 60);
    ed.pointerMove(at(90, 42));
    expect(ed.state.overlay.shape?.kind).toBe('dimension');
    click(ed, 90, 42);
    const [o] = graphics(ed);
    expect(o?.layerRef).toBe('7');
    const item = ed.state.scene.components.get(o?.ident ?? '') as ComponentItem;
    expect(item.graphic?.kind).toBe('dimension');
    expect(itemAt(ed.state.scene, { x: 90, y: 42 })?.ident).toBe(o?.ident);
    const back = loadPage(savePage(ed.state.page)).page;
    const again = back.objects.find((x): x is ComponentObject => x.kind === 'component' && x.ident === o?.ident);
    expect(again?.graphic).toEqual(o?.graphic);
  });

  it('os cinco tipos vão para o XML do símbolo e voltam', () => {
    const shapes: Shape[] = [
      dimensionShape('horizontal', [{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 30, y: -12 }], DEFAULT_DIMENSIONS),
      dimensionShape('vertical', [{ x: 0, y: 0 }, { x: 0, y: 60 }, { x: -12, y: 30 }], { ...DEFAULT_DIMENSIONS, showUnit: true, decimals: 2 }),
      dimensionShape('aligned', [{ x: 0, y: 0 }, { x: 30, y: 40 }, { x: 0, y: 10 }], { ...DEFAULT_DIMENSIONS, factor: 2.5 }),
      dimensionShape('angle', [{ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 0, y: -40 }, { x: 30, y: -30 }], { ...DEFAULT_DIMENSIONS, angleUnit: 'rad' }),
      { ...dimensionShape('flag', [{ x: 0, y: 0 }, { x: 20, y: -20 }, { x: 60, y: -20 }], DEFAULT_DIMENSIONS), text: 'Ra 3,2', size: 8, color: '#0050d0' },
    ];
    const back = symbolFromXml(graphicSymbolXml(100, 100, shapes));
    expect(back.layers[0]?.shapes).toEqual(shapes);
  });
});
