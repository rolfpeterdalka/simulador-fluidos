import { commands, type ConnectObject, createComponent, createPage, type LineObject, loadPage, nextIdent, savePage } from '@sf/document';
import { describe, expect, it } from 'vitest';
import { IDEAL_LINE, type LineItem, type LineModel, PageEditor, type Point, type PointerInput } from '../src/index.ts';

const FILTER = 'Pneu.Supply.AirFilter'; // 36 × 24; A (0, 12) oeste, B (36, 12) leste
const ORIFICE = 'Hyd.FlowValve.Orifice01';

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

const input = (x: number, y: number): PointerInput => ({ screen: { x, y }, button: 0, shift: false, ctrl: false, alt: false });

function drag(ed: PageEditor, from: [number, number], to: [number, number]): void {
  ed.pointerDown(input(...from));
  ed.pointerMove(input(from[0] + (to[0] - from[0]) / 2, from[1] + (to[1] - from[1]) / 2 + 5));
  ed.pointerMove(input(...to));
  ed.pointerUp(input(...to));
}

function click(ed: PageEditor, x: number, y: number): void {
  ed.pointerMove(input(x, y));
  ed.pointerDown(input(x, y));
  ed.pointerUp(input(x, y));
}

const at = (x: number, y: number): Point => ({ x, y });
const connects = (ed: PageEditor) => ed.state.page.objects.filter((o): o is ConnectObject => o.kind === 'connect');
const connect = (ed: PageEditor, ident: string) => connects(ed).find((c) => c.ident === ident);
const lineObjects = (ed: PageEditor) => ed.state.page.objects.filter((o): o is LineObject => o.kind === 'line');
const line = (ed: PageEditor, ident: string) => ed.state.scene.byIdent.get(ident) as LineItem;
const orthogonal = (pts: readonly Point[]) => pts.every((p, i) => i === 0 || p.x === (pts[i - 1] as Point).x || p.y === (pts[i - 1] as Point).y);
const modelOf = (ed: PageEditor, ident: string, id: string) => ed.lineFields(ident)?.models.find((m) => m.id === id) as LineModel;

/** Dois filtros ligados: O1.B em (96, 72), O2.A em (180, 72 + dy). */
function wired(dy = 0): PageEditor {
  const ed = editor();
  place(ed, FILTER, 60, 60);
  place(ed, FILTER, 180, 60 + dy);
  drag(ed, [96, 72], [180, 72 + dy]);
  return ed;
}

const ID = 'O1.B_O2.A';

describe('propriedades da linha (5.5)', () => {
  it('aparência e camada ficam na ligação, vão ao arquivo e voltam, e se desfazem numa edição', () => {
    const ed = wired();
    const look = { color: '#FFE00000', width: 2, dash: 'dash' as const, startCap: 'arrow1', endCap: 'ortho1' };
    ed.applyLineProperties(ID, { look, layer: '2' });
    expect(connect(ed, ID)).toMatchObject({ look, layerRef: '2' });
    expect(lineObjects(ed)).toHaveLength(0);
    const xml = new TextDecoder().decode(savePage(ed.state.page, { compress: false }));
    expect(xml).toContain('pen-width="2"');
    expect(xml).toContain('layer-ref="2"');
    const again = loadPage(xml).page.objects.find((o) => o.kind === 'connect');
    expect(again).toMatchObject({ look, layerRef: '2' });
    ed.applyLineProperties(ID, { layer: '1' });
    expect(connect(ed, ID)?.layerRef).toBeUndefined();
    ed.undo();
    ed.undo();
    expect(connect(ed, ID)?.look).toBeUndefined();
  });

  it('modelo físico e documentação criam o objeto <line>; ideal e sem documentação ele sai', () => {
    const ed = wired();
    const f = ed.lineFields(ID);
    expect(f?.domain).toBe('pneumatic');
    expect(f?.models.map((m) => m.id)).toEqual(['ideal', 'long-resistance', 'long', 'separator']);
    expect(f?.model).toBe(IDEAL_LINE);
    ed.applyLineProperties(ID, { designation: 'T1', partNumber: 'PUN-6', model: modelOf(ed, ID, 'long'), params: new Map([['L', { value: '2', unit: 'm' }]]) });
    const [l] = lineObjects(ed);
    expect(l).toMatchObject({ objectRef: 'Pneu.Supply.LongLine', dki: { designation: { value: 'T1' } } });
    expect(l?.parameters).toContainEqual({ ident: 'model-type', value: '2' });
    expect(l?.consts).toContainEqual({ ident: 'L', value: '2', unit: 'm' });
    expect(connect(ed, ID)?.lineRef).toBe(l?.ident);
    const objects = ed.state.page.objects;
    expect(objects[objects.indexOf(l as LineObject) + 1]).toBe(connect(ed, ID));
    expect(ed.lineFields(ID)).toMatchObject({ model: { id: 'long' }, doc: { designation: 'T1', partNumber: 'PUN-6' } });
    const page = loadPage(savePage(ed.state.page)).page;
    expect(page.objects.find((o) => o.kind === 'line')).toMatchObject({ objectRef: 'Pneu.Supply.LongLine' });

    ed.applyLineProperties(ID, { model: IDEAL_LINE });
    expect(lineObjects(ed)[0]).toMatchObject({ parameters: [], consts: [] });
    expect(lineObjects(ed)[0]?.objectRef).toBeUndefined();
    ed.applyLineProperties(ID, { designation: '', partNumber: '' });
    expect(lineObjects(ed)).toHaveLength(0);
    expect(connect(ed, ID)?.lineRef).toBeUndefined();
    ed.undo();
    ed.undo();
    expect(lineObjects(ed)[0]?.objectRef).toBe('Pneu.Supply.LongLine');
  });

  it('linhas hidráulicas oferecem tubo e mangueira; um modelo do arquivo fora da lista fica como está', () => {
    const ed = editor();
    place(ed, ORIFICE, 60, 60);
    place(ed, ORIFICE, 180, 60);
    ed.apply('Ligar', (p) => commands.addConnect(p, 'O1.B', 'O2.A'));
    expect(ed.lineFields(ID)?.models.map((m) => m.id)).toEqual(['ideal', 'pipe', 'pipe-simple', 'hose']);
    ed.apply('Modelo', (p) => {
      commands.ensureLineObject(p, ID, 'O9');
      commands.setLineModel(p, 'O9', 'Hyd.Supply.StraightPipe');
      commands.setParameter(p, 'O9', 'model-type', '0');
    });
    const f = ed.lineFields(ID);
    expect(f?.model).toMatchObject({ id: 'file', classId: 'Hyd.Supply.StraightPipe' });
    expect(f?.models.at(-1)?.id).toBe('file');
    ed.applyLineProperties(ID, { description: 'Retorno' });
    expect(lineObjects(ed)[0]).toMatchObject({ objectRef: 'Hyd.Supply.StraightPipe', dki: { description: 'Retorno' } });
    expect(lineObjects(ed)[0]?.parameters).toContainEqual({ ident: 'model-type', value: '0' });
  });

  it('a derivação passa a aparência aos dois trechos e o modelo ao primeiro; unir e excluir cuidam do modelo', () => {
    const ed = wired();
    ed.applyLineProperties(ID, { look: { dash: 'dash' }, model: modelOf(ed, ID, 'long') });
    const ref = connect(ed, ID)?.lineRef;
    ed.startSetConnector();
    click(ed, 121, 73);
    expect(connect(ed, 'O1.B_J1.1')).toMatchObject({ look: { dash: 'dash' }, lineRef: ref });
    expect(connect(ed, 'J1.1_O2.A')).toMatchObject({ look: { dash: 'dash' } });
    expect(connect(ed, 'J1.1_O2.A')?.lineRef).toBeUndefined();
    ed.setSelection(['J1']);
    ed.deleteSelection();
    expect(connects(ed)).toHaveLength(1);
    expect(connect(ed, ID)).toMatchObject({ look: { dash: 'dash' }, lineRef: ref });
    expect(lineObjects(ed)).toHaveLength(1);
    ed.setSelection([ID]);
    ed.deleteSelection();
    expect(connects(ed)).toHaveLength(0);
    expect(lineObjects(ed)).toHaveLength(0);
  });

  it('ligação reta: um segmento de ponta a ponta que acompanha os componentes; desligar traça de novo', () => {
    const ed = wired(30);
    expect(line(ed, ID).points.length).toBeGreaterThan(2);
    ed.applyLineProperties(ID, { look: { straight: true } });
    expect(line(ed, ID).points).toEqual([at(96, 72), at(180, 102)]);
    expect(connect(ed, ID)?.points).toEqual([at(0, 0), at(84, 30)]);
    drag(ed, [198, 102], [198, 132]);
    expect(line(ed, ID).points).toEqual([at(96, 72), at(180, 132)]);
    expect(connect(ed, ID)?.points).toHaveLength(2);
    ed.applyLineProperties(ID, { look: {} });
    expect(connect(ed, ID)?.look).toBeUndefined();
    expect(line(ed, ID).points.length).toBeGreaterThan(2);
    expect(orthogonal(line(ed, ID).points)).toBe(true);
  });
});
