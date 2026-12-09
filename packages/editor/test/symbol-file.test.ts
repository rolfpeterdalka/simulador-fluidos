import { describe, expect, it } from 'vitest';
import { createGraphic, graphicShape, graphicsShapes, readSymbolFile, symbolFileObjects, symbolFileText } from '../src/index.ts';

describe('arquivo de símbolo avulso (19.1)', () => {
  it('grava os elementos gráficos com a origem no canto e lê de volta', () => {
    let n = 0;
    const id = () => `O${++n}`;
    const objs = [createGraphic(id(), { kind: 'rect', x: 100, y: 50, w: 40, h: 20 }), createGraphic(id(), { kind: 'line', x1: 100, y1: 90, x2: 160, y2: 90 })];
    const text = symbolFileText(graphicsShapes(objs));
    expect(text).toContain('<sfd-symbol');
    const def = readSymbolFile(text);
    if (typeof def === 'string') throw new Error(def);
    expect(def.width).toBe(60);
    expect(def.height).toBe(40);
    const back = symbolFileObjects(def, { x: 10, y: 10 }, id);
    expect(back).toHaveLength(2);
    expect(back.map((o) => ('x1' in o ? [o.x1, o.y1] : []))).toEqual([
      [10, 10],
      [10, 50],
    ]);
    expect(graphicShape(back[0] as never)?.kind).toBe('rect');
  });

  it('a escala do objeto entra nos elementos', () => {
    const o = createGraphic('O1', { kind: 'rect', x: 0, y: 0, w: 10, h: 10 });
    o.width = 20;
    const [s] = graphicsShapes([o]);
    expect(s).toMatchObject({ kind: 'rect', w: 20, h: 10 });
  });

  it('aceita raiz de outro programa só com elemento symbol; recusa o resto', () => {
    const inner = '<symbol width="10" height="10"><symbol-layer ident="L"><line x1="0" y1="0" x2="10" y2="10"/></symbol-layer></symbol>';
    expect(typeof readSymbolFile(`<?xml version="1.0"?><Familia2>${inner}</Familia2>`)).toBe('object');
    expect(readSymbolFile('<outra>' + inner + '</outra>')).toBe('O arquivo não traz um símbolo.');
    expect(readSymbolFile('não é xml <')).toBe('O arquivo não é XML.');
  });
});
