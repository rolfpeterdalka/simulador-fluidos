import { createPage, defaultFrameSpec, type FrameSpec, setDrawingFrame, setDrawingSize } from '@sf/document';
import { describe, expect, it } from 'vitest';
import { cellsOf, cellText, designScope, layoutFrame, PageEditor, textScope } from '../src/index.ts';

const A4 = { x: 0, y: 0, w: 840, h: 1188 };
const scope = { markers: { PageNumber: '7' }, page: new Map([['DrawnBy', 'Ana']]), project: new Map([['Client', 'Escola']]) };

function spec(patch: Partial<FrameSpec> = {}): FrameSpec {
  return { ...defaultFrameSpec(), ...patch };
}

describe('desenho do quadro (6.2)', () => {
  it('bordas pelas margens e faixa; carimbo no canto inferior direito do quadro interno', () => {
    const l = layoutFrame(spec(), A4, scope);
    // Margens 15/5/5/5 mm e faixa de 5 mm, em unidades de 0,25 mm.
    expect(l.inner).toEqual({ x: 80, y: 40, w: 840 - 80 - 40, h: 1188 - 80 });
    const t = l.title;
    expect(t && t.x + t.w).toBeCloseTo(l.inner.x + l.inner.w);
    expect(t && t.y + t.h).toBeCloseTo(l.inner.y + l.inner.h);
    expect(t?.w).toBe((25 + 60 + 25 + 30) * 4);
  });

  it('divisões no quadro interno, com rótulos dos dois lados', () => {
    const l = layoutFrame(spec(), A4, scope);
    expect(l.divisions.cols?.stops).toHaveLength(5);
    expect(l.divisions.cols?.stops[0]).toBe(l.inner.x);
    expect(l.divisions.rows?.labels).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    const labels = l.picture.texts.filter((x) => x.text === 'A');
    expect(labels).toHaveLength(2);
    // Sem faixa, as divisões valem para a página, mas não há onde escrever os rótulos.
    const flat = layoutFrame(spec({ band: 0 }), A4, scope);
    expect(flat.divisions.cols?.stops).toHaveLength(5);
    expect(flat.picture.texts.some((x) => x.text === 'A')).toBe(false);
  });

  it('textos das células: fixo, entre aspas, marcador, atributos da página e do projeto', () => {
    expect(cellText('Desenho\n"%PageNumber"\n%PageNumber\nPage.DrawnBy\nProject.Client\n%Unknown', scope)).toBe('Desenho\n%PageNumber\n7\nAna\nEscola\n');
    const l = layoutFrame(spec(), A4, scope);
    expect(l.picture.texts.map((x) => x.text)).toEqual(expect.arrayContaining(['Desenhado por', 'Ana', '7']));
  });

  it('células mescladas cobrem as vizinhas; as que sobram ficam vazias de 1 × 1', () => {
    const t = { ...defaultFrameSpec().title, cols: [10, 10, 10], rows: [5, 5], cells: [{ row: 0, col: 0, rows: 2, cols: 2, text: 'X', halign: 'left' as const, valign: 'middle' as const, height: 2.5 }] };
    const cells = cellsOf(t);
    expect(cells).toHaveLength(3);
    expect(cells.filter((c) => c.text === '')).toEqual([expect.objectContaining({ row: 0, col: 2 }), expect.objectContaining({ row: 1, col: 2 })]);
  });

  it('marcas de dobra só em folhas maiores que A4', () => {
    const small = layoutFrame(spec({ foldMarks: true, centerMarks: false }), A4, scope);
    const big = layoutFrame(spec({ foldMarks: true, centerMarks: false }), { x: 0, y: 0, w: 1680, h: 1188 }, scope);
    expect(big.picture.strokes.length - small.picture.strokes.length).toBe(2);
  });
});

describe('quadro na página do editor', () => {
  it('o quadro próprio ou o herdado entra no estado e dá as divisões da página', () => {
    const page = createPage();
    const editor = new PageEditor(page);
    expect(editor.state.frame).toBeUndefined();
    editor.setEnvironment({ frame: { inherit: false, spec: spec() } });
    expect(editor.state.frame?.layout?.inner.x).toBe(80);
    expect(editor.divisions.cols.stops[0]).toBe(80);
    // Quadro próprio "sem quadro" vence o herdado.
    editor.setPageProperties({ frame: { inherit: false } });
    expect(editor.state.frame).toBeUndefined();
    expect(editor.divisions.cols.stops).toEqual([0, 210, 420, 630, 840]);
    editor.history.undo();
    expect(editor.state.frame).toBeDefined();
  });

  it('o quadro acompanha o tamanho da folha e os atributos da página', () => {
    const page = createPage();
    setDrawingFrame(page.properties, { inherit: false, spec: spec() });
    setDrawingSize(page.properties, 420, 297);
    const editor = new PageEditor(page);
    expect(editor.state.sheet.w).toBe(1680);
    expect(editor.state.frame?.layout?.inner.w).toBe(1680 - 80 - 40);
    editor.setPageProperties({ attributes: [{ name: 'DrawnBy', value: 'Rui' }] });
    expect(editor.state.frame?.layout?.picture.texts.some((t) => t.text === 'Rui')).toBe(true);
    expect(textScope(editor.state.page).page.get('DrawnBy')).toBe('Rui');
  });

  it('mudar o módulo M reescala os símbolos; os novos entram na escala dele', () => {
    const editor = new PageEditor(createPage());
    editor.resize({ width: 800, height: 600 });
    const a = editor.insert('ET.Basic.Resistor', { x: 300, y: 300 });
    editor.setPageProperties({ module: 3 });
    expect(editor.moduleScale).toBe(2);
    const o = editor.state.scene.components.get(a)?.object;
    expect([o?.scaleX, o?.scaleY]).toEqual([2, 2]);
    const b = editor.insert('ET.Basic.Resistor', { x: 500, y: 300 });
    expect(editor.state.scene.components.get(b)?.object.scaleX).toBe(2);
    editor.history.undo();
    editor.history.undo();
    expect(editor.state.scene.components.get(a)?.object.scaleX ?? 1).toBe(1);
  });
});

describe('escopo do editor de quadros (6.2)', () => {
  it('variáveis mostram o próprio nome e atributos o nome exibido', () => {
    const d = designScope([{ name: 'Title', label: 'Título', value: '' }]);
    const text = ['Page.Title', '%PageNumber', 'Page.Outro', 'Project.Client', '"Fixo"'].join('\n');
    expect(cellText(text, d).split('\n')).toEqual(['‹Título›', '%PageNumber', '‹Outro›', '‹Client›', 'Fixo']);
  });
});
