/**
 * Tabelas (6.7, D146): um grupo com o modelo da tabela num atributo do
 * usuário reservado (`@tabela`, JSON) e, como filhos, um texto por célula
 * e os retângulos das bordas, refeitos a cada edição. Assim a tabela se
 * move, copia, apaga, imprime e exporta como qualquer grupo.
 *
 * Célula: texto fixo; `%Marcador`, `Page.Atributo` ou `Project.Atributo`
 * viram texto ligado (resolvido pela página); `~chave` mostra a tradução.
 */
import type { CircuitObject, TextBoxObject } from '@sf/document';
import { createGraphic } from '../graphics/graphic.ts';
import type { TextMeasure } from '../text/markup.ts';
import { createTextBox, DEFAULT_TEXT_STYLE, type HAlign, PAGE_REF, PROJECT_REF, type TextStyle } from '../text/textbox.ts';

export const TABLE_KEY = '@tabela';

export interface TableCell {
  text: string;
  halign?: HAlign;
  color?: string;
}

export interface TableMerge {
  r: number;
  c: number;
  rs: number;
  cs: number;
}

export interface TableModel {
  /** Larguras das colunas e alturas das linhas, em unidades (0,25 mm). */
  cols: number[];
  rows: number[];
  cells: TableCell[][];
  merges: TableMerge[];
  borders: 'all' | 'outer' | 'none';
  font: string;
  /** Altura do texto, em unidades. */
  height: number;
}

export function newTable(rows = 3, cols = 3): TableModel {
  return {
    cols: Array.from({ length: cols }, () => 120),
    rows: Array.from({ length: rows }, () => 24),
    cells: Array.from({ length: rows }, () => Array.from({ length: cols }, () => ({ text: '' }))),
    merges: [],
    borders: 'all',
    font: DEFAULT_TEXT_STYLE.font,
    height: 12,
  };
}

/** Modelo gravado no grupo, ou `undefined` se o grupo não é tabela. */
export function readTable(o: { userData?: readonly { name: string; value: string }[] }): TableModel | undefined {
  const v = o.userData?.find((a) => a.name === TABLE_KEY)?.value;
  if (!v) return undefined;
  try {
    return normalizeTable(JSON.parse(v) as TableModel);
  } catch {
    return undefined;
  }
}

/** Acerta o tamanho das listas (linhas e colunas novas ganham células vazias) e as mesclagens que saem da tabela. */
export function normalizeTable(m: TableModel): TableModel {
  const rows = m.rows.length;
  const cols = m.cols.length;
  const cells = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => m.cells[r]?.[c] ?? { text: '' }));
  const merges = m.merges.filter((g) => g.r >= 0 && g.c >= 0 && g.r + g.rs <= rows && g.c + g.cs <= cols && g.rs * g.cs > 1);
  return { ...m, cells, merges };
}

/** Mesclagem que cobre a célula (a dona fica no canto de cima à esquerda). */
export function mergeAt(m: TableModel, r: number, c: number): TableMerge | undefined {
  return m.merges.find((g) => r >= g.r && r < g.r + g.rs && c >= g.c && c < g.c + g.cs);
}

const isLinked = (t: string) => t.split('\n').some((l) => l.trim().startsWith('%') || l.trim().startsWith(PAGE_REF) || l.trim().startsWith(PROJECT_REF));

const sum = (v: readonly number[], to: number) => v.slice(0, to).reduce((a, b) => a + b, 0);

/** Objetos da tabela na página, a partir do canto `at`; `ident` dá os idents novos. */
export function tableObjects(m: TableModel, at: { x: number; y: number }, ident: () => string, measure?: TextMeasure): CircuitObject[] {
  const out: CircuitObject[] = [];
  const W = sum(m.cols, m.cols.length);
  const H = sum(m.rows, m.rows.length);
  for (let r = 0; r < m.rows.length; r++) {
    for (let c = 0; c < m.cols.length; c++) {
      const g = mergeAt(m, r, c);
      if (g && (g.r !== r || g.c !== c)) continue;
      const x = at.x + sum(m.cols, c);
      const y = at.y + sum(m.rows, r);
      const w = g ? sum(m.cols, c + g.cs) - sum(m.cols, c) : (m.cols[c] as number);
      const h = g ? sum(m.rows, r + g.rs) - sum(m.rows, r) : (m.rows[r] as number);
      if (m.borders === 'all') out.push(createGraphic(ident(), { kind: 'rect', x, y, w, h, width: 0.7 }));
      const cell = m.cells[r]?.[c];
      if (!cell?.text) continue;
      const style: TextStyle = { ...DEFAULT_TEXT_STYLE, font: m.font, height: m.height, halign: cell.halign ?? 'left', autoWidth: false, ...(cell.color ? { color: cell.color } : {}) };
      const box: TextBoxObject = createTextBox(ident(), x + 2, y + Math.max(1, (h - m.height * 1.25) / 2), cell.text, { style, ...(measure ? { measure } : {}) });
      box.width = Math.max(1, w - 4);
      if (isLinked(cell.text)) box.isLink = true;
      out.push(box);
    }
  }
  if (m.borders === 'outer') out.push(createGraphic(ident(), { kind: 'rect', x: at.x, y: at.y, w: W, h: H, width: 0.7 }));
  return out;
}
