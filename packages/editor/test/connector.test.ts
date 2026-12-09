import { bindingIndex, commands, type ComponentObject, createComponent, createPage, findObject, loadPage, nextIdent, savePage } from '@sf/document';
import { describe, expect, it } from 'vitest';
import { apply, type ComponentItem, DIR_ANGLE, PageEditor, terminationsFor } from '../src/index.ts';
import { endAt } from '../src/hit.ts';

const FILTER = 'Pneu.Supply.AirFilter'; // A (0, 12) oeste, B (36, 12) leste
const HYD_TANK_LINE = 'Hyd.Supply.BlindPlug';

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

const item = (ed: PageEditor, id: string) => ed.state.scene.components.get(id) as ComponentItem;
const connector = (ed: PageEditor, id: string, key: string) => item(ed, id).connectors.find((c) => c.key === key);

describe('diálogo do conector (5.6)', () => {
  it('ligação pelo nome ou pela ocorrência de um nome repetido', () => {
    const list = [{ ident: 'A' }, { ident: 'B' }, { ident: 'A' }, { ident: 'A' }];
    expect(bindingIndex(list, 'A')).toBe(0);
    expect(bindingIndex(list, 'A#2')).toBe(2);
    expect(bindingIndex(list, 'A#3')).toBe(3);
    expect(bindingIndex(list, 'A#4')).toBe(-1);
    expect(bindingIndex(list, 'C')).toBe(-1);
  });

  it('identificação e terminação vão para o arquivo e voltam', () => {
    const ed = editor();
    const f = place(ed, FILTER, 60, 60);
    ed.applyConnectorProperties(f, 'A', { designation: 'P1', showDesignation: true, termination: 'silencer', terminationAngle: 90 });
    const { page } = loadPage(savePage(ed.state.page));
    const o = findObject(page.objects, f) as ComponentObject;
    expect(o.connectors.find((c) => c.ident === 'A')).toMatchObject({ designation: 'P1', showDesignation: true, termination: 'silencer', terminationAngle: 90 });
    ed.undo();
    expect(connector(ed, f, 'A')?.termination).toBeUndefined();
  });

  it('terminação: só no conector livre e do tipo certo; o conector deixa de receber linha', () => {
    const ed = editor();
    const f = place(ed, FILTER, 60, 60);
    const g = place(ed, FILTER, 200, 60);
    expect(terminationsFor('pneumatic')).toEqual(['silencer', 'plug']);
    expect(terminationsFor('hydraulic')).toEqual(['plug']);
    expect(terminationsFor('electric')).toEqual([]);
    ed.apply('Ligar', (p) => commands.addConnect(p, `${f}.B`, `${g}.A`));
    expect(() => ed.applyConnectorProperties(f, 'B', { termination: 'plug' })).toThrow(/remova a linha/);
    ed.applyConnectorProperties(f, 'A', { termination: 'plug' });
    const a = connector(ed, f, 'A');
    expect(a?.termination?.kind).toBe('plug');
    // O conector do símbolo do bujão fica no ponto do conector.
    const pin = a?.termination?.symbol.connectors[0];
    const at = apply(a?.termination?.matrix ?? [1, 0, 0, 1, 0, 0], { x: pin?.x ?? 0, y: pin?.y ?? 0 });
    expect(at.x).toBeCloseTo(a?.at.x ?? NaN);
    expect(at.y).toBeCloseTo(a?.at.y ?? NaN);
    expect(ed.state.scene.ends.get(`${f}.A`)?.terminated).toBe(true);
    expect(endAt(ed.state.scene, a?.at ?? { x: 0, y: 0 }, 3)).toBeUndefined();
    // Tirar a terminação devolve o conector livre.
    ed.applyConnectorProperties(f, 'A', { termination: undefined });
    expect(endAt(ed.state.scene, a?.at ?? { x: 0, y: 0 }, 3)?.key).toBe(`${f}.A`);
    const h = place(ed, HYD_TANK_LINE, 60, 200);
    expect(() => ed.applyConnectorProperties(h, 'A', { termination: 'silencer' })).toThrow(/não aceita/);
    expect(DIR_ANGLE.n).toBe(270);
  });
});
