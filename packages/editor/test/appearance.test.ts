import { createPage } from '@sf/document';
import { describe, expect, it } from 'vitest';
import { lineJumps, PageEditor, type Scene } from '../src/index.ts';
import { EMPTY_SCOPE } from '../src/text/markers.ts';
import { PAGE_REF, resolveLinked } from '../src/text/textbox.ts';

const line = (ident: string, pts: [number, number][]) => ({ kind: 'line', ident, points: pts.map(([x, y]) => ({ x, y })) });

describe('aparência (4.8)', () => {
  it('saltos: o trecho horizontal salta o vertical de outra linha, não nas pontas nem na própria linha', () => {
    const scene = {
      items: [
        line('L1', [
          [0, 60],
          [120, 60],
        ]),
        line('L2', [
          [60, 0],
          [60, 120],
        ]),
        // Termina sobre L1 (junção em T): sem salto.
        line('L3', [
          [90, 0],
          [90, 60],
        ]),
        // Cruza a própria linha: sem salto.
        line('L4', [
          [200, 0],
          [200, 80],
          [150, 80],
          [150, 40],
          [260, 40],
        ]),
      ],
      hidden: new Set<string>(),
    } as unknown as Scene;
    const jumps = lineJumps(scene);
    expect([...(jumps.get('L1')?.get(1) ?? [])]).toEqual([60]);
    expect(jumps.has('L2')).toBe(false);
    expect(jumps.has('L4')).toBe(false);
  });

  it('vários atributos numa linha de texto ligado, com o separador', () => {
    const scope = { ...EMPTY_SCOPE, page: new Map([['Title', 'Prensa'], ['Author', 'Ana']]) };
    const text = `${PAGE_REF}Title;${PAGE_REF}Author`;
    expect(resolveLinked(text, undefined, scope)).toBe('');
    expect(resolveLinked(text, undefined, { ...scope, separator: ';' })).toBe('Prensa;Ana');
  });

  it('roda: zoom com Ctrl (padrão) ou sem tecla, e sentido invertido', () => {
    const ed = new PageEditor(createPage());
    ed.setView({ zoom: 1, x: 0, y: 0 });
    const at = { screen: { x: 100, y: 100 }, dx: 0, dy: 100, ctrl: false, shift: false };
    ed.wheel(at);
    expect(ed.state.view.zoom).toBe(1);
    ed.wheel({ ...at, ctrl: true });
    const out = ed.state.view.zoom;
    expect(out).toBeLessThan(1);
    ed.wheelZoom = { key: 'none', invert: true };
    ed.wheel(at);
    expect(ed.state.view.zoom).toBeCloseTo(1);
    ed.wheel({ ...at, ctrl: true });
    expect(ed.state.view.zoom).toBeCloseTo(1);
  });
});
