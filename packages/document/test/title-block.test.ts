import { describe, expect, it } from 'vitest';
import { appendToCell, cellAt, emptyCell, expandRange, insertColumn, insertRow, mergeCells, removeColumn, removeRow, splitCell, type TitleBlock, updateCell } from '../src/index.ts';

function block(): TitleBlock {
  return {
    cols: [20, 40, 20],
    rows: [6, 6, 6],
    grid: true,
    corner: 'bottom-right',
    dx: 0,
    dy: 0,
    cells: [
      { ...emptyCell(0, 0), text: '"Título"' },
      { ...emptyCell(0, 1), text: 'Page.Title', cols: 2 },
      { ...emptyCell(2, 2), text: '%PageNumber' },
    ],
  };
}

describe('carimbo como planilha (6.2)', () => {
  it('célula que cobre uma posição; as que faltam são vazias de 1 × 1', () => {
    const t = block();
    expect(cellAt(t, 0, 2).text).toBe('Page.Title');
    expect(cellAt(t, 1, 1)).toEqual(emptyCell(1, 1));
  });

  it('a escolha cresce até conter as mescladas inteiras', () => {
    expect(expandRange(block(), { r0: 0, c0: 2, r1: 1, c1: 2 })).toEqual({ r0: 0, c0: 1, r1: 1, c1: 2 });
  });

  it('mesclar junta tudo numa célula com o primeiro conteúdo; dividir volta a 1 × 1', () => {
    const merged = mergeCells(block(), { r0: 1, c0: 0, r1: 0, c1: 0 });
    const c = cellAt(merged, 1, 0);
    expect(c).toMatchObject({ row: 0, col: 0, rows: 2, cols: 1, text: '"Título"' });
    expect(merged.cells).toHaveLength(3);
    const split = splitCell(merged, 1, 0);
    expect(cellAt(split, 0, 0)).toMatchObject({ rows: 1, cols: 1, text: '"Título"' });
    expect(cellAt(split, 1, 0).text).toBe('');
  });

  it('inserir coluna desloca as de depois e alarga as mescladas que ela atravessa', () => {
    const t = insertColumn(block(), 2, 15);
    expect(t.cols).toEqual([20, 40, 15, 20]);
    expect(cellAt(t, 0, 1)).toMatchObject({ col: 1, cols: 3 });
    expect(cellAt(t, 2, 3).text).toBe('%PageNumber');
    const before = insertColumn(block(), 0, 10);
    expect(cellAt(before, 0, 1).text).toBe('"Título"');
  });

  it('excluir coluna tira as células só dela e encolhe as mescladas', () => {
    const t = removeColumn(block(), 2);
    expect(t.cols).toEqual([20, 40]);
    expect(cellAt(t, 0, 1)).toMatchObject({ cols: 1, text: 'Page.Title' });
    expect(t.cells.some((c) => c.text === '%PageNumber')).toBe(false);
    expect(removeColumn({ ...block(), cols: [10] }, 0).cols).toEqual([10]);
  });

  it('linhas: inserir e excluir', () => {
    const t = insertRow(block(), 1, 8);
    expect(t.rows).toEqual([6, 8, 6, 6]);
    expect(cellAt(t, 3, 2).text).toBe('%PageNumber');
    const r = removeRow(block(), 0);
    expect(r.rows).toEqual([6, 6]);
    expect(cellAt(r, 1, 2).text).toBe('%PageNumber');
    expect(r.cells).toHaveLength(1);
  });

  it('mudar uma célula cria a gravada; vazia de novo, sai da lista; marcadores entram como nova linha', () => {
    let t = updateCell(block(), 1, 1, { text: 'Rev.', halign: 'center' });
    expect(cellAt(t, 1, 1)).toMatchObject({ text: 'Rev.', halign: 'center' });
    t = updateCell(t, 1, 1, { text: '', halign: 'left' });
    expect(t.cells).toHaveLength(3);
    t = appendToCell(t, 0, 0, 'Page.Client');
    expect(cellAt(t, 0, 0).text).toBe('"Título"\nPage.Client');
  });
});
