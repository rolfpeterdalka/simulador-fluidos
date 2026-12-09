import { commands, type ComponentObject, createComponent, createPage, findObject, nextIdent } from '@sf/document';
import { describe, expect, it } from 'vitest';
import { type ComponentItem, mirrored, PageEditor, type PointerInput, stepScale } from '../src/index.ts';

const FILTER = 'Pneu.Supply.AirFilter'; // 36 × 24; A (0, 12) oeste, B (36, 12) leste
const NOZZLE = 'Pneu.FlowValve.Nozzle01'; // 24 × 36; B (12, 0) norte, A (12, 36) sul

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

const input = (x: number, y: number, mods: Partial<PointerInput> = {}): PointerInput => ({ screen: { x, y }, button: 0, shift: false, ctrl: false, alt: false, ...mods });
const item = (ed: PageEditor, id: string) => ed.state.scene.components.get(id) as ComponentItem;
const object = (ed: PageEditor, id: string) => findObject(ed.state.page.objects, id) as ComponentObject;
const pin = (ed: PageEditor, id: string, name: string) => item(ed, id).connectors.find((c) => c.name === name)?.at;
const onGrid = (ed: PageEditor, id: string) => item(ed, id).connectors.every((c) => c.at.x % 6 === 0 && c.at.y % 6 === 0);

function drag(ed: PageEditor, from: [number, number], to: [number, number], mods: Partial<PointerInput> = {}): void {
  ed.pointerDown(input(...from, mods));
  ed.pointerMove(input((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, mods));
  ed.pointerMove(input(...to, mods));
  ed.pointerUp(input(...to, mods));
}

describe('espelhar', () => {
  it('reflete na página mesmo girado', () => {
    expect(mirrored({}, 'h')).toEqual({ rotation: 0, scaleX: -1, scaleY: 1 });
    expect(mirrored({ rotation: 90 }, 'h')).toEqual({ rotation: 270, scaleX: -1, scaleY: 1 });
    expect(mirrored({ scaleX: -1 }, 'v')).toEqual({ rotation: 180, scaleX: 1, scaleY: 1 });
  });

  it('troca os lados dos conectores e volta ao original', () => {
    const ed = editor();
    const id = place(ed, FILTER, 60, 60);
    ed.setSelection([id]);
    ed.mirrorSelection('h');
    expect(pin(ed, id, 'A')).toEqual({ x: 96, y: 72 });
    expect(pin(ed, id, 'B')).toEqual({ x: 60, y: 72 });
    expect(object(ed, id).scaleX).toBe(-1);
    ed.mirrorSelection('h');
    expect(object(ed, id)).toMatchObject({ x1: 60, y1: 60 });
    expect(object(ed, id).scaleX).toBeUndefined();

    const n = place(ed, NOZZLE, 120, 60, 90);
    const before = { a: pin(ed, n, 'A'), b: pin(ed, n, 'B') };
    ed.setSelection([n]);
    ed.mirrorSelection('h');
    expect(pin(ed, n, 'A')).toEqual(before.b);
    expect(pin(ed, n, 'B')).toEqual(before.a);
    expect(onGrid(ed, n)).toBe(true);
  });
});

describe('alinhar', () => {
  it('pela borda e pelo centro, na grade', () => {
    const ed = editor();
    const a = place(ed, FILTER, 60, 60);
    const b = place(ed, NOZZLE, 132, 120);
    ed.setSelection([a, b]);
    ed.alignSelection('left');
    expect(object(ed, b).x1).toBe(60);
    ed.alignSelection('bottom');
    expect(item(ed, a).bounds.y + item(ed, a).bounds.h).toBe(156);
    ed.alignSelection('centerH');
    expect(onGrid(ed, a) && onGrid(ed, b)).toBe(true);
    ed.undo();
    expect(object(ed, b).x1).toBe(60);
  });
});

describe('modos de rotação e de escala', () => {
  it('R gira em passos de 15° em torno do eixo e mostra o ângulo', () => {
    const ed = editor();
    const id = place(ed, FILTER, 60, 60); // centro (78, 72)
    ed.setSelection([id]);
    ed.togglePoseMode('rotate');
    ed.pointerDown(input(90, 72));
    ed.pointerMove(input(78, 90));
    expect(ed.state.overlay.label?.text).toBe('90°');
    expect(ed.state.overlay.replaced?.get(id)).toBeDefined();
    ed.pointerUp(input(78, 90));
    expect(object(ed, id).rotation).toBe(90);
    expect(ed.state.overlay.replaced).toBeUndefined();
    expect(onGrid(ed, id)).toBe(true);
    ed.pointerDown(input(78, 84));
    ed.pointerMove(input(78 + 100 * Math.cos((80 * Math.PI) / 180), 72 + 100 * Math.sin((80 * Math.PI) / 180)));
    expect(ed.state.overlay.label?.text).toBe('75°');
    ed.pointerMove(input(78 + 100 * Math.cos((80 * Math.PI) / 180), 72 + 100 * Math.sin((80 * Math.PI) / 180), { shift: true }));
    expect(ed.state.overlay.label?.text).toBe('80°');
    ed.escape();
    expect(object(ed, id).rotation).toBe(90);
    ed.escape();
    expect(ed.state.poseMode).toBeUndefined();
  });

  it('S muda a escala pela borda e espelha ao passar do centro', () => {
    const ed = editor();
    const id = place(ed, FILTER, 60, 60);
    ed.setSelection([id]);
    ed.togglePoseMode('scale');
    drag(ed, [93, 72], [100.5, 72]);
    expect(object(ed, id)).toMatchObject({ scaleX: 1.5 });
    expect(object(ed, id).scaleY).toBeUndefined();
    ed.togglePoseMode('rotate');
    expect(ed.state.poseMode).toBe('rotate');
    ed.togglePoseMode('scale');
    const b = item(ed, id).bounds;
    drag(ed, [b.x + b.w - 3, 72], [b.x + 3, 72]);
    expect(object(ed, id).scaleX).toBe(-1.5);
    expect(stepScale(0.1, false)).toBe(0.25);
    expect(stepScale(-0.1, false)).toBe(-0.25);
    expect(stepScale(1.37, true)).toBe(1.37);
  });
});

describe('aba Desenho', () => {
  it('grava rotação e escala junto com as outras propriedades, numa edição só', () => {
    const ed = editor();
    const id = place(ed, FILTER, 60, 60);
    ed.applyComponentProperties([id], { rotation: 450, scaleX: -1, description: 'Filtro' });
    expect(object(ed, id)).toMatchObject({ rotation: 90, scaleX: -1 });
    expect(object(ed, id).dki?.description).toBe('Filtro');
    expect(onGrid(ed, id)).toBe(true);
    ed.undo();
    expect(object(ed, id).rotation).toBeUndefined();
    expect(object(ed, id).dki?.description).toBeUndefined();
  });
});
