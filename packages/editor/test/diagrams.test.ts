import { commands, createComponent, createPage, type DiagramObject, loadPage, nextIdent, pageToXml } from '@sf/document';
import { describe, expect, it } from 'vitest';
import {
  DIAGRAM_CLASS,
  DIAGRAM_H,
  DIAGRAM_W,
  type DiagramData,
  type DiagramSeries,
  diagramCsv,
  diagramInterval,
  diagramLayout,
  diagramOutputs,
  type EditorRequest,
  nextTraceColor,
  PageEditor,
  type Point,
  seriesAt,
  TRACE_COLORS,
} from '../src/index.ts';
import { toScreen } from '../src/viewport.ts';

const CYL = 'Pneu.Actuator.CYL_CONF';

const input = (screen: Point, shift = false) => ({ screen, button: 0, shift, ctrl: false, alt: false });

function editor(): PageEditor {
  const ed = new PageEditor(createPage());
  ed.setView({ zoom: 1, x: 0, y: 0 });
  return ed;
}

function place(ed: PageEditor, classId: string, x1: number, y1: number): string {
  const ident = nextIdent(ed.state.page.objects, 'O');
  ed.apply('Inserir', (p) => commands.addObject(p, createComponent(classId, { ident, x1, y1 })));
  return ident;
}

const screen = (ed: PageEditor, p: Point) => toScreen(ed.state.view, p);
const drag = (ed: PageEditor, from: Point, to: Point, shift = false) => {
  ed.pointerDown(input(screen(ed, from), shift));
  ed.pointerMove(input(screen(ed, { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }), shift));
  ed.pointerMove(input(screen(ed, to), shift));
  ed.pointerUp(input(screen(ed, to), shift));
};
const diagrams = (ed: PageEditor) => ed.state.page.objects.filter((o): o is DiagramObject => o.kind === 'diagram');
const diagram = (ed: PageEditor, ident: string) => {
  const d = ed.diagramItem(ident)?.object;
  if (!d) throw new Error(ident);
  return d;
};
const middle = (ed: PageEditor, ident: string): Point => {
  const b = (ed.state.scene.byIdent.get(ident) ?? ed.state.scene.components.get(ident))?.bounds;
  if (!b) throw new Error(ident);
  return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
};

/** Registro de mentira: curvas fixas por "objeto.saída". */
function fakeData(time: number, curves: Record<string, [number[], number[]]>): DiagramData {
  return {
    time,
    series: (object, output) => {
      const c = curves[`${object}.${output}`];
      return c ? { t: Float64Array.from(c[0]), v: Float64Array.from(c[1]), n: c[0].length } : undefined;
    },
  };
}

describe('diagrama de estados (9.3)', () => {
  it('inserir pela biblioteca: centrado com o canto na grade e selecionado; arquivo de ida e volta', () => {
    const ed = editor();
    const c = place(ed, CYL, 60, 60);
    const d = ed.insert(DIAGRAM_CLASS, { x: 400, y: 300 });
    const o = diagram(ed, d);
    expect(o).toMatchObject({ x1: 162, y1: 198, width: DIAGRAM_W, height: DIAGRAM_H, traces: [] });
    expect([...ed.state.selection]).toEqual([d]);
    expect(ed.state.insert).toBeUndefined();
    ed.setDiagramTraces(d, c, [{ object: c, output: 'x', color: '#c50f1f' }, { object: c, output: 'v' }]);
    ed.applyDiagram(d, { autoScroll: true, window: 5, columns: 'description quantity', logFile: 'reg.csv', logStep: 0.005, color: '#202020', fill: '#fffff0', autoFit: false, start: 1, end: 4 });
    const saved = diagram(ed, d);
    const xml = pageToXml(ed.state.page);
    expect(xml).toContain(`<state-diagram ident="${d}"`);
    expect(xml).toContain('<trace object="O1" output="x" color="#c50f1f"/>');
    expect(loadPage(xml).page.objects.find((x) => x.kind === 'diagram')).toEqual(saved);
    ed.undo();
    ed.undo();
    expect(diagram(ed, d).traces).toEqual([]);
  });

  it('soltar um componente sobre o diagrama pede a escolha das grandezas e não o move; a escolha refaz as curvas dele', () => {
    const ed = editor();
    const c = place(ed, CYL, 60, 60);
    const other = place(ed, CYL, 60, 400);
    const d = ed.insert(DIAGRAM_CLASS, { x: 700, y: 300 });
    ed.setDiagramTraces(d, other, [{ object: other, output: 'F' }]);
    const asked: EditorRequest[] = [];
    ed.onRequest((r) => asked.push(r));
    const before = ed.state.scene.components.get(c)?.object;
    ed.setSelection([]);
    drag(ed, middle(ed, c), middle(ed, d));
    expect(asked).toEqual([{ kind: 'diagram-traces', diagram: d, component: c }]);
    expect(ed.state.scene.components.get(c)?.object).toBe(before);
    expect(ed.state.overlay).toEqual({});

    ed.setDiagramTraces(d, c, [{ object: c, output: 'x', color: '#ff0000' }, { object: c, output: 'v', color: '#00ff00' }]);
    expect(diagram(ed, d).traces.map((t) => `${t.object}.${t.output}`)).toEqual([`${other}.F`, `${c}.x`, `${c}.v`]);
    ed.applyDiagram(d, { traces: diagram(ed, d).traces.map((t) => (t.output === 'v' ? { ...t, style: 'dash' as const, width: 2 } : t)) });
    // De novo: x sai, v fica com o estilo e a cor nova.
    ed.setDiagramTraces(d, c, [{ object: c, output: 'v', color: '#0000ff' }]);
    expect(diagram(ed, d).traces).toEqual([{ object: other, output: 'F' }, { object: c, output: 'v', color: '#0000ff', style: 'dash', width: 2 }]);
    // Com Shift, arrastar copia, como sempre.
    asked.length = 0;
    drag(ed, middle(ed, c), middle(ed, d), true);
    expect(asked).toEqual([]);
  });

  it('arrastar o diagrama o move; apagar o componente tira as curvas; copiar junto leva as curvas para a cópia', () => {
    const ed = editor();
    const c = place(ed, CYL, 60, 60);
    const d = ed.insert(DIAGRAM_CLASS, { x: 700, y: 300 });
    ed.setDiagramTraces(d, c, [{ object: c, output: 'x' }]);
    const at = diagram(ed, d);
    ed.setSelection([]);
    drag(ed, { x: at.x1 + 20, y: at.y1 + 20 }, { x: at.x1 + 20 + 7 * ed.grid, y: at.y1 + 20 });
    expect(diagram(ed, d).x1).toBe(at.x1 + 7 * ed.grid);
    expect([...ed.state.selection]).toEqual([d]);

    ed.setSelection([c, d]);
    ed.copySelection(0, 600);
    const copies = diagrams(ed).filter((x) => x.ident !== d);
    expect(copies).toHaveLength(1);
    const copy = copies[0] as DiagramObject;
    expect(copy.traces[0]?.object).not.toBe(c);
    expect(ed.state.scene.components.has(copy.traces[0]?.object ?? '')).toBe(true);

    ed.setSelection([d]);
    ed.copySelection(0, 1200);
    expect(diagrams(ed).find((x) => x.ident !== d && x.ident !== copy.ident)?.traces).toEqual([{ object: c, output: 'x' }]);

    ed.setSelection([c]);
    ed.deleteSelection();
    expect(diagram(ed, d).traces).toEqual([]);
  });

  it('grandezas oferecidas: as do Anexo A com índice de diagrama, na ordem; válvulas com a posição de comutação', () => {
    expect(diagramOutputs(CYL).map((o) => o.output)).toEqual(['x', 'v', 'a', 'F', 'F_spring']);
    expect(diagramOutputs(CYL)[0]).toMatchObject({ unit: 'mm', discrete: false });
    expect(diagramOutputs('Hyd.DirectionalValve.FourPins')[0]).toMatchObject({ output: 'PIC_x', discrete: true });
    expect(diagramOutputs('?')).toEqual([]);
  });

  it('intervalo exibido, faixas das curvas visíveis e cores novas', () => {
    const base: DiagramObject = { kind: 'diagram', ident: 'D', x1: 0, y1: 0, width: 480, height: 200, traces: [], extra: [] };
    expect(diagramInterval(base, 3)).toEqual([0, 3]);
    expect(diagramInterval(base, undefined)).toEqual([0, 10]);
    expect(diagramInterval({ ...base, autoScroll: true, window: 2 }, 5)).toEqual([3, 5]);
    expect(diagramInterval({ ...base, autoScroll: true, window: 2 }, 1)).toEqual([0, 2]);
    expect(diagramInterval({ ...base, autoFit: false, start: 1, end: 4 }, 9)).toEqual([1, 4]);
    expect(diagramInterval({ ...base, autoFit: false, start: 4, end: 1 }, 9)).toEqual([4, 5]);

    const traces = [{ object: 'O1', output: 'x' }, { object: 'O1', output: 'v', hidden: true }, { object: 'O2', output: 'x' }];
    const layout = diagramLayout({ ...base, traces });
    expect(layout.rows.map((r) => r.trace.output)).toEqual(['x', 'x']);
    expect(layout.rows[0]?.band.h).toBeCloseTo(layout.rows[1]?.band.h ?? 0, 9);
    expect(layout.columns.map((c) => c.kind)).toEqual(['designation', 'quantity']);
    expect(diagramLayout({ ...base, columns: '' }).columns).toEqual([]);
    expect(diagramLayout({ ...base, columns: '' }).plot.x).toBeLessThan(layout.plot.x);

    expect(nextTraceColor({ ...base, traces })).toBe(TRACE_COLORS[3]);
    expect(nextTraceColor({ ...base, traces: [{ object: 'O1', output: 'x', color: TRACE_COLORS[0] as string }] }, [TRACE_COLORS[1] as string])).toBe(TRACE_COLORS[2]);
  });

  it('arquivo de registro: ponto e vírgula, vírgula decimal, unidade de exibição, uma linha por incremento', () => {
    const ed = editor();
    const c = place(ed, CYL, 60, 60);
    const d = ed.insert(DIAGRAM_CLASS, { x: 700, y: 300 });
    ed.setDiagramTraces(d, c, [{ object: c, output: 'x' }, { object: c, output: 'F' }]);
    const data = fakeData(1, { [`${c}.x`]: [[0, 0.5, 1], [0, 0.05, 0.1]] });
    const csv = diagramCsv(diagram(ed, d), ed.state.scene, data, 0.25);
    expect(csv.split('\r\n')).toEqual([`t [s];${c}.x [mm];${c}.F [N]`, '0;0;', '0,25;25;', '0,5;50;', '0,75;75;', '1;100;', '']);
    const s: DiagramSeries = { t: Float64Array.from([0, 1]), v: Float64Array.from([2, 2]), n: 2, tail: { t: 3, v: 2 } };
    expect(seriesAt(s, 2)).toBe(2);
    expect(seriesAt({ ...s, v: Float64Array.from([0, 1]) }, 0.25)).toBeCloseTo(0.25, 12);
  });
});
