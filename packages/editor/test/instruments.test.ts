import { commands, createComponent, createPage, type InstrumentObject, loadPage, nextIdent, pageToXml } from '@sf/document';
import { describe, expect, it } from 'vitest';
import { DEFAULT_QUANTITIES, type EditorRequest, type FrameReader, instrumentItem, instrumentText, instrumentValue, PageEditor, type Point } from '../src/index.ts';
import { toScreen } from '../src/viewport.ts';

const R = 'ET.Basic.Resistor';
const SUPPLY = 'Pneu.Supply.AirSupply';

const input = (screen: Point) => ({ screen, button: 0, shift: false, ctrl: false, alt: false });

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

const at = (ed: PageEditor, id: string, name: string): Point => {
  const k = ed.state.scene.components.get(id)?.connectors.find((c) => c.name === name);
  if (!k) throw new Error(`${id}.${name}`);
  return k.at;
};
const screen = (ed: PageEditor, p: Point) => toScreen(ed.state.view, p);
const click = (ed: PageEditor, p: Point) => {
  ed.pointerDown(input(screen(ed, p)));
  ed.pointerUp(input(screen(ed, p)));
};
const drag = (ed: PageEditor, from: Point, to: Point) => {
  ed.pointerDown(input(screen(ed, from)));
  ed.pointerMove(input(screen(ed, { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 })));
  ed.pointerMove(input(screen(ed, to)));
  ed.pointerUp(input(screen(ed, to)));
};
const instruments = (ed: PageEditor) => ed.state.page.objects.filter((o): o is InstrumentObject => o.kind === 'instrument');
const only = (ed: PageEditor) => {
  const list = instruments(ed);
  expect(list).toHaveLength(1);
  return list[0] as InstrumentObject;
};
const center = (ed: PageEditor, id: string) => {
  const b = ed.instrumentItem(id)?.box;
  if (!b) throw new Error(id);
  return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
};

/** Dois resistores lado a lado ligados por uma linha reta de O1.n a O2.p. */
function twoResistors(ed: PageEditor): [string, string] {
  const a = place(ed, R, 100, 200);
  const n = at(ed, a, 'n');
  const p0 = at(ed, a, 'p');
  const b = place(ed, R, 100 + (n.x - p0.x) + 80, 200 - (n.y - p0.y));
  const p = at(ed, b, 'p');
  ed.apply('Ligar', (pg) => commands.addConnect(pg, `${a}.n`, `${b}.p`, [{ x: 0, y: 0 }, { x: p.x - n.x, y: p.y - n.y }]));
  return [a, b];
}

describe('instrumentos virtuais (9.2)', () => {
  it('voltímetro: mostrador e duas pontas; a mesma extremidade não serve duas vezes; vai para o arquivo e volta', () => {
    const ed = editor();
    const r = place(ed, R, 100, 100);
    ed.startInstrument('voltage');
    click(ed, { x: 400, y: 40 });
    expect(instruments(ed)).toHaveLength(0);
    expect(ed.state.overlay.instrument?.object.x1).toBeDefined();
    click(ed, at(ed, r, 'p'));
    click(ed, at(ed, r, 'p'));
    expect(instruments(ed)).toHaveLength(0);
    click(ed, at(ed, r, 'n'));
    const o = only(ed);
    expect(o).toMatchObject({ quantity: 'voltage', red: `${r}.p`, black: `${r}.n` });
    expect([...ed.state.selection]).toEqual([o.ident]);
    expect(ed.busy).toBe(false);
    expect(ed.state.overlay.instrument).toBeUndefined();
    // Uma entrada de desfazer para a inserção inteira.
    ed.undo();
    expect(instruments(ed)).toHaveLength(0);
    ed.redo();
    const xml = pageToXml(ed.state.page);
    expect(xml).toContain(`<virtual-instrument ident="${o.ident}"`);
    expect(xml).toContain(`red="${r}.p" black="${r}.n"`);
    expect(loadPage(xml).page.objects.find((x) => x.kind === 'instrument')).toEqual(o);
  });

  it('universal: a primeira ponta escolhe a grandeza; ponta proibida não entra; Esc cancela', () => {
    const ed = editor();
    const r = place(ed, R, 100, 100);
    const s = place(ed, SUPPLY, 300, 200);
    ed.startInstrument();
    click(ed, { x: 400, y: 40 });
    click(ed, at(ed, s, 'A'));
    expect(only(ed)).toMatchObject({ quantity: 'pressure', red: `${s}.A` });
    expect(only(ed).black).toBeUndefined();
    // Manômetro num conector elétrico: cursor proibido e o clique não prende.
    ed.startInstrument('pressure');
    click(ed, { x: 600, y: 40 });
    ed.pointerMove(input(screen(ed, at(ed, r, 'p'))));
    expect(ed.state.cursor).toBe('not-allowed');
    expect(ed.state.overlay.target?.ok).toBe(false);
    click(ed, at(ed, r, 'p'));
    expect(instruments(ed)).toHaveLength(1);
    ed.escape();
    expect(ed.busy).toBe(false);
    expect(ed.state.overlay.instrument).toBeUndefined();
    expect(instruments(ed)).toHaveLength(1);
    // Universal no elétrico: tensão, pede a segunda ponta.
    ed.startInstrument();
    click(ed, { x: 600, y: 40 });
    click(ed, at(ed, r, 'p'));
    expect(ed.busy).toBe(true);
    click(ed, at(ed, r, 'n'));
    expect(instruments(ed)[1]).toMatchObject({ quantity: 'voltage', red: `${r}.p`, black: `${r}.n` });
  });

  it('sobre uma linha, a ponta vai para a extremidade aceita mais perto; corrente não fica em derivação', () => {
    const ed = editor();
    const [a, b] = twoResistors(ed);
    const n = at(ed, a, 'n');
    const p = at(ed, b, 'p');
    ed.startInstrument('current');
    click(ed, { x: 400, y: 40 });
    click(ed, { x: n.x + (p.x - n.x) * 0.3, y: n.y + (p.y - n.y) * 0.3 });
    expect(only(ed)).toMatchObject({ quantity: 'current', red: `${a}.n` });
    // Derivação no meio da linha: serve para a tensão, não para a corrente.
    const mid = { x: (n.x + p.x) / 2, y: (n.y + p.y) / 2 };
    ed.placeJunction(mid);
    const j = ed.state.page.objects.find((o) => o.kind === 'junction');
    expect(j).toBeDefined();
    const jAt = { x: j?.kind === 'junction' ? j.x1 : 0, y: j?.kind === 'junction' ? j.y1 : 0 };
    ed.startInstrument('current');
    click(ed, { x: 600, y: 40 });
    ed.pointerMove(input(screen(ed, jAt)));
    expect(ed.state.overlay.target?.ok).toBe(false);
    ed.escape();
    ed.startInstrument('voltage');
    click(ed, { x: 600, y: 40 });
    click(ed, jAt);
    click(ed, at(ed, a, 'p'));
    expect(instruments(ed)[1]).toMatchObject({ red: `${j?.kind === 'junction' ? j.ident : ''}.1`, black: `${a}.p` });
  });

  it('leitura pela convenção de sinal: vermelha menos preta; fluxo da vermelha para a preta; pressão relativa', () => {
    const ports: Record<string, Record<string, { effort?: number; flow?: number }>> = {
      O1: { p: { effort: 12, flow: 0.5 }, n: { effort: 2, flow: -0.5 } },
      O3: { A: { effort: 6e5, flow: 1e-3 } },
    };
    const read: FrameReader = { values: () => undefined, port: (ident, c) => ports[ident]?.[c], node: (end) => (end === 'J1.1' ? 5 : undefined), pAtm: 1e5 };
    const o = (x: Partial<InstrumentObject>): InstrumentObject => ({ kind: 'instrument', ident: 'O9', x1: 0, y1: 0, extra: [], ...x });
    const v = (x: Partial<InstrumentObject>) => instrumentValue(o(x), read);
    expect(v({ quantity: 'voltage', red: 'O1.p', black: 'O1.n' })).toBe(10);
    expect(v({ quantity: 'voltage', red: 'O1.n', black: 'O1.p' })).toBe(-10);
    expect(v({ quantity: 'voltage', red: 'J1.1', black: 'O1.n' })).toBe(3);
    expect(v({ quantity: 'voltage', red: 'O1.p' })).toBeUndefined();
    expect(v({ quantity: 'current', red: 'O1.p' })).toBe(0.5);
    expect(v({ quantity: 'current', black: 'O1.p' })).toBe(-0.5);
    expect(v({ quantity: 'pressure', red: 'O3.A' })).toBe(5e5);
    expect(v({ quantity: 'flow', red: 'O3.A' })).toBe(1e-3);
    expect(v({})).toBeUndefined();
    const text = (x: Partial<InstrumentObject>, r?: FrameReader) => instrumentText(instrumentItem(o(x), new Map()), DEFAULT_QUANTITIES, r);
    expect(text({ quantity: 'voltage', red: 'O1.p', black: 'O1.n' }, read)).toBe('U = 10,00 V');
    expect(text({ quantity: 'voltage', red: 'O1.p', black: 'O1.n', showSymbol: false }, read)).toBe('10,00 V');
    expect(text({ quantity: 'voltage', red: 'O1.p', black: 'O1.n', showUnit: false }, read)).toBe('U = 10,00');
    expect(text({ quantity: 'pressureDifference' })).toBe('Δp = – – – bar');
    expect(text({})).toBe('—');
  });

  it('as pontas acompanham o componente, vão para as cópias e saem com ele', () => {
    const ed = editor();
    const r = place(ed, R, 100, 100);
    ed.startInstrument('voltage');
    click(ed, { x: 400, y: 40 });
    click(ed, at(ed, r, 'p'));
    click(ed, at(ed, r, 'n'));
    const id = only(ed).ident;
    ed.setSelection([r]);
    ed.moveSelection(20, 0);
    expect(ed.instrumentItem(id)?.red?.at).toEqual(at(ed, r, 'p'));
    ed.setSelection([r, id]);
    ed.copySelection(0, 200);
    const copy = instruments(ed).find((o) => o.ident !== id);
    const copied = [...ed.state.selection].find((x) => x !== copy?.ident) as string;
    expect(copy).toMatchObject({ red: `${copied}.p`, black: `${copied}.n` });
    ed.setSelection([r]);
    ed.deleteSelection();
    const left = instruments(ed).find((o) => o.ident === id);
    expect(left?.red).toBeUndefined();
    expect(left?.black).toBeUndefined();
  });

  it('na edição: a ponta do instrumento selecionado se arrasta; Del apaga', () => {
    const ed = editor();
    const r = place(ed, R, 100, 100);
    const r2 = place(ed, R, 100, 300);
    ed.startInstrument('voltage');
    click(ed, { x: 400, y: 40 });
    click(ed, at(ed, r, 'p'));
    click(ed, at(ed, r, 'n'));
    const id = only(ed).ident;
    drag(ed, at(ed, r, 'n'), at(ed, r2, 'n'));
    expect(only(ed).black).toBe(`${r2}.n`);
    // Fora de um alvo, a ponta volta para onde estava.
    drag(ed, at(ed, r2, 'n'), { x: 700, y: 500 });
    expect(only(ed).black).toBe(`${r2}.n`);
    ed.setSelection([id]);
    ed.deleteSelection();
    expect(instruments(ed)).toHaveLength(0);
  });

  it('na simulação: inserir sem selecionar; clique pede as propriedades; arrastar move o mostrador e as pontas', () => {
    const ed = editor();
    const r = place(ed, R, 100, 100);
    const r2 = place(ed, R, 100, 300);
    ed.setSimulating(true);
    const requests: EditorRequest[] = [];
    ed.onRequest((x) => requests.push(x));
    ed.startInstrument('current');
    click(ed, { x: 400, y: 40 });
    click(ed, at(ed, r, 'p'));
    const id = only(ed).ident;
    expect(ed.state.selection.size).toBe(0);
    click(ed, center(ed, id));
    expect(requests).toEqual([{ kind: 'instrument', ident: id }]);
    const x1 = only(ed).x1;
    drag(ed, center(ed, id), { x: center(ed, id).x + 7 * ed.grid, y: center(ed, id).y });
    expect(only(ed).x1).toBe(x1 + 7 * ed.grid);
    expect(requests).toHaveLength(1);
    drag(ed, at(ed, r, 'p'), at(ed, r2, 'p'));
    expect(only(ed).red).toBe(`${r2}.p`);
    expect(ed.instrumentUnder(screen(ed, at(ed, r2, 'p')))).toBe(id);
    ed.deleteInstrument(id);
    expect(instruments(ed)).toHaveLength(0);
  });
});
