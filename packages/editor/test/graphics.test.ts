import { type ComponentObject, createPage, findObject, loadPage, savePage, type XmlElement } from '@sf/document';
import { argbToCss, cssToArgb, graphicSymbolXml, type Shape, symbolFromXml } from '@sf/symbols';
import { describe, expect, it } from 'vitest';
import { type ComponentItem, itemAt, PageEditor, type PointerInput, readText, shapeHit } from '../src/index.ts';

function editor(): PageEditor {
  const ed = new PageEditor(createPage());
  ed.setView({ zoom: 1, x: 0, y: 0 });
  return ed;
}

const at = (x: number, y: number, mods: Partial<PointerInput> = {}): PointerInput => ({ screen: { x, y }, button: 0, shift: false, ctrl: false, alt: false, ...mods });

function click(ed: PageEditor, x: number, y: number, mods: Partial<PointerInput> = {}) {
  ed.pointerDown(at(x, y, mods));
  ed.pointerUp(at(x, y, mods));
}

function drag(ed: PageEditor, from: [number, number], to: [number, number]) {
  ed.pointerDown(at(...from));
  ed.pointerMove(at((from[0] + to[0]) / 2, (from[1] + to[1]) / 2));
  ed.pointerMove(at(...to));
  ed.pointerUp(at(...to));
}

const graphics = (ed: PageEditor) => ed.state.page.objects.filter((o): o is ComponentObject => o.kind === 'component' && !!o.graphic);
const item = (ed: PageEditor, id: string) => ed.state.scene.components.get(id) as ComponentItem;

describe('elementos gráficos (5.11)', () => {
  it('cores ARGB do arquivo e CSS do desenho', () => {
    expect(argbToCss('#FFFF0000')).toBe('#ff0000');
    expect(argbToCss('#80000000')).toBe('rgba(0,0,0,0.502)');
    expect(cssToArgb('#ff0000')).toBe('#FFFF0000');
    expect(cssToArgb(argbToCss('#80123456'))).toBe('#80123456');
  });

  it('o símbolo embutido vai para o XML e volta igual', () => {
    const shapes: Shape[] = [
      { kind: 'line', x1: 0, y1: 0, x2: 30, y2: 12, color: '#0000ff', width: 2, dash: 'dashdot', start: 'arrow', end: 'ortho' },
      { kind: 'polyline', points: [0, 0, 6, 6, 12, 0], closed: true },
      { kind: 'polyline', points: [0, 0, 6, 6, 12, 0], fill: '#00ff00', closed: true },
      { kind: 'rect', x: 0, y: 0, w: 12, h: 6, fill: 'rgba(255,0,0,0.502)' },
      { kind: 'arc', cx: 12, cy: 6, r: 12, ry: 6, start: 0, end: 90, closure: 'sector', fill: '#ffff00' },
      { kind: 'image', x: 0, y: 0, w: 24, h: 12, src: 'data:image/png;base64,AAAA' },
    ];
    const back = symbolFromXml(graphicSymbolXml(36, 18, shapes));
    expect(back.width).toBe(36);
    expect(back.layers[0]?.shapes).toEqual(shapes);
  });

  it('linha com dois cliques, retângulo arrastando; o modo volta à seleção depois de um elemento', () => {
    const ed = editor();
    ed.setStrokeStyle({ width: 2, color: '#ff0000', end: 'arrow' });
    ed.startDrawing('line');
    click(ed, 60, 60);
    ed.pointerMove(at(100, 80));
    expect(ed.state.overlay.shape?.kind).toBe('line');
    click(ed, 121, 83); // encaixa na grade: (120, 84)
    const [line] = graphics(ed);
    expect(line).toMatchObject({ x1: 60, y1: 60, width: 60, height: 24 });
    expect(item(ed, line?.ident as string).graphic).toEqual({ kind: 'line', x1: 0, y1: 0, x2: 60, y2: 24, color: '#ff0000', width: 2, end: 'arrow' });
    expect(ed.state.selection.has(line?.ident as string)).toBe(true);
    // De volta à seleção: um clique solto não desenha.
    click(ed, 300, 300);
    expect(graphics(ed)).toHaveLength(1);
    ed.startDrawing('rect');
    drag(ed, [150, 150], [210, 186]);
    const rect = graphics(ed)[1] as ComponentObject;
    expect(rect).toMatchObject({ x1: 150, y1: 150, width: 60, height: 36 });
    expect(item(ed, rect.ident).graphic).toMatchObject({ kind: 'rect', x: 0, y: 0, w: 60, h: 36 });
    // Gravar e ler de novo.
    const { page } = loadPage(savePage(ed.state.page));
    expect((findObject(page.objects, rect.ident) as ComponentObject).graphic).toEqual(rect.graphic);
    expect((findObject(page.objects, rect.ident) as ComponentObject).objectRef).toBeUndefined();
  });

  it('polilinha termina com dois cliques no mesmo ponto; com Shift o modo fica', () => {
    const ed = editor();
    ed.startDrawing('polyline', { sticky: true });
    for (const [x, y] of [
      [60, 60],
      [120, 60],
      [120, 120],
      [120, 120],
    ] as const)
      click(ed, x, y);
    const [poly] = graphics(ed);
    expect(item(ed, poly?.ident as string).graphic).toMatchObject({ kind: 'polyline', points: [0, 0, 60, 0, 60, 60] });
    // O modo continua: outra polilinha.
    click(ed, 300, 300);
    click(ed, 360, 300);
    click(ed, 360, 300);
    expect(graphics(ed)).toHaveLength(2);
    ed.escape();
    click(ed, 400, 400);
    click(ed, 460, 400);
    expect(graphics(ed)).toHaveLength(2);
  });

  it('círculo pelo centro e um ponto; elipse pelo centro e o canto', () => {
    const ed = editor();
    ed.startDrawing('circle');
    click(ed, 120, 120);
    click(ed, 150, 120);
    ed.startDrawing('ellipse');
    click(ed, 300, 120);
    click(ed, 336, 144);
    const [c, e] = graphics(ed);
    expect(c).toMatchObject({ x1: 90, y1: 90, width: 60, height: 60 });
    expect(item(ed, c?.ident as string).graphic).toEqual({ kind: 'circle', cx: 30, cy: 30, r: 30 });
    expect(item(ed, e?.ident as string).graphic).toEqual({ kind: 'ellipse', cx: 36, cy: 24, rx: 36, ry: 24 });
  });

  it('o clique acerta o traço; dentro só quando preenchido', () => {
    const ed = editor();
    ed.startDrawing('line');
    click(ed, 0, 0);
    click(ed, 120, 120);
    ed.startDrawing('rect');
    click(ed, 300, 300);
    click(ed, 420, 420);
    const [line, rect] = graphics(ed).map((g) => g.ident) as [string, string];
    const scene = () => ed.state.scene;
    expect(itemAt(scene(), { x: 61, y: 60 }, 2)?.ident).toBe(line);
    expect(itemAt(scene(), { x: 100, y: 20 }, 2)).toBeUndefined();
    expect(itemAt(scene(), { x: 301, y: 360 }, 2)?.ident).toBe(rect);
    expect(itemAt(scene(), { x: 360, y: 360 }, 2)).toBeUndefined();
    ed.applyGraphicProperties(rect, { ...(item(ed, rect).graphic as Shape), fill: '#00ff00' }, false);
    expect(itemAt(scene(), { x: 360, y: 360 }, 2)?.ident).toBe(rect);
    expect(shapeHit({ kind: 'arc', cx: 0, cy: 0, r: 10, start: 0, end: 90 }, { x: 7.07, y: -7.07 }, 1)).toBe(true);
    expect(shapeHit({ kind: 'arc', cx: 0, cy: 0, r: 10, start: 0, end: 90 }, { x: 7.07, y: 7.07 }, 1)).toBe(false);
  });

  it('traço nos selecionados e plano de fundo atrás das linhas e dos símbolos', () => {
    const ed = editor();
    ed.startDrawing('rect');
    click(ed, 60, 60);
    click(ed, 120, 120);
    const [rect] = graphics(ed).map((g) => g.ident) as [string];
    ed.applyStroke(ed.selectedGraphics(), { color: '#0000ff', dash: 'dash' });
    expect(item(ed, rect).graphic).toMatchObject({ color: '#0000ff', dash: 'dash' });
    ed.startDrawing('rect');
    click(ed, 90, 90);
    click(ed, 150, 150);
    const back = graphics(ed)[1]?.ident as string;
    expect(ed.state.scene.items.at(0)?.ident).toBe(rect);
    ed.applyGraphicProperties(back, item(ed, back).graphic as Shape, true);
    expect(ed.state.scene.items.at(0)?.ident).toBe(back);
    ed.undo();
    expect(item(ed, back).object.zLocation).toBeUndefined();
  });

  it('edição de polilinha: inserir, mover e remover vértices', () => {
    const ed = editor();
    ed.startDrawing('polyline');
    click(ed, 60, 60);
    click(ed, 180, 60);
    click(ed, 180, 60);
    const [poly] = graphics(ed).map((g) => g.ident) as [string];
    expect(ed.editVertices()).toBe(true);
    expect(ed.state.overlay.handles).toEqual([
      { x: 60, y: 60 },
      { x: 180, y: 60 },
    ]);
    // Clicar no segmento insere um vértice; arrastar logo em seguida o leva.
    ed.pointerDown(at(120, 61));
    ed.pointerMove(at(120, 90));
    ed.pointerUp(at(120, 90));
    expect(item(ed, poly).graphic).toMatchObject({ points: [0, 0, 60, 30, 120, 0] });
    expect(item(ed, poly).object).toMatchObject({ x1: 60, y1: 60, width: 120, height: 30 });
    // Ctrl+clique remove.
    click(ed, 120, 90, { ctrl: true });
    expect(item(ed, poly).graphic).toMatchObject({ points: [0, 0, 120, 0] });
    ed.escape();
    expect(ed.state.overlay.handles).toBeUndefined();
  });

  it('girar o elemento e depois mover um vértice leva o giro para o desenho', () => {
    const ed = editor();
    ed.startDrawing('line');
    click(ed, 60, 60);
    click(ed, 120, 60);
    const [line] = graphics(ed).map((g) => g.ident) as [string];
    ed.rotateSelection(90);
    const m = item(ed, line).matrix;
    const ends = [
      { x: m[4], y: m[5] },
      { x: m[0] * 60 + m[4], y: m[1] * 60 + m[5] },
    ];
    expect(ends[0]?.x).toBeCloseTo(ends[1]?.x as number);
    ed.setGraphicPoints(line, [ends[0] as { x: number; y: number }, { x: (ends[1]?.x as number) + 30, y: ends[1]?.y as number }], 'Mover vértice');
    expect(item(ed, line).object.rotation).toBeUndefined();
    expect(item(ed, line).graphic).toMatchObject({ kind: 'line' });
  });

  it('texto: um clique põe a caixa e pede a edição; as propriedades mudam texto e tamanho', () => {
    const ed = editor();
    const asked: string[] = [];
    ed.onRequest((r) => r.kind === 'edit-text' && asked.push(r.ident));
    ed.startDrawing('text');
    click(ed, 61, 59);
    expect(asked).toHaveLength(1);
    const ident = asked[0] as string;
    const box = () => findObject(ed.state.page.objects, ident);
    expect(box()).toMatchObject({ kind: 'text-box', x1: 60, y1: 60 });
    const style = { ...readText(box() as never).style, height: 20, frame: true };
    ed.applyTextProperties(ident, { text: 'R_{1}\nlinha 2', style });
    expect(readText(box() as never)).toMatchObject({ text: 'R_{1}\nlinha 2', style: { height: 20, frame: true } });
    expect((box() as { height: number }).height).toBeGreaterThan(40);
  });

  it('símbolo só gráfico da seção symbol-graphics (página da referência)', () => {
    const page = createPage();
    const sym = graphicSymbolXml(24, 12, [{ kind: 'rect', x: 0, y: 0, w: 24, h: 12 }]) as XmlElement;
    sym.attrs.unshift(['ident', 'S7']);
    page.symbols.push(sym);
    page.objects.push({ kind: 'component', ident: 'O1', x1: 60, y1: 60, width: 24, height: 12, symbolRef: 'S7', parameters: [], consts: [], outputs: [], connectors: [], states: [], userData: [], extraChildren: [], extra: [] });
    const ed = new PageEditor(page);
    expect(item(ed, 'O1').symbol.layers[0]?.shapes[0]).toMatchObject({ kind: 'rect', w: 24 });
  });

  it('copiar um elemento gráfico não cria identificação', () => {
    const ed = editor();
    ed.startDrawing('line');
    click(ed, 60, 60);
    click(ed, 120, 60);
    ed.copySelection(0, 60);
    const all = graphics(ed);
    expect(all).toHaveLength(2);
    expect(all[1]?.dki).toBeUndefined();
  });
});
