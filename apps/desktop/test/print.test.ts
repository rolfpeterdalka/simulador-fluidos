import { commands, createComponent, createPage, nextIdent } from '@sf/document';
import { PageEditor } from '@sf/editor';
import { describe, expect, it } from 'vitest';
import { withCopies } from '../src/print/print.ts';
import { marginsProblem, orientPaper, PAPER_FORMATS, sheetDrawing, tilePage } from '../src/print/sheets.ts';

const A4 = PAPER_FORMATS.find((p) => p.name === 'A4')!;
const margins = { left: 10, top: 10, right: 10, bottom: 10 };

describe('folhas da impressão', () => {
  it('divide a página que não cabe em colunas e linhas', () => {
    const t = tilePage({ width: 420, height: 297 }, { paper: { width: 210, height: 297 }, margins, scale: 1 });
    expect([t.cols, t.rows, t.sheets.length]).toEqual([3, 2, 6]);
    expect(t.printable).toEqual({ x: 10, y: 10, w: 190, h: 277 });
    expect(t.sheets[2]?.area).toEqual({ x: 380, y: 0, w: 40, h: 277 });
    expect(t.sheets[5]?.area).toEqual({ x: 380, y: 277, w: 40, h: 20 });
    expect(t.sheets.every((s) => s.at.x === 10 && s.at.y === 10)).toBe(true);
  });

  it('ajusta à folha e centraliza na área útil', () => {
    const t = tilePage({ width: 420, height: 297 }, { paper: { width: 297, height: 210 }, margins, scale: 'fit' });
    expect(t.sheets).toHaveLength(1);
    expect(t.scale).toBeCloseTo(190 / 297);
    const s = t.sheets[0]!;
    expect(s.at.x).toBeCloseTo(10 + (277 - 420 * t.scale) / 2);
    expect(s.at.y).toBeCloseTo(10);
  });

  it('meia escala põe a página A3 numa folha A4 em paisagem', () => {
    const t = tilePage({ width: 420, height: 297 }, { paper: orientPaper(A4, 'auto', { width: 420, height: 297 }), margins: { left: 0, top: 0, right: 0, bottom: 0 }, scale: 0.5 });
    expect([t.cols, t.rows]).toEqual([1, 1]);
  });

  it('orienta o papel e confere as margens', () => {
    expect(orientPaper(A4, 'auto', { width: 297, height: 210 })).toEqual({ width: 297, height: 210 });
    expect(orientPaper(A4, 'portrait', { width: 297, height: 210 })).toEqual({ width: 210, height: 297 });
    expect(marginsProblem({ width: 210, height: 297 }, margins)).toBeUndefined();
    expect(marginsProblem({ width: 210, height: 297 }, { ...margins, left: 150, right: 55 })).toMatch(/grandes demais/);
    expect(marginsProblem({ width: 210, height: 297 }, { ...margins, top: -1 })).toMatch(/negativas/);
  });

  it('cópias agrupadas ou folha a folha', () => {
    expect(withCopies(['1', '2'], 2, true)).toEqual(['1', '2', '1', '2']);
    expect(withCopies(['1', '2'], 2, false)).toEqual(['1', '1', '2', '2']);
  });

  it('cada folha é um desenho no tamanho do papel, recortado no pedaço da página', () => {
    const ed = new PageEditor(createPage());
    const ident = nextIdent(ed.state.page.objects, 'O');
    ed.apply('Inserir', (p) => commands.addObject(p, createComponent('Pneu.Supply.AirFilter', { ident, x1: 60, y1: 60 })));
    const page = { width: ed.state.sheet.w / 4, height: ed.state.sheet.h / 4 };
    const t = tilePage(page, { paper: { width: 210, height: 297 }, margins, scale: 2 });
    expect(t.sheets.length).toBeGreaterThan(1);
    const d = sheetDrawing(ed.state, {}, { width: 210, height: 297 }, t.sheets[0]!, t.scale);
    expect([d.width, d.height]).toEqual([840, 1188]);
    expect(d.clips[0]?.segments[0]).toEqual({ op: 'M', x: 40, y: 40 });
    expect(d.ops.length).toBeGreaterThan(2);
    expect(d.ops.every((op) => op.clip === 0)).toBe(true);
  });
});
