/**
 * Folhas da impressão (6.10): o papel menos as margens adicionais é a área
 * útil; na escala pedida, a página que não cabe nela é dividida em várias
 * folhas (colunas × linhas), cada uma com o seu pedaço. "Ajustar" escolhe a
 * maior escala em que a página cabe numa folha. Cada folha vira um desenho
 * gravado no tamanho do papel, para a pré-visualização, a impressão (SVG) e
 * o arquivo PDF.
 */
import { type Drawing, type EditorState, type ExportPaint, paintForExport, RecordingContext, UNITS_PER_MM, withBase } from '@sf/editor';

export interface PaperFormat {
  name: string;
  /** Retrato, em mm. */
  width: number;
  height: number;
}

export const PAPER_FORMATS: readonly PaperFormat[] = [
  { name: 'A5', width: 148, height: 210 },
  { name: 'A4', width: 210, height: 297 },
  { name: 'A3', width: 297, height: 420 },
  { name: 'A2', width: 420, height: 594 },
  { name: 'A1', width: 594, height: 841 },
  { name: 'A0', width: 841, height: 1189 },
  { name: 'Carta', width: 215.9, height: 279.4 },
  { name: 'Ofício', width: 215.9, height: 355.6 },
  { name: 'Tabloide', width: 279.4, height: 431.8 },
];

export interface Margins {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface SheetLayout {
  /** Papel já orientado, em mm. */
  paper: { width: number; height: number };
  margins: Margins;
  /** Fração do tamanho real (1 = 100%), ou ajustar a uma folha. */
  scale: number | 'fit';
}

export interface MmRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Sheet {
  col: number;
  row: number;
  /** Pedaço da página nesta folha, em mm a partir do canto da página. */
  area: MmRect;
  /** Onde o pedaço fica no papel, em mm. */
  at: { x: number; y: number };
}

export interface Tiling {
  scale: number;
  cols: number;
  rows: number;
  /** Área útil do papel, em mm. */
  printable: MmRect;
  sheets: Sheet[];
}

/** Papel na orientação: automática segue a da página. */
export function orientPaper(format: PaperFormat, orientation: 'auto' | 'portrait' | 'landscape', page: { width: number; height: number }): { width: number; height: number } {
  const landscape = orientation === 'landscape' || (orientation === 'auto' && page.width > page.height);
  return landscape ? { width: format.height, height: format.width } : { width: format.width, height: format.height };
}

/** Margens que deixam área útil: no máximo até sobrar 10 mm. */
export function marginsProblem(paper: { width: number; height: number }, m: Margins): string | undefined {
  if ([m.left, m.top, m.right, m.bottom].some((v) => !Number.isFinite(v) || v < 0)) return 'Margens não podem ser negativas.';
  if (paper.width - m.left - m.right < 10 || paper.height - m.top - m.bottom < 10) return 'Margens grandes demais para o papel.';
  return undefined;
}

export function tilePage(page: { width: number; height: number }, layout: SheetLayout): Tiling {
  const { paper, margins: m } = layout;
  const pw = Math.max(1, paper.width - m.left - m.right);
  const ph = Math.max(1, paper.height - m.top - m.bottom);
  const scale = layout.scale === 'fit' ? Math.min(pw / page.width, ph / page.height) : layout.scale;
  const eps = 1e-6;
  const cols = Math.max(1, Math.ceil((page.width * scale) / pw - eps));
  const rows = Math.max(1, Math.ceil((page.height * scale) / ph - eps));
  // Numa folha só, a página fica no centro da área útil.
  const single = cols === 1 && rows === 1;
  const sheets: Sheet[] = [];
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const x = (col * pw) / scale;
      const y = (row * ph) / scale;
      const area = { x, y, w: Math.min(pw / scale, page.width - x), h: Math.min(ph / scale, page.height - y) };
      const at = single ? { x: m.left + (pw - page.width * scale) / 2, y: m.top + (ph - page.height * scale) / 2 } : { x: m.left, y: m.top };
      sheets.push({ col, row, area, at });
    }
  return { scale, cols, rows, printable: { x: m.left, y: m.top, w: pw, h: ph }, sheets };
}

/** A folha como desenho no tamanho do papel (1 px = 1 unidade = 0,25 mm): o pedaço da página, recortado e na escala. */
export function sheetDrawing(state: EditorState, paint: ExportPaint, paper: { width: number; height: number }, sheet: Sheet, scale: number): Drawing {
  const u = UNITS_PER_MM;
  const g = new RecordingContext(paper.width * u, paper.height * u);
  const ctx = g.context;
  ctx.beginPath();
  ctx.rect(sheet.at.x * u, sheet.at.y * u, sheet.area.w * scale * u, sheet.area.h * scale * u);
  ctx.clip();
  const s = state.sheet;
  const area = { x: s.x + sheet.area.x * u, y: s.y + sheet.area.y * u, w: sheet.area.w * u, h: sheet.area.h * u };
  paintForExport(withBase(ctx, [scale, 0, 0, scale, sheet.at.x * u, sheet.at.y * u]), state, { ...paint, area });
  return g.drawing();
}
