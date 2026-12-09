import { createPage, type ComponentObject, findObject } from '@sf/document';
import { describe, expect, it } from 'vitest';
import { PageEditor, type PointerInput } from '../src/index.ts';

const CYL = 'Pneu.Actuator.CYL_CONF';
const VALVE = 'ET.Basic.Resistor';

function editor(): PageEditor {
  const ed = new PageEditor(createPage());
  ed.setView({ zoom: 1, x: 0, y: 0 });
  return ed;
}

const input = (x: number, y: number, button = 0): PointerInput => ({ screen: { x, y }, button, shift: false, ctrl: false, alt: false });

/** Dois componentes copiados de outra página, como vêm de um símbolo de biblioteca (4.3). */
function symbolObjects() {
  const src = editor();
  const a = src.insert(CYL, { x: 100, y: 100 });
  const b = src.insert(VALVE, { x: 220, y: 100 });
  return src.copiedOf([a, b]);
}

describe('inserir da biblioteca do usuário (4.3)', () => {
  it('copia os objetos com idents novos, o centro no ponto e o deslocamento em passos da grade', () => {
    const objects = symbolObjects();
    const ed = editor();
    ed.insert(CYL, { x: 600, y: 400 });
    const ids = ed.insertSource({ objects }, { x: 300, y: 250 });
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    expect(ids).not.toContain('O1');
    expect([...ed.state.selection].sort()).toEqual([...ids].sort());
    const placed = ids.map((id) => ed.state.scene.byIdent.get(id));
    const xs = placed.flatMap((p) => (p ? [p.bounds.x, p.bounds.x + p.bounds.w] : []));
    const ys = placed.flatMap((p) => (p ? [p.bounds.y, p.bounds.y + p.bounds.h] : []));
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    expect(Math.abs(cx - 300)).toBeLessThanOrEqual(ed.grid / 2);
    expect(Math.abs(cy - 250)).toBeLessThanOrEqual(ed.grid / 2);
    const original = objects[0] as ComponentObject;
    const copy = findObject(ed.state.page.objects, ids[0] as string) as ComponentObject;
    expect((copy.x1 - original.x1) % ed.grid).toBe(0);
    expect(ed.state.insert).toBeUndefined();
  });

  it('a classe também entra como fonte, e o texto do identificador continua aceito', () => {
    const ed = editor();
    expect(ed.insertSource({ classId: CYL }, { x: 100, y: 100 })).toHaveLength(1);
    ed.previewInsert(CYL, { x: 200, y: 200 });
    expect(ed.state.insert?.kind).toBe('class');
    ed.previewInsert(undefined);
    expect(ed.state.insert).toBeUndefined();
  });
});

describe('símbolo preso ao cursor (Localizar símbolo, 4.3)', () => {
  it('a prévia segue o mouse, some fora da página e o clique esquerdo posiciona uma vez', () => {
    const objects = symbolObjects();
    const ed = editor();
    ed.startPlacing({ objects });
    expect(ed.state.cursor).toBe('copy');
    ed.pointerMove(input(300, 200));
    expect(ed.state.insert).toMatchObject({ kind: 'objects' });
    ed.pointerLeave();
    expect(ed.state.insert).toBeUndefined();
    ed.pointerMove(input(320, 220));
    ed.pointerDown(input(320, 220));
    ed.pointerUp(input(320, 220));
    expect(ed.state.page.objects.filter((o) => o.kind === 'component')).toHaveLength(2);
    expect(ed.state.insert).toBeUndefined();
    expect(ed.state.cursor).toBe('default');
    // De volta à seleção: outro clique não insere de novo.
    ed.pointerDown(input(500, 500));
    ed.pointerUp(input(500, 500));
    expect(ed.state.page.objects.filter((o) => o.kind === 'component')).toHaveLength(2);
  });

  it('Esc e o botão direito desistem sem inserir', () => {
    const ed = editor();
    ed.startPlacing(CYL);
    ed.pointerMove(input(300, 200));
    expect(ed.state.insert?.kind).toBe('class');
    ed.escape();
    expect(ed.state.insert).toBeUndefined();
    ed.pointerDown(input(300, 200));
    expect(ed.state.page.objects).toHaveLength(0);
    ed.startPlacing(CYL);
    ed.pointerMove(input(300, 200));
    ed.pointerDown(input(300, 200, 2));
    expect(ed.state.insert).toBeUndefined();
    ed.pointerDown(input(300, 200));
    expect(ed.state.page.objects).toHaveLength(0);
  });
});
