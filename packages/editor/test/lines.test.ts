import { commands, type ConnectObject, createComponent, createPage, nextIdent } from '@sf/document';
import { M } from '@sf/symbols';
import { describe, expect, it } from 'vitest';
import { connectorKeys, crosses, overlaps, type JunctionItem, type LineItem, PageEditor, type Point, type PointerInput, polyline, route } from '../src/index.ts';

const FILTER = 'Pneu.Supply.AirFilter'; // 36 × 24; A (0, 12) oeste, B (36, 12) leste
const NOZZLE = 'Pneu.FlowValve.Nozzle01'; // 24 × 36; B (12, 0) norte, A (12, 36) sul
const RESISTOR = 'ET.Basic.Resistor'; // 24 × 36; p (12, 0) norte, n (12, 36) sul

/** Editor com a vista em 1 pixel por unidade e origem no canto da folha. */
function editor(): PageEditor {
  const ed = new PageEditor(createPage());
  ed.setView({ zoom: 1, x: 0, y: 0 });
  return ed;
}

function place(ed: PageEditor, classId: string, x1: number, y1: number, rotation?: number): string {
  const ident = nextIdent(ed.state.page.objects, 'O');
  const c = createComponent(classId, { ident, x1, y1 });
  if (rotation) c.rotation = rotation;
  ed.apply('Inserir', (p) => commands.addObject(p, c));
  return ident;
}

function input(x: number, y: number, mods: Partial<PointerInput> = {}): PointerInput {
  return { screen: { x, y }, button: 0, shift: false, ctrl: false, alt: false, ...mods };
}

function drag(ed: PageEditor, from: [number, number], to: [number, number], mods: Partial<PointerInput> = {}): void {
  ed.pointerDown(input(...from, mods));
  ed.pointerMove(input(from[0] + (to[0] - from[0]) / 2, from[1] + (to[1] - from[1]) / 2 + 5, mods));
  ed.pointerMove(input(...to, mods));
  ed.pointerUp(input(...to, mods));
}

function click(ed: PageEditor, x: number, y: number, mods: Partial<PointerInput> = {}): void {
  ed.pointerMove(input(x, y, mods));
  ed.pointerDown(input(x, y, mods));
  ed.pointerUp(input(x, y, mods));
}

const connects = (ed: PageEditor) => ed.state.page.objects.filter((o): o is ConnectObject => o.kind === 'connect');
const junctions = (ed: PageEditor) => ed.state.scene.items.filter((i): i is JunctionItem => i.kind === 'junction');
const line = (ed: PageEditor, ident: string) => ed.state.scene.byIdent.get(ident) as LineItem;
const orthogonal = (pts: readonly Point[]) => pts.every((p, i) => i === 0 || p.x === (pts[i - 1] as Point).x || p.y === (pts[i - 1] as Point).y);
const at = (x: number, y: number): Point => ({ x, y });

/** Dois filtros lado a lado: O1.B em (96, 72), O2.A em (180, 72 + dy). */
function pair(dy = 0): PageEditor {
  const ed = editor();
  place(ed, FILTER, 60, 60);
  place(ed, FILTER, 180, 60 + dy);
  return ed;
}

describe('polilinhas', () => {
  it('simplifica, move segmentos sem soltar as pontas e acompanha uma ponta', () => {
    expect(polyline.simplify([at(0, 0), at(0, 0), at(6, 0), at(12, 0), at(12, 6), at(12, 3)])).toEqual([at(0, 0), at(12, 0), at(12, 3)]);
    expect(polyline.moveSegment([at(0, 0), at(30, 0)], 0, 12)).toEqual([at(0, 0), at(0, 12), at(30, 12), at(30, 0)]);
    expect(polyline.moveSegment([at(0, 0), at(12, 0), at(12, 24), at(30, 24)], 1, 6)).toEqual([at(0, 0), at(18, 0), at(18, 24), at(30, 24)]);
    expect(polyline.followStart([at(0, 0), at(12, 0), at(12, 24)], at(0, 6), M)).toEqual([at(0, 6), at(12, 6), at(12, 24)]);
    expect(polyline.followEnd([at(0, 0), at(36, 0)], at(36, 12), M)).toEqual([at(0, 0), at(18, 0), at(18, 12), at(36, 12)]);
    expect(polyline.relative([at(10, 20), at(10, 30)])).toEqual([at(0, 0), at(0, 10)]);
  });

  it('o roteador sai e chega pelo lado dos conectores e desvia dos símbolos', () => {
    expect(route({ at: at(0, 0), dir: 'e' }, { at: at(60, 0), dir: 'w' }, [], M)).toEqual([at(0, 0), at(60, 0)]);
    const box = { x: 24, y: -18, w: 12, h: 36 };
    const p = route({ at: at(0, 0), dir: 'e' }, { at: at(60, 0), dir: 'w' }, [box], M);
    expect(orthogonal(p)).toBe(true);
    for (let i = 0; i + 1 < p.length; i++) expect(crosses(p[i] as Point, p[i + 1] as Point, box)).toBe(false);
    const u = route({ at: at(0, 0), dir: 'n' }, { at: at(60, 0), dir: 'n' }, [], M);
    expect(u).toEqual([at(0, 0), at(0, -M), at(60, -M), at(60, 0)]);
  });

  it('nomes repetidos ganham #n (D89)', () => {
    expect(connectorKeys(['A', 'A', 'B', 'A'])).toEqual(['A', 'A#2', 'B', 'A#3']);
  });
});

describe('ligar conectores (5.2)', () => {
  it('arrastar de um conector livre a outro cria a linha, com pontos relativos a con1', () => {
    const ed = pair();
    expect(ed.state.cursor).toBe('default');
    ed.pointerMove(input(96, 72));
    expect(ed.state.cursor).toBe('crosshair');
    drag(ed, [96, 72], [180, 72]);
    const [c] = connects(ed);
    expect(c).toMatchObject({ ident: 'O1.B_O2.A', con1: 'O1.B', con2: 'O2.A', points: [at(0, 0), at(84, 0)] });
    expect(ed.state.undoLabel).toBe('Ligar');
    expect(ed.state.scene.attached.get('O1.B')).toEqual(['O1.B_O2.A']);
  });

  it('traça em Z quando os conectores não estão alinhados', () => {
    const ed = pair(60);
    drag(ed, [96, 72], [180, 132]);
    expect(connects(ed)[0]?.points).toEqual([at(0, 0), at(42, 0), at(42, 60), at(84, 60)]);
  });

  it('desvia de um símbolo no caminho', () => {
    const ed = pair();
    place(ed, NOZZLE, 126, 54);
    drag(ed, [96, 72], [180, 72]);
    const l = line(ed, 'O1.B_O2.A');
    const box = ed.state.scene.byIdent.get('O3')?.bounds as { x: number; y: number; w: number; h: number };
    expect(orthogonal(l.points)).toBe(true);
    for (let i = 0; i + 1 < l.points.length; i++) expect(crosses(l.points[i] as Point, l.points[i + 1] as Point, box)).toBe(false);
  });

  it('conector já ligado ou de outro tipo mostra o proibido e não liga', () => {
    const ed = pair();
    place(ed, FILTER, 60, 150);
    place(ed, RESISTOR, 300, 60);
    drag(ed, [96, 72], [180, 72]);
    ed.pointerDown(input(96, 162));
    ed.pointerMove(input(140, 120));
    ed.pointerMove(input(180, 72));
    expect(ed.state.cursor).toBe('not-allowed');
    expect(ed.state.overlay.target?.ok).toBe(false);
    ed.pointerMove(input(312, 60));
    expect(ed.state.cursor).toBe('not-allowed');
    ed.pointerUp(input(312, 60));
    ed.escape();
    expect(connects(ed)).toHaveLength(1);
    expect(ed.state.overlay).toEqual({});
  });

  it('soltar fora passa para cliques: vértices fixos, termina num conector ou com ponta livre', () => {
    const ed = pair();
    drag(ed, [96, 72], [120, 30]);
    expect(connects(ed)).toHaveLength(0);
    click(ed, 150, 30);
    click(ed, 180, 72);
    const l = line(ed, 'O1.B_O2.A');
    expect(l.points.some((p) => p.x === 150 && p.y === 30)).toBe(true);
    expect(orthogonal(l.points)).toBe(true);

    drag(ed, [216, 72], [250, 120]);
    click(ed, 252, 150);
    click(ed, 252, 150);
    const [j] = junctions(ed);
    expect(j).toMatchObject({ ident: 'J1', at: at(252, 150), lines: ['O2.B_J1.1'] });
    expect(j?.object.domain).toBe('pneumatic');
  });

  it('Esc e o botão direito cancelam; o botão do meio desloca a vista sem cancelar', () => {
    const ed = pair();
    drag(ed, [96, 72], [120, 30]);
    ed.pointerDown(input(300, 300, { button: 1 }));
    ed.pointerMove(input(310, 300, { button: 1 }));
    ed.pointerUp(input(310, 300, { button: 1 }));
    expect(ed.state.view.x).toBe(-10);
    click(ed, 190, 72);
    expect(connects(ed)).toHaveLength(1);
    drag(ed, [226, 72], [260, 30]);
    expect(ed.state.overlay.wire).toBeDefined();
    ed.pointerDown(input(150, 30, { button: 2 }));
    expect(ed.state.overlay).toEqual({});
    click(ed, 300, 200);
    expect(connects(ed)).toHaveLength(1);
  });
});

/** Filtros ligados em linha reta e um bocal abaixo, com B em (138, 120). */
function tee(): PageEditor {
  const ed = pair();
  place(ed, NOZZLE, 126, 120);
  drag(ed, [96, 72], [180, 72]);
  drag(ed, [138, 120], [138, 72]);
  return ed;
}

describe('derivações em T (5.3)', () => {
  it('arrastar um conector até uma linha cria a derivação e corta a linha', () => {
    const ed = tee();
    const [j] = junctions(ed);
    expect(j).toMatchObject({ ident: 'J1', at: at(138, 72) });
    expect([...(j?.lines ?? [])].sort()).toEqual(['J1.1_O2.A', 'O1.B_J1.1', 'O3.B_J1.1']);
    expect(line(ed, 'O1.B_J1.1').points).toEqual([at(96, 72), at(138, 72)]);
    expect(line(ed, 'J1.1_O2.A').points).toEqual([at(138, 72), at(180, 72)]);
    expect(line(ed, 'O3.B_J1.1').points).toEqual([at(138, 120), at(138, 72)]);
  });

  it('o ramo não corre por cima da linha em que entra', () => {
    const ed = pair(36);
    place(ed, NOZZLE, 126, 156); // B em (138, 156)
    drag(ed, [96, 72], [180, 108]);
    drag(ed, [138, 156], [162, 108]);
    const branch = line(ed, 'O3.B_J1.1').points;
    const others = [line(ed, 'O1.B_J1.1').points, line(ed, 'J1.1_O2.A').points];
    for (let i = 0; i + 1 < branch.length; i++) {
      for (const o of others) for (let k = 0; k + 1 < o.length; k++) expect(overlaps(branch[i] as Point, branch[i + 1] as Point, o[k] as Point, o[k + 1] as Point)).toBe(false);
    }
  });

  it('excluir o ramo une as duas linhas; excluir a derivação com 3 linhas leva todas', () => {
    const ed = tee();
    ed.setSelection(['O3.B_J1.1']);
    ed.deleteSelection();
    expect(junctions(ed)).toHaveLength(0);
    expect(connects(ed)).toEqual([expect.objectContaining({ con1: 'O1.B', con2: 'O2.A', points: [at(0, 0), at(84, 0)] })]);
    ed.undo();
    expect(junctions(ed)).toHaveLength(1);
    ed.setSelection(['J1']);
    ed.deleteSelection();
    expect(junctions(ed)).toHaveLength(0);
    expect(connects(ed)).toHaveLength(0);
  });

  it('excluir um componente arruma a derivação que ficou com duas linhas', () => {
    const ed = tee();
    ed.setSelection(['O3']);
    ed.deleteSelection();
    expect(junctions(ed)).toHaveLength(0);
    expect(connects(ed).map((c) => c.ident)).toEqual(['O1.B_O2.A']);
  });

  it('cada derivação aceita no máximo 4 linhas', () => {
    const ed = tee();
    place(ed, NOZZLE, 126, -30); // A em (138, 6)
    drag(ed, [138, 6], [138, 72]);
    expect(junctions(ed)[0]?.lines).toHaveLength(4);
    place(ed, FILTER, 220, 150);
    drag(ed, [220, 162], [138, 72]);
    expect(ed.state.page.objects.filter((o) => o.kind === 'connect')).toHaveLength(4);
  });

  it('Definir conector corta a linha com uma derivação ou põe um conector livre', () => {
    const ed = pair();
    drag(ed, [96, 72], [180, 72]);
    ed.startSetConnector();
    ed.pointerMove(input(121, 73));
    expect(ed.state.overlay.target?.at).toEqual(at(120, 72));
    click(ed, 121, 73);
    expect(junctions(ed)[0]).toMatchObject({ at: at(120, 72), lines: ['O1.B_J1.1', 'J1.1_O2.A'] });
    expect(ed.state.selection).toEqual(new Set(['J1']));
    ed.startSetConnector();
    click(ed, 301, 299);
    expect(junctions(ed)[1]).toMatchObject({ ident: 'J2', at: at(300, 300), lines: [] });
  });
});

describe('mover e editar linhas (5.5)', () => {
  it('mover um componente leva a ponta da linha, que continua ortogonal', () => {
    const ed = pair();
    drag(ed, [96, 72], [180, 72]);
    ed.setSelection(['O2']);
    ed.moveSelection(0, 12);
    const l = line(ed, 'O1.B_O2.A');
    expect(l.points[l.points.length - 1]).toEqual(at(180, 84));
    expect(orthogonal(l.points)).toBe(true);
    expect(connects(ed)[0]?.points.at(-1)).toEqual(at(84, 12));
    ed.setSelection(['O1', 'O2']);
    ed.moveSelection(6, 0);
    expect(line(ed, 'O1.B_O2.A').points[0]).toEqual(at(102, 72));
  });

  it('durante o arrasto as linhas aparecem acompanhando', () => {
    const ed = pair();
    drag(ed, [96, 72], [180, 72]);
    ed.pointerDown(input(200, 70));
    ed.pointerMove(input(200, 80));
    ed.pointerMove(input(200, 94));
    expect(ed.state.overlay.lines?.get('O1.B_O2.A')?.at(-1)).toEqual(at(180, 96));
    ed.pointerUp(input(200, 94));
    expect(line(ed, 'O1.B_O2.A').points.at(-1)).toEqual(at(180, 96));
  });

  it('girar um componente traça de novo as linhas presas a ele', () => {
    const ed = pair();
    drag(ed, [96, 72], [180, 72]);
    ed.setSelection(['O2']);
    ed.rotateSelection(90);
    const l = line(ed, 'O1.B_O2.A');
    const a = ed.state.scene.ends.get('O2.A');
    expect(l.points.at(-1)).toEqual(a?.at);
    expect(orthogonal(l.points)).toBe(true);
    expect(polyline.directionOf(l.points[0] as Point, l.points[1] as Point)).toBe('e');
  });

  it('arrastar um segmento na perpendicular; nas pontas entram segmentos novos', () => {
    const ed = pair(60);
    drag(ed, [96, 72], [180, 132]);
    drag(ed, [138, 100], [150, 100]);
    expect(line(ed, 'O1.B_O2.A').points).toEqual([at(96, 72), at(150, 72), at(150, 132), at(180, 132)]);
    expect(ed.state.undoLabel).toBe('Mover linha');
    drag(ed, [170, 132], [170, 144]);
    expect(line(ed, 'O1.B_O2.A').points).toEqual([at(96, 72), at(150, 72), at(150, 144), at(180, 144), at(180, 132)]);
  });

  it('segmentos alinhados através de derivações vão juntos; selecionado antes, só ele', () => {
    const ed = tee();
    drag(ed, [110, 72], [110, 84]);
    expect(junctions(ed)[0]?.at).toEqual(at(138, 84));
    expect(line(ed, 'O1.B_J1.1').points).toEqual([at(96, 72), at(96, 84), at(138, 84)]);
    expect(line(ed, 'J1.1_O2.A').points).toEqual([at(138, 84), at(180, 84), at(180, 72)]);
    expect(line(ed, 'O3.B_J1.1').points).toEqual([at(138, 120), at(138, 84)]);
    ed.undo();
    click(ed, 110, 72);
    expect(ed.state.selection).toEqual(new Set(['O1.B_J1.1']));
    drag(ed, [110, 72], [110, 84]);
    expect(junctions(ed)[0]?.at).toEqual(at(138, 72));
    expect(line(ed, 'O1.B_J1.1').points).toEqual([at(96, 72), at(96, 84), at(138, 84), at(138, 72)]);
  });

  it('arrastar um segmento até um conector livre cria a derivação e a linha', () => {
    const ed = pair();
    drag(ed, [96, 72], [180, 72]);
    place(ed, NOZZLE, 126, 120);
    drag(ed, [140, 72], [138, 120]);
    expect(junctions(ed)[0]).toMatchObject({ at: at(138, 72) });
    expect(connects(ed)).toHaveLength(3);
  });

  it('clicar num conector com linha seleciona a linha; Del apaga a linha e deixa o conector', () => {
    const ed = pair();
    drag(ed, [96, 72], [180, 72]);
    click(ed, 96, 72);
    expect(ed.state.selection).toEqual(new Set(['O1.B_O2.A']));
    ed.deleteSelection();
    expect(connects(ed)).toHaveLength(0);
    expect(ed.state.scene.components.size).toBe(2);
  });
});

describe('copiar e selecionar com linhas', () => {
  it('copiar leva as linhas com as duas pontas copiadas, com pontas renomeadas', () => {
    const ed = tee();
    ed.setSelection(['O1', 'O2', 'J1']);
    const objects = ed.copied();
    expect(objects.filter((o) => o.kind === 'connect')).toHaveLength(2);
    ed.paste(objects, 0, 120);
    const pasted = connects(ed).filter((c) => c.ident?.includes('J2.1'));
    expect(pasted.map((c) => c.ident).sort()).toEqual(['J2.1_O5.A', 'O4.B_J2.1']);
    expect(line(ed, 'O4.B_J2.1').points).toEqual([at(96, 192), at(138, 192)]);
    expect(ed.state.selection.has('J2')).toBe(true);
  });

  it('o retângulo de seleção pega linhas e derivações inteiras dentro dele', () => {
    const ed = tee();
    drag(ed, [100, 50], [175, 100]);
    expect(ed.state.selection).toEqual(new Set(['J1']));
    drag(ed, [50, 40], [230, 170]);
    expect(ed.state.selection.size).toBe(7);
  });
});

describe('extremidades repetidas (D89)', () => {
  it('conectores com o mesmo nome têm chaves #n; "O1.A" de outro arquivo vai ao pino mais perto', () => {
    const ed = editor();
    place(ed, 'Pneu.Interface.MultiPin', 120, 120);
    place(ed, FILTER, 180, 114);
    const keys = [...ed.state.scene.ends.keys()].filter((k) => k.startsWith('O1.'));
    expect(keys).toEqual(['O1.A', 'O1.A#2', 'O1.A#3', 'O1.A#4']);
    expect(ed.state.scene.ends.get('O1.A#2')?.at).toEqual(at(132, 126));
    drag(ed, [180, 126], [132, 126]);
    expect(connects(ed)[0]).toMatchObject({ con1: 'O2.A', con2: 'O1.A', points: [at(0, 0), at(-48, 0)] });
    expect(line(ed, 'O2.A_O1.A').ends).toEqual(['O2.A', 'O1.A#2']);
    expect(ed.state.scene.attached.get('O1.A#2')).toEqual(['O2.A_O1.A']);
    expect(ed.state.scene.attached.has('O1.A')).toBe(false);
    ed.apply('Ligar', (p) => commands.addConnect(p, 'O1.A', 'O2.B', [at(0, 0), at(90, -6)]));
    expect(line(ed, 'O1.A_O2.B').ends).toEqual(['O1.A#3', 'O2.B']);
  });
});

describe('linhas de alinhamento (5.10)', () => {
  it('conectores perto do alinhamento com os de outro objeto encaixam e mostram a linha; Ctrl desliga', () => {
    const ed = editor();
    place(ed, FILTER, 60, 63); // B fora da grade, em (96, 75)
    place(ed, FILTER, 180, 120); // A em (180, 132)
    ed.pointerDown(input(200, 130));
    ed.pointerMove(input(200, 100));
    ed.pointerMove(input(200, 73));
    expect(ed.state.overlay.guides).toContainEqual([at(180, 75), at(96, 75)]);
    ed.pointerMove(input(200, 73, { ctrl: true }));
    expect(ed.state.overlay.guides).toBeUndefined();
    ed.pointerUp(input(200, 73));
    expect(ed.state.scene.ends.get('O2.A')?.at).toEqual(at(180, 75));
  });
});
