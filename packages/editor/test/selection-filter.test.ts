import { commands, createPage } from '@sf/document';
import { describe, expect, it } from 'vitest';
import { createTextBox, PageEditor, type PointerInput } from '../src/index.ts';

const at = (x: number, y: number): PointerInput => ({ screen: { x, y }, button: 0, shift: false, ctrl: false, alt: false });

function page() {
  const ed = new PageEditor(createPage());
  ed.setView({ zoom: 1, x: 0, y: 0 });
  const a = ed.insert('ET.Basic.Resistor', { x: 300, y: 300 });
  const g = ed.addGraphic({ kind: 'rect', x: 0, y: 0, w: 60, h: 30 });
  ed.apply('Texto', (p) => commands.addObject(p, createTextBox('T1', 600, 600, 'R1', { link: a })));
  ed.setSelection([]);
  return { ed, a, g };
}

describe('filtro de seleção (5.10)', () => {
  it('antes de selecionar: só os tipos marcados respondem; depois: restringe sem acrescentar', () => {
    const { ed, a, g } = page();
    ed.setLayers({ types: new Set(['graphic']) });
    ed.selectAll();
    expect([...ed.state.selection]).toEqual([g]);
    ed.setLayers({ types: undefined });
    ed.setSelection([a, g]);
    ed.filterSelection(new Set(['symbol', 'text']));
    expect([...ed.state.selection]).toEqual([a]);
  });

  it('proteger textos de conectores: clicar no texto ligado seleciona o símbolo', () => {
    const { ed, a } = page();
    const b = ed.state.scene.byIdent.get('T1')?.bounds ?? { x: 0, y: 0, w: 0, h: 0 };
    const c = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    ed.pointerDown(at(c.x, c.y));
    ed.pointerUp(at(c.x, c.y));
    expect([...ed.state.selection]).toEqual(['T1']);
    ed.protectConnectorTexts = true;
    ed.pointerDown(at(c.x, c.y));
    ed.pointerUp(at(c.x, c.y));
    expect([...ed.state.selection]).toEqual([a]);
  });
});
