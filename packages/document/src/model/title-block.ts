/**
 * Edição do carimbo do quadro de desenho como planilha (6.2): células por
 * linha e coluna, mescladas ou não; as células vazias de 1 × 1 não são
 * gravadas. Funções puras: devolvem um carimbo novo.
 */
import type { TitleBlock, TitleCell } from './frame.ts';

/** Retângulo de células, de (r0, c0) a (r1, c1), inclusive. */
export interface CellRange {
  r0: number;
  c0: number;
  r1: number;
  c1: number;
}

export function emptyCell(row: number, col: number): TitleCell {
  return { row, col, rows: 1, cols: 1, text: '', halign: 'left', valign: 'middle', height: 2.5 };
}

const covers = (c: TitleCell, row: number, col: number) => row >= c.row && row < c.row + c.rows && col >= c.col && col < c.col + c.cols;
const overlaps = (c: TitleCell, r: CellRange) => c.row <= r.r1 && c.row + c.rows - 1 >= r.r0 && c.col <= r.c1 && c.col + c.cols - 1 >= r.c0;

/** Célula gravada que cobre (row, col); a vazia de 1 × 1 se não houver. */
export function cellAt(t: TitleBlock, row: number, col: number): TitleCell {
  return t.cells.find((c) => covers(c, row, col)) ?? emptyCell(row, col);
}

/** O retângulo aumentado até conter inteiras as células mescladas que ele corta. */
export function expandRange(t: TitleBlock, r: CellRange): CellRange {
  let out = { r0: Math.min(r.r0, r.r1), c0: Math.min(r.c0, r.c1), r1: Math.max(r.r0, r.r1), c1: Math.max(r.c0, r.c1) };
  for (let grew = true; grew; ) {
    grew = false;
    for (const c of t.cells) {
      if (!overlaps(c, out)) continue;
      const next = { r0: Math.min(out.r0, c.row), c0: Math.min(out.c0, c.col), r1: Math.max(out.r1, c.row + c.rows - 1), c1: Math.max(out.c1, c.col + c.cols - 1) };
      if (next.r0 !== out.r0 || next.c0 !== out.c0 || next.r1 !== out.r1 || next.c1 !== out.c1) {
        out = next;
        grew = true;
      }
    }
  }
  return out;
}

const isBlank = (c: TitleCell) => !c.text && !c.image;

/** Mescla as células do retângulo numa só, com o conteúdo da primeira que tiver algum. */
export function mergeCells(t: TitleBlock, range: CellRange): TitleBlock {
  const r = expandRange(t, range);
  const inside = t.cells.filter((c) => overlaps(c, r)).sort((a, b) => a.row - b.row || a.col - b.col);
  const base = inside.find((c) => !isBlank(c)) ?? inside[0] ?? emptyCell(r.r0, r.c0);
  const merged: TitleCell = { ...base, row: r.r0, col: r.c0, rows: r.r1 - r.r0 + 1, cols: r.c1 - r.c0 + 1 };
  return { ...t, cells: [...t.cells.filter((c) => !overlaps(c, r)), merged] };
}

/** Desfaz a mescla da célula que cobre (row, col): o conteúdo fica na primeira. */
export function splitCell(t: TitleBlock, row: number, col: number): TitleBlock {
  return { ...t, cells: t.cells.map((c) => (covers(c, row, col) ? { ...c, rows: 1, cols: 1 } : c)) };
}

/** Muda a célula que cobre (row, col), criando-a se ela era vazia; vazia de novo, sai da lista. */
export function updateCell(t: TitleBlock, row: number, col: number, patch: Partial<Omit<TitleCell, 'row' | 'col' | 'rows' | 'cols'>>): TitleBlock {
  const old = cellAt(t, row, col);
  const next = { ...old, ...patch };
  const others = t.cells.filter((c) => !covers(c, row, col));
  const keep = !isBlank(next) || next.rows > 1 || next.cols > 1 || next.halign !== 'left' || next.valign !== 'middle' || next.height !== 2.5;
  return { ...t, cells: keep ? [...others, next] : others };
}

/** Insere uma coluna na posição `at` (0 = antes da primeira); as mescladas que a atravessam crescem. */
export function insertColumn(t: TitleBlock, at: number, width: number): TitleBlock {
  const i = Math.max(0, Math.min(at, t.cols.length));
  const cols = [...t.cols.slice(0, i), width, ...t.cols.slice(i)];
  const cells = t.cells.map((c) => (c.col >= i ? { ...c, col: c.col + 1 } : c.col + c.cols > i ? { ...c, cols: c.cols + 1 } : c));
  return { ...t, cols, cells };
}

export function insertRow(t: TitleBlock, at: number, height: number): TitleBlock {
  const i = Math.max(0, Math.min(at, t.rows.length));
  const rows = [...t.rows.slice(0, i), height, ...t.rows.slice(i)];
  const cells = t.cells.map((c) => (c.row >= i ? { ...c, row: c.row + 1 } : c.row + c.rows > i ? { ...c, rows: c.rows + 1 } : c));
  return { ...t, rows, cells };
}

/** Exclui a coluna `at` (fica ao menos uma): as células só dela saem, as mescladas encolhem. */
export function removeColumn(t: TitleBlock, at: number): TitleBlock {
  if (t.cols.length <= 1 || at < 0 || at >= t.cols.length) return t;
  const cols = t.cols.filter((_, k) => k !== at);
  const cells: TitleCell[] = [];
  for (const c of t.cells) {
    if (c.col > at) cells.push({ ...c, col: c.col - 1 });
    else if (c.col + c.cols - 1 < at) cells.push(c);
    else if (c.cols > 1) cells.push({ ...c, cols: c.cols - 1 });
  }
  return { ...t, cols, cells };
}

export function removeRow(t: TitleBlock, at: number): TitleBlock {
  if (t.rows.length <= 1 || at < 0 || at >= t.rows.length) return t;
  const rows = t.rows.filter((_, k) => k !== at);
  const cells: TitleCell[] = [];
  for (const c of t.cells) {
    if (c.row > at) cells.push({ ...c, row: c.row - 1 });
    else if (c.row + c.rows - 1 < at) cells.push(c);
    else if (c.rows > 1) cells.push({ ...c, rows: c.rows - 1 });
  }
  return { ...t, rows, cells };
}

/** Acrescenta uma linha de texto à célula que cobre (row, col): um marcador arrastado (6.2). */
export function appendToCell(t: TitleBlock, row: number, col: number, line: string): TitleBlock {
  const old = cellAt(t, row, col);
  return updateCell(t, row, col, { text: old.text ? `${old.text}\n${line}` : line });
}
