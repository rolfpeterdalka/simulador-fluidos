import { type ConnectObject, createPage } from '@sf/document';
import { describe, expect, it } from 'vitest';
import { PageEditor, segmentCrossesRect } from '../src/index.ts';

const lines = (ed: PageEditor) => ed.state.page.objects.filter((o): o is ConnectObject => o.kind === 'connect').map((c) => [c.con1, c.con2].sort().join('-')).sort();

function editor(): PageEditor {
  const ed = new PageEditor(createPage());
  ed.setView({ zoom: 1, x: 0, y: 0 });
  ed.autoConnect = true;
  ed.autoDirections = { electric: { horizontal: true, vertical: true } };
  return ed;
}

describe('conexão automática (5.4)', () => {
  it('conectores livres alinhados ganham linha reta; a direção desligada nas opções não liga', () => {
    const ed = editor();
    const a = ed.insert('ET.Basic.Resistor', { x: 300, y: 100 });
    const b = ed.insert('ET.Basic.Resistor', { x: 300, y: 300 });
    expect(lines(ed)).toEqual([`${a}.n-${b}.p`]);
    // Um desfazer tira o símbolo e a linha automática juntos.
    ed.undo();
    expect(lines(ed)).toEqual([]);
    expect(ed.state.scene.components.has(b)).toBe(false);
    ed.autoDirections = { electric: { horizontal: true, vertical: false } };
    ed.insert('ET.Basic.Resistor', { x: 300, y: 300 });
    expect(lines(ed)).toEqual([]);
  });

  it('símbolo solto sobre uma linha: a linha é cortada e liga aos conectores', () => {
    const ed = editor();
    const a = ed.insert('ET.Basic.Resistor', { x: 300, y: 100 });
    const b = ed.insert('ET.Basic.Resistor', { x: 300, y: 300 });
    const c = ed.insert('ET.Basic.Resistor', { x: 300, y: 200 });
    expect(lines(ed)).toEqual([`${a}.n-${c}.p`, `${b}.p-${c}.n`]);
  });

  it('não liga através de um símbolo; desligada, nada muda', () => {
    const ed = editor();
    ed.insert('ET.Basic.Resistor', { x: 300, y: 100 });
    ed.autoConnect = false;
    ed.insert('ET.Basic.Resistor', { x: 300, y: 200 });
    ed.autoConnect = true;
    ed.insert('ET.Basic.Resistor', { x: 300, y: 400 });
    // O de baixo só alcança o do meio; o de cima fica atrás dele.
    expect(lines(ed)).toHaveLength(1);
    expect(segmentCrossesRect({ x: 0, y: 5 }, { x: 20, y: 5 }, { x: 5, y: 0, w: 5, h: 10 })).toBe(true);
    expect(segmentCrossesRect({ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 0, w: 5, h: 10 })).toBe(false);
  });
});
