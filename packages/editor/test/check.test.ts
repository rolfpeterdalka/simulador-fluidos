import { commands, type ConnectObject, createComponent, createPage, type LineObject, nextIdent } from '@sf/document';
import { describe, expect, it } from 'vitest';
import { type CheckCode, PageEditor, type PointerInput } from '../src/index.ts';

const FILTER = 'Pneu.Supply.AirFilter'; // 36 × 24; A (0, 12) oeste, rótulo 1; B (36, 12) leste, rótulo 2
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

/** Dois filtros ligados: O1.B em (96, 72), O2.A em (180, 72). */
function wired(): PageEditor {
  const ed = editor();
  place(ed, FILTER, 60, 60);
  place(ed, FILTER, 180, 60);
  drag(ed, [96, 72], [180, 72]);
  return ed;
}

const ID = 'O1.B_O2.A';
const of = (ed: PageEditor, code: CheckCode, options: Parameters<PageEditor['check']>[0] = {}) => ed.check(options).filter((m) => m.code === code);
const connects = (ed: PageEditor) => ed.state.page.objects.filter((o): o is ConnectObject => o.kind === 'connect');

describe('verificar desenho (5.14)', () => {
  it('acusa conectores abertos por componente; linha ou terminação fecham', () => {
    const ed = wired();
    expect(connects(ed).map((c) => c.ident ?? `${c.con1}_${c.con2}`)).toEqual([ID]);
    const open = of(ed, 'open-pneumatic');
    expect(open.map((m) => m.objects)).toEqual([['O1'], ['O2']]);
    expect(open[0]?.text).toMatch(/\(O1\) tem o conector 1 aberto\.$/);
    expect(open[1]?.text).toMatch(/\(O2\) tem o conector 2 aberto\.$/);
    ed.apply('Terminação', (p) => commands.setConnectorProperties(p, 'O1', 'A', { termination: 'silencer' }));
    expect(of(ed, 'open-pneumatic').map((m) => m.objects)).toEqual([['O2']]);
  });

  it('acusa identificações duplicadas, mas não as automáticas', () => {
    const ed = wired();
    ed.apply('Identificação', (p) => {
      commands.setDesignation(p, 'O1', '1Z1');
      commands.setDesignation(p, 'O2', '1Z1');
    });
    expect(of(ed, 'duplicate-designation')).toEqual([{ code: 'duplicate-designation', text: 'A identificação 1Z1 aparece 2 vezes.', objects: ['O1', 'O2'] }]);
    expect(of(ed, 'open-pneumatic')[0]?.text).toBe('1Z1 tem o conector 1 aberto.');
    ed.apply('Identificação', (p) => {
      commands.setDesignation(p, 'O1', '?1', true);
      commands.setDesignation(p, 'O2', '?1', true);
    });
    expect(of(ed, 'duplicate-designation')).toEqual([]);
  });

  it('acusa objetos sobrepostos (a partir de 25 % do menor) e fora da folha', () => {
    const ed = editor();
    place(ed, FILTER, 60, 60);
    place(ed, FILTER, 70, 64);
    place(ed, FILTER, 200, 60);
    place(ed, FILTER, 230, 60); // cobre só 6 de 36 de largura do anterior
    expect(of(ed, 'overlapping-objects').map((m) => m.objects)).toEqual([['O1', 'O2']]);
    place(ed, FILTER, -20, 60);
    expect(of(ed, 'outside-sheet').map((m) => m.objects)).toEqual([['O5']]);
  });

  it('acusa linha que passa por conector sem estar presa a ele, pelo nome da linha', () => {
    const ed = wired();
    ed.applyLineProperties(ID, { designation: 'L1' });
    const o = place(ed, FILTER, 120, 60); // A em (120, 72) e B em (156, 72), sobre a linha
    const through = of(ed, 'line-through-connector');
    expect(through.map((m) => m.objects)).toEqual([
      [ID, o],
      [ID, o],
    ]);
    expect(through[0]?.text).toBe(`A linha L1 passa pelo conector ${o}.1 sem estar presa a ele.`);
  });

  it('acusa linhas sobrepostas e ligações entre tipos diferentes', () => {
    const ed = wired();
    place(ed, FILTER, 60, 120); // O3.B em (96, 132)
    place(ed, FILTER, 180, 120); // O4.A em (180, 132)
    const detour = [
      { x: 0, y: 0 },
      { x: 14, y: 0 },
      { x: 14, y: -60 },
      { x: 54, y: -60 },
      { x: 54, y: 0 },
      { x: 84, y: 0 },
    ];
    ed.apply('Linha', (p) => commands.addConnect(p, 'O3.B', 'O4.A', detour));
    expect(of(ed, 'overlapping-lines').map((m) => m.objects)).toEqual([[ID, 'O3.B_O4.A']]);
    expect(of(ed, 'incompatible-connection')).toEqual([]);
    const o5 = place(ed, ORIFICE, 300, 60);
    ed.apply('Linha', (p) => commands.addConnect(p, 'O4.B', `${o5}.A`));
    expect(of(ed, 'incompatible-connection')).toEqual([
      { code: 'incompatible-connection', text: expect.stringContaining('liga um conector pneumático a um hidráulico') as string, objects: [`O4.B_${o5}.A`] },
    ]);
  });

  it('acusa parâmetros fora da faixa (corrigidos na simulação) e valores ilegíveis', () => {
    const ed = editor();
    place(ed, FILTER, 60, 60);
    ed.apply('Vazão', (p) => commands.setConst(p, 'O1', 'qNN', '9000', 'l/min'));
    const [m] = of(ed, 'corrected-parameters');
    expect(m?.text).toMatch(/9000 l\/min está fora da faixa; a simulação usa 5000 l\/min\.$/);
    expect(of(ed, 'corrected-parameters', { ignoreRange: true })).toEqual([]);
    ed.apply('Vazão', (p) => commands.setConst(p, 'O1', 'qNN', 'abc', 'l/min'));
    expect(of(ed, 'invalid-parameter-set')[0]?.text).toMatch(/: valor ilegível em .+\.$/);
  });

  it('escolhe as mensagens pelas opções e pelas físicas, e seleciona o grupo de fora e a linha do <line>', () => {
    const ed = wired();
    const o3 = place(ed, FILTER, 70, 64);
    const all = new Set(ed.check().map((m) => m.code));
    expect(all).toEqual(new Set(['overlapping-objects', 'open-pneumatic']));
    expect(new Set(ed.check({ physicalOnly: true }).map((m) => m.code))).toEqual(new Set(['open-pneumatic']));
    expect(ed.check({ enabled: new Set<CheckCode>(['overlapping-objects']) }).map((m) => m.code)).toEqual(['overlapping-objects']);

    ed.applyLineProperties(ID, { designation: 'L1' });
    const line = ed.state.page.objects.find((o): o is LineObject => o.kind === 'line') as LineObject;
    ed.selectObjects([line.ident]);
    expect([...ed.state.selection]).toEqual([ID]);
    ed.setSelection(['O1', o3]);
    const g = ed.groupSelection() as string;
    expect(g).toBeDefined();
    ed.selectObjects([o3]);
    expect([...ed.state.selection]).toEqual([g]);
  });
});
