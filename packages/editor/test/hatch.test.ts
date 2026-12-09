import { graphicSymbolXml, type Shape, symbolFromXml } from '@sf/symbols';
import { describe, expect, it } from 'vitest';
import { withoutFill } from '../src/index.ts';

describe('hachura (5.11)', () => {
  it('até dois padrões e "acompanhar o objeto" vão para o XML e voltam', () => {
    const shapes: Shape[] = [
      { kind: 'rect', x: 0, y: 0, w: 24, h: 12, fill: '#ffff00', hatch: [{ angle: 45, spacing: 8 }, { angle: -45, spacing: 6, color: '#ff0000', dash: 'dash', width: 2 }], hatchFollow: true },
      { kind: 'arc', cx: 12, cy: 6, r: 12, start: 0, end: 120, closure: 'segment', hatch: [{ angle: 0, spacing: 4 }] },
      { kind: 'polyline', points: [0, 0, 12, 0, 6, 9], closed: true, hatch: [{ angle: 90, spacing: 3 }] },
    ];
    const back = symbolFromXml(graphicSymbolXml(36, 18, shapes));
    expect(back.layers[0]?.shapes).toEqual(shapes);
  });

  it('sem preenchimento possível, sai também a hachura', () => {
    const s: Shape = { kind: 'circle', cx: 0, cy: 0, r: 6, hatch: [{ angle: 45, spacing: 8 }], hatchFollow: true };
    expect(withoutFill(s)).toEqual({ kind: 'circle', cx: 0, cy: 0, r: 6 });
  });
});
