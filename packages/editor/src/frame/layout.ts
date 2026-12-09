/**
 * Quadro de desenho sobre a folha (6.2, D116): bordas, marcas de centro e de
 * dobra, divisões com rótulos na faixa entre as bordas (ISO 5457) e o
 * carimbo, com os textos das células resolvidos (marcadores e atributos,
 * 5.12). Tudo em unidades da página (0,25 mm); o quadro se ajusta a
 * qualquer tamanho de folha.
 */
import { type DivisionAxis, divisionLabels, divisionStops, type FrameAttribute, type FrameCorner, type FrameDivision, type FrameLine, type FrameLineType, type FrameSpec, type TitleBlock, type TitleCell } from '@sf/document';
import type { Point, Rect } from '../geometry.ts';
import type { TextScope } from '../text/markers.ts';
import { DEFAULT_TEXT_STYLE, PAGE_REF, PROJECT_REF, type TextStyle } from '../text/textbox.ts';

/** Unidades por milímetro. */
export const UNITS_PER_MM = 4;
const U = UNITS_PER_MM;

export interface FrameStroke {
  points: Point[];
  closed: boolean;
  /** Espessura, em unidades. */
  width: number;
  /** #AARRGGBB */
  color: string;
  type: FrameLineType;
}

export interface FrameText {
  rect: Rect;
  text: string;
  style: TextStyle;
}

export interface FrameImage {
  rect: Rect;
  src: string;
}

export interface FramePicture {
  strokes: FrameStroke[];
  texts: FrameText[];
  images: FrameImage[];
}

export interface FrameLayout {
  picture: FramePicture;
  /** Área de desenho dentro do quadro. */
  inner: Rect;
  /** Divisões do quadro (6.3), nos eixos em que ele as mostra. */
  divisions: { rows?: DivisionAxis; cols?: DivisionAxis };
  /** Retângulo do carimbo. */
  title?: Rect;
  /** Retângulo de cada célula do carimbo, na ordem de `cellsOf`. */
  cells: { cell: TitleCell; rect: Rect }[];
}

/** Altura dos rótulos das divisões: 3,5 mm (ISO 5457), menos se a faixa for estreita. */
const LABEL_MM = 3.5;
/** Espessura das linhas da grade do carimbo, em mm. */
const GRID_MM = 0.25;
/** Comprimento das marcas de dobra e da passagem das marcas de centro, em mm. */
const MARK_MM = 5;
/** Folha dobrada (A4), em mm. */
const FOLD_W = 210;
const FOLD_H = 297;
/** Margem das células, em mm. */
const CELL_PAD = 0.5;

/** Mapa que responde a qualquer nome. */
class EchoMap extends Map<string, string> {
  readonly #show: (name: string) => string;
  constructor(show: (name: string) => string) {
    super();
    this.#show = show;
  }
  override get(name: string): string {
    return this.#show(name);
  }
  override has(): boolean {
    return true;
  }
}

/**
 * Escopo do editor de quadros (6.2): cada variável mostra o próprio nome
 * (%PageNumber) e cada atributo o nome exibido entre ‹ ›, para ver onde cada
 * campo cai no carimbo.
 */
export function designScope(attributes: readonly FrameAttribute[]): TextScope {
  const labels = new Map(attributes.map((a) => [a.name, a.label || a.name]));
  const markers = new Proxy({} as Record<string, string>, { get: (_, k) => (typeof k === 'string' ? `%${k}` : undefined) });
  return { markers, page: new EchoMap((n) => `‹${labels.get(n) ?? n}›`), project: new EchoMap((n) => `‹${n}›`) };
}

/** Texto de uma célula: cada linha é texto fixo, "entre aspas", %Marcador, Page.atributo ou Project.atributo. */
export function cellText(text: string, scope: TextScope): string {
  return text
    .split('\n')
    .map((line) => {
      const l = line.trim();
      if (l.length >= 2 && l.startsWith('"') && l.endsWith('"')) return l.slice(1, -1);
      if (/^%\w+$/.test(l)) return scope.markers[l.slice(1)] ?? '';
      if (l.startsWith(PAGE_REF)) return scope.page.get(l.slice(PAGE_REF.length)) ?? '';
      if (l.startsWith(PROJECT_REF)) return scope.project.get(l.slice(PROJECT_REF.length)) ?? '';
      return line;
    })
    .join('\n');
}

/**
 * Células do carimbo, uma por espaço: as gravadas (com as mesclas, cortadas
 * na grade) e as vazias de 1 × 1 que sobram. Célula coberta por outra fica
 * de fora.
 */
export function cellsOf(t: TitleBlock): TitleCell[] {
  const nr = t.rows.length;
  const nc = t.cols.length;
  const taken = Array.from({ length: nr }, () => new Array<boolean>(nc).fill(false));
  const out: TitleCell[] = [];
  for (const c of t.cells) {
    if (c.row >= nr || c.col >= nc || taken[c.row]?.[c.col]) continue;
    const rows = Math.min(c.rows, nr - c.row);
    const cols = Math.min(c.cols, nc - c.col);
    let free = true;
    for (let r = c.row; r < c.row + rows && free; r++) for (let k = c.col; k < c.col + cols; k++) if (taken[r]?.[k]) free = false;
    const cell = free ? { ...c, rows, cols } : { ...c, rows: 1, cols: 1 };
    for (let r = cell.row; r < cell.row + cell.rows; r++) for (let k = cell.col; k < cell.col + cell.cols; k++) (taken[r] as boolean[])[k] = true;
    out.push(cell);
  }
  for (let r = 0; r < nr; r++) for (let k = 0; k < nc; k++) if (!taken[r]?.[k]) out.push({ row: r, col: k, rows: 1, cols: 1, text: '', halign: 'left', valign: 'middle', height: 2.5 });
  return out;
}

function box(r: Rect): Point[] {
  return [
    { x: r.x, y: r.y },
    { x: r.x + r.w, y: r.y },
    { x: r.x + r.w, y: r.y + r.h },
    { x: r.x, y: r.y + r.h },
  ];
}

function stroke(points: Point[], line: Pick<FrameLine, 'width' | 'color' | 'type'>, closed = false): FrameStroke {
  return { points, closed, width: line.width * U, color: line.color, type: line.type };
}

const label = (height: number): TextStyle => ({ ...DEFAULT_TEXT_STYLE, height, halign: 'center', valign: 'middle', autoWidth: false });

/** Canto do carimbo dentro do quadro interno. */
function titleOrigin(inner: Rect, w: number, h: number, corner: FrameCorner, dx: number, dy: number): Point {
  const right = corner.endsWith('right');
  const bottom = corner.startsWith('bottom');
  return { x: right ? inner.x + inner.w - w - dx : inner.x + dx, y: bottom ? inner.y + inner.h - h - dy : inner.y + dy };
}

function axis(d: FrameDivision, a: number, b: number): DivisionAxis {
  const stops = divisionStops(a, b, d.mode, d.count, d.width * U);
  return { stops, labels: divisionLabels(stops.length - 1, d.labels, d.first, d.reverse) };
}

/** Desenho do quadro na folha `sheet`, com os textos resolvidos no escopo da página. */
export function layoutFrame(spec: FrameSpec, sheet: Rect, scope: TextScope): FrameLayout {
  const picture: FramePicture = { strokes: [], texts: [], images: [] };
  const m = spec.margins;
  const outer: Rect = { x: sheet.x + m.left * U, y: sheet.y + m.top * U, w: sheet.w - (m.left + m.right) * U, h: sheet.h - (m.top + m.bottom) * U };
  if (outer.w <= 0 || outer.h <= 0) return { picture, inner: sheet, divisions: {}, cells: [] };
  const band = Math.max(0, Math.min(spec.band * U, outer.w / 2 - U, outer.h / 2 - U));
  const inner: Rect = { x: outer.x + band, y: outer.y + band, w: outer.w - 2 * band, h: outer.h - 2 * band };
  const { strokes, texts, images } = picture;
  if (spec.outer.show) strokes.push(stroke(box(outer), spec.outer, true));
  if (spec.inner.show && band > 0) strokes.push(stroke(box(inner), spec.inner, true));
  const thin = spec.inner.show ? spec.inner : spec.outer;

  // Marcas de centro (ISO 5457): da borda do papel até o quadro interno, no meio de cada lado.
  if (spec.centerMarks) {
    const mark = { width: Math.max(spec.outer.width, 0.5), color: spec.outer.color, type: 'solid' as const };
    const cx = outer.x + outer.w / 2;
    const cy = outer.y + outer.h / 2;
    const into = band > 0 ? band : MARK_MM * U;
    strokes.push(stroke([{ x: cx, y: sheet.y }, { x: cx, y: outer.y + into }], mark));
    strokes.push(stroke([{ x: cx, y: sheet.y + sheet.h }, { x: cx, y: outer.y + outer.h - into }], mark));
    strokes.push(stroke([{ x: sheet.x, y: cy }, { x: outer.x + into, y: cy }], mark));
    strokes.push(stroke([{ x: sheet.x + sheet.w, y: cy }, { x: outer.x + outer.w - into, y: cy }], mark));
  }

  // Marcas de dobra: traços nas bordas do papel onde a folha dobra para o formato A4.
  if (spec.foldMarks) {
    const mark = { width: thin.width, color: thin.color, type: 'solid' as const };
    const len = MARK_MM * U;
    for (let x = sheet.x + sheet.w - FOLD_W * U; x > sheet.x + U; x -= FOLD_W * U) {
      strokes.push(stroke([{ x, y: sheet.y }, { x, y: sheet.y + len }], mark));
      strokes.push(stroke([{ x, y: sheet.y + sheet.h }, { x, y: sheet.y + sheet.h - len }], mark));
    }
    for (let y = sheet.y + sheet.h - FOLD_H * U; y > sheet.y + U; y -= FOLD_H * U) {
      strokes.push(stroke([{ x: sheet.x, y }, { x: sheet.x + len, y }], mark));
      strokes.push(stroke([{ x: sheet.x + sheet.w, y }, { x: sheet.x + sheet.w - len, y }], mark));
    }
  }

  // Divisões (6.3): traços e rótulos na faixa entre as bordas, dos dois lados.
  const divisions: FrameLayout['divisions'] = {};
  const textHeight = Math.min(LABEL_MM * U, band * 0.7);
  if (spec.cols.show) {
    const d = axis(spec.cols, inner.x, inner.x + inner.w);
    divisions.cols = d;
    if (band > 0) {
      for (const x of d.stops.slice(1, -1)) {
        strokes.push(stroke([{ x, y: outer.y }, { x, y: inner.y }], thin));
        strokes.push(stroke([{ x, y: inner.y + inner.h }, { x, y: outer.y + outer.h }], thin));
      }
      d.labels.forEach((text, i) => {
        const x = d.stops[i] as number;
        const w = (d.stops[i + 1] as number) - x;
        texts.push({ rect: { x, y: outer.y, w, h: band }, text, style: label(textHeight) });
        texts.push({ rect: { x, y: inner.y + inner.h, w, h: band }, text, style: label(textHeight) });
      });
    }
  }
  if (spec.rows.show) {
    const d = axis(spec.rows, inner.y, inner.y + inner.h);
    divisions.rows = d;
    if (band > 0) {
      for (const y of d.stops.slice(1, -1)) {
        strokes.push(stroke([{ x: outer.x, y }, { x: inner.x, y }], thin));
        strokes.push(stroke([{ x: inner.x + inner.w, y }, { x: outer.x + outer.w, y }], thin));
      }
      d.labels.forEach((text, i) => {
        const y = d.stops[i] as number;
        const h = (d.stops[i + 1] as number) - y;
        texts.push({ rect: { x: outer.x, y, w: band, h }, text, style: label(textHeight) });
        texts.push({ rect: { x: inner.x + inner.w, y, w: band, h }, text, style: label(textHeight) });
      });
    }
  }

  // Carimbo: grade de células no canto escolhido, com a borda na espessura da linha interna.
  const t = spec.title;
  const cells: FrameLayout['cells'] = [];
  let title: Rect | undefined;
  if (t.cols.length && t.rows.length) {
    const xs = [0];
    for (const w of t.cols) xs.push((xs.at(-1) as number) + w * U);
    const ys = [0];
    for (const h of t.rows) ys.push((ys.at(-1) as number) + h * U);
    const w = xs.at(-1) as number;
    const h = ys.at(-1) as number;
    const at = titleOrigin(inner, w, h, t.corner, t.dx * U, t.dy * U);
    title = { x: at.x, y: at.y, w, h };
    const grid = { width: GRID_MM, color: thin.color, type: 'solid' as const };
    for (const c of cellsOf(t)) {
      const rect: Rect = { x: at.x + (xs[c.col] as number), y: at.y + (ys[c.row] as number), w: (xs[c.col + c.cols] as number) - (xs[c.col] as number), h: (ys[c.row + c.rows] as number) - (ys[c.row] as number) };
      cells.push({ cell: c, rect });
      if (t.grid) strokes.push(stroke(box(rect), grid, true));
      const pad = CELL_PAD * U;
      const content: Rect = { x: rect.x + pad, y: rect.y + pad, w: Math.max(0, rect.w - 2 * pad), h: Math.max(0, rect.h - 2 * pad) };
      if (c.image) images.push({ rect: content, src: c.image });
      const shown = cellText(c.text, scope);
      if (shown.trim()) texts.push({ rect: content, text: shown, style: { ...DEFAULT_TEXT_STYLE, height: c.height * U, halign: c.halign, valign: c.valign, autoWidth: false } });
    }
    strokes.push(stroke(box(title), { width: Math.max(thin.width, GRID_MM), color: thin.color, type: 'solid' }, true));
  }
  return { picture, inner, divisions, ...(title ? { title } : {}), cells };
}
