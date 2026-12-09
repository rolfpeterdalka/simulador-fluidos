import { createPage, loadDocument, savePage } from '@sf/document';
import { describe, expect, it } from 'vitest';
import { assignWires, cableEntries, cableIssues, checkDrawing, nextFreePosition, PageEditor, readCables, readStrips, stripIssues, stripList, terminalEntries, withCables, withStrips } from '../src/index.ts';

function editor(): PageEditor {
  const ed = new PageEditor(createPage());
  ed.setView({ zoom: 1, x: 0, y: 0 });
  return ed;
}

/** Linha vertical com um borne no meio e um resistor embaixo, ligados por uma derivação. */
function wired(): { ed: PageEditor; t: string; r: string } {
  const ed = editor();
  const r = ed.insert('ET.Basic.Resistor', { x: 300, y: 420 }) as string;
  const pin = ed.state.scene.components.get(r)?.connectors[0];
  ed.addWire({ kind: 'free', at: { x: 120, y: 60 } }, { kind: 'free', at: { x: 120, y: 240 } }, [
    { x: 120, y: 60 },
    { x: 120, y: 240 },
  ]);
  const t = ed.insertTerminal({ x: 120, y: 150 }, { strip: 'X1', position: '3' }, 'X1') as string;
  const end = ed.state.scene.ends.get(pin ? `${r}.${pin.key}` : '');
  if (!end || !pin) throw new Error('sem conector');
  // Ponta de baixo da linha (derivação) até o resistor.
  const j = ed.state.page.objects.find((o) => o.kind === 'junction' && o.y1 === 240);
  if (j?.kind !== 'junction') throw new Error('sem derivação');
  ed.addWire({ kind: 'end', end: ed.state.scene.ends.get(`${j.ident}.1`) as never }, { kind: 'end', end }, [
    { x: 120, y: 240 },
    { x: pin.at.x, y: 240 },
    pin.at,
  ]);
  return { ed, t, r };
}

describe('réguas de bornes, alvos e pontes (6.6)', () => {
  it('alvo interno pela fiação, atravessando a derivação; externo vazio', () => {
    const { ed, t, r } = wired();
    const targets = ed.terminalTargets(t);
    expect(targets.internal.map((x) => x.key.split('.')[0])).toEqual([r]);
    expect(targets.external).toEqual([]);
  });

  it('ponte: marcada na linha, gravada e lida; liga os bornes com no máximo uma derivação', () => {
    const ed = editor();
    ed.addWire({ kind: 'free', at: { x: 120, y: 60 } }, { kind: 'free', at: { x: 120, y: 240 } }, [
      { x: 120, y: 60 },
      { x: 120, y: 240 },
    ]);
    ed.addWire({ kind: 'free', at: { x: 240, y: 60 } }, { kind: 'free', at: { x: 240, y: 240 } }, [
      { x: 240, y: 60 },
      { x: 240, y: 240 },
    ]);
    const a = ed.insertTerminal({ x: 120, y: 150 }, { position: '1' }, 'X1') as string;
    const b = ed.insertTerminal({ x: 240, y: 150 }, { position: '2' }, 'X1') as string;
    const ka = ed.state.scene.components.get(a)?.connectors.find((k) => k.key === '1');
    const kb = ed.state.scene.components.get(b)?.connectors.find((k) => k.key === '1');
    const ea = ed.state.scene.ends.get(`${a}.1`);
    const eb = ed.state.scene.ends.get(`${b}.1`);
    if (!ka || !kb || !ea || !eb) throw new Error('sem conectores');
    // O conector 1 já tem linha; a ponte vai de uma derivação nova na linha de cima de A até o conector 1 de B.
    ed.addWire({ kind: 'end', end: ea }, { kind: 'end', end: eb }, [ka.at, { x: ka.at.x, y: ka.at.y + 12 }, { x: kb.at.x, y: ka.at.y + 12 }, kb.at]);
    const bridgeLine = ed.state.scene.items.find((i) => i.kind === 'line' && i.ends.includes(`${a}.1`) && i.ends.includes(`${b}.1`));
    if (bridgeLine?.kind !== 'line') throw new Error('sem ponte');
    ed.setLineBridge([bridgeLine.ident], { kind: 'plug', level: 2 });
    expect(ed.terminalBridges()).toEqual([{ line: bridgeLine.ident, bridge: { kind: 'plug', level: 2 }, terminals: [a, b] }]);
    // A ponte não conta como fiação: o alvo externo de A não vê B.
    expect(ed.terminalTargets(a).external.map((x) => x.key)).not.toContain(`${b}.1`);
    const back = loadDocument(savePage(ed.state.page));
    const line = back.kind === 'page' ? back.page.objects.find((o) => o.kind === 'connect' && o.bridge) : undefined;
    expect(line?.kind === 'connect' && line.bridge).toEqual({ kind: 'plug', level: 2 });
  });

  it('lista de réguas, próxima posição livre e verificações 14, 15 e 17', () => {
    const ed = editor();
    for (const [x, strip, position] of [
      [60, 'X1', '1'],
      [120, 'X1', '2'],
      [180, 'X1', '2'],
      [240, 'x1 ', '5'],
      [300, 'X2', '9'],
    ] as const) {
      ed.addWire({ kind: 'free', at: { x, y: 60 } }, { kind: 'free', at: { x, y: 240 } }, [
        { x, y: 60 },
        { x, y: 240 },
      ]);
      ed.insertTerminal({ x, y: 150 }, { strip, position }, strip);
    }
    const sources = [{ fileId: ed.state.page.fileId, page: ed.state.page }];
    const entries = terminalEntries(sources);
    const stored = [{ name: 'X2', count: 4, description: 'Comando' }, { name: 'X3', count: 0, description: '' }];
    expect(stripList(entries, stored).map((s) => [s.name, s.stored, s.terminals.map((t) => t.position)])).toEqual([
      ['X1', false, [1, 2, 2]],
      ['x1 ', false, [5]],
      ['X2', true, [9]],
      ['X3', true, []],
    ]);
    expect(nextFreePosition(entries, 'X1')).toBe(3);
    expect(stripIssues(entries, stored).map((i) => [i.code, i.entries.length])).toEqual([
      ['ambiguous-strip', 4],
      ['unassigned-terminal', 1],
      ['duplicate-terminal', 2],
    ]);
    const msgs = checkDrawing({ page: ed.state.page, scene: ed.state.scene, sheet: { x: 0, y: 0, w: 1000, h: 1000 }, project: { sources, index: 0, strips: stored } });
    expect(msgs.map((m) => m.code)).toEqual(expect.arrayContaining(['ambiguous-strip', 'unassigned-terminal', 'duplicate-terminal']));
    // Bornes com a mesma identificação de régua não são identificação duplicada.
    expect(msgs.some((m) => m.code === 'duplicate-designation')).toBe(false);
  });

  it('réguas e cabos nas propriedades da raiz do projeto', () => {
    const props = withCables(withStrips([], [{ name: 'X1', count: 12, description: 'Painel' }]), [{ name: 'W1', wires: 5, description: '', partNumber: 'C-5x1,5' }]);
    expect(readStrips(props)).toEqual([{ name: 'X1', count: 12, description: 'Painel' }]);
    expect(readCables(props)).toEqual([{ name: 'W1', wires: 5, description: '', partNumber: 'C-5x1,5' }]);
    expect(withStrips(props, []).map((e) => e.name)).toEqual(['cables']);
  });
});

describe('cabos e chicotes (6.6)', () => {
  it('linhas cruzadas em ordem, fios automáticos e escolhidos, verificação 16', () => {
    const ed = editor();
    for (const x of [60, 120, 180]) {
      ed.addWire({ kind: 'free', at: { x, y: 60 } }, { kind: 'free', at: { x, y: 240 } }, [
        { x, y: 60 },
        { x, y: 240 },
      ]);
    }
    // Da direita para a esquerda, inclinado: a ordem segue o traço.
    const c = ed.insertCable({ x: 210, y: 120 }, { x: 30, y: 180 }, { harness: 'false', cable: 'W1' }, 'W1') as string;
    const lines = ed.cableLines(c);
    const xs = lines.map((l) => ed.lineItem(l)?.points[0]?.x);
    expect(xs).toEqual([180, 120, 60]);
    expect(assignWires(lines, {}, 3)).toEqual(new Map(lines.map((l, i) => [l, String(i + 1)])));
    expect([...assignWires(lines, { [lines[0] as string]: '2' }, 2).values()]).toEqual(['2', '1', undefined]);
    const sources = [{ fileId: ed.state.page.fileId, page: ed.state.page, scene: ed.state.scene }];
    const entries = cableEntries(sources);
    expect(entries.map((e) => [e.cable, e.harness, e.lines.length])).toEqual([['W1', false, 3]]);
    expect(cableIssues(entries, [{ name: 'W1', wires: 2, description: '', partNumber: '' }]).map((i) => i.text)).toEqual(['O cabo W1 tem 2 fios; 3 linhas passam sob os símbolos dele.']);
    const msgs = checkDrawing({ page: ed.state.page, scene: ed.state.scene, sheet: { x: 0, y: 0, w: 1000, h: 1000 }, project: { sources, index: 0, cables: [{ name: 'W1', wires: 2, description: '', partNumber: '' }] } });
    expect(msgs.filter((m) => m.code === 'unassigned-wire').map((m) => m.objects)).toEqual([[c]]);
    // Chicote: identificação W e fora da verificação.
    const h = ed.insertCable({ x: 30, y: 200 }, { x: 210, y: 200 }, { harness: 'true' }) as string;
    expect(ed.itemOf(h)?.kind === 'component' && (ed.itemOf(h) as { object: { dki?: { designation?: { value: string } } } }).object.dki?.designation?.value).toBe('W2');
  });
});
