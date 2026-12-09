/**
 * Folha, divisões e quadro de desenho da página (6.1, 6.2, 6.3, 19.2, 19.6).
 *
 * Tamanho da folha: grupo `drawing-size` (largura, altura, unidade e
 * `landscape`). Módulo M: grupo `basic-length`. Divisões de página: grupo
 * `page-division`, com as posições das divisões em unidades de 0,25 mm a
 * partir do canto da folha e os rótulos, um por linha.
 *
 * Quadro de desenho, Modelo proposto (D116): grupo `drawing-frame`.
 * `inherit="true"` usa o quadro do nó de cima (pasta ou projeto); senão o
 * filho `<frame-spec>` descreve um quadro paramétrico (tamanho preferido,
 * bordas, divisões, carimbo, atributos e posição do carimbo), desenhado
 * sobre a folha qualquer que seja o tamanho dela, e o filho
 * `<circuit-objects>` traz os objetos de uma página usada como quadro (marca
 * d'água, aviso de direitos). `file` lembra o arquivo de onde o quadro veio.
 * Sem o grupo, a página herda; no projeto, sem o grupo, não há quadro.
 */
import { readObjects } from '../format/objects-read.ts';
import { writeObjects } from '../format/objects-write.ts';
import { formatNumber, parseBool, parseNumber } from '../format/values.ts';
import { attr, el, elements, firstElement, isElement, setAttr, textOf, type XmlElement } from '../xml/tree.ts';
import { findGroup, getProperty, setProperty } from './properties.ts';
import type { NamedValue } from './attributes.ts';
import type { CircuitObject, CircuitPage, PageProperties, TreeFolder } from './types.ts';

// ── Tamanho da folha e módulo ────────────────────────────────────────

export interface PaperFormat {
  id: string;
  label: string;
  /** Retrato, em mm. */
  width: number;
  height: number;
}

/** Formatos da lista (6.1): série A da ISO 216 e os formatos norte-americanos. */
export const PAPER_FORMATS: readonly PaperFormat[] = [
  { id: 'A0', label: 'A0', width: 841, height: 1189 },
  { id: 'A1', label: 'A1', width: 594, height: 841 },
  { id: 'A2', label: 'A2', width: 420, height: 594 },
  { id: 'A3', label: 'A3', width: 297, height: 420 },
  { id: 'A4', label: 'A4', width: 210, height: 297 },
  { id: 'A5', label: 'A5', width: 148, height: 210 },
  { id: 'letter', label: 'Carta', width: 215.9, height: 279.4 },
  { id: 'legal', label: 'Ofício', width: 215.9, height: 355.6 },
  { id: 'tabloid', label: 'Tabloide', width: 279.4, height: 431.8 },
];

/** Formato da lista com estas dimensões em mm, em qualquer orientação (tolerância de 0,5 mm). */
export function paperFormatOf(width: number, height: number): PaperFormat | undefined {
  const near = (a: number, b: number) => Math.abs(a - b) <= 0.5;
  return PAPER_FORMATS.find((f) => (near(f.width, width) && near(f.height, height)) || (near(f.width, height) && near(f.height, width)));
}

/** Milímetros por unidade de comprimento aceita no tamanho da folha. */
const LENGTH_MM: Record<string, number> = { mm: 1, cm: 10, m: 1000, in: 25.4 };

/** Tamanho da folha em mm (19.2); unidade desconhecida vale como milímetro. */
export function drawingSizeMm(props: PageProperties): { width: number; height: number } {
  const g = findGroup(props, 'drawing-size');
  const k = LENGTH_MM[getProperty(g, 'unit')?.value ?? 'mm'] ?? 1;
  const w = parseNumber(getProperty(g, 'width')?.value) ?? 210;
  const h = parseNumber(getProperty(g, 'height')?.value) ?? 297;
  return { width: w * k, height: h * k };
}

/** Muda o tamanho da folha, em mm; `landscape` acompanha (19.6). Use dentro de uma edição. */
export function setDrawingSize(props: PageProperties, width: number, height: number): void {
  setProperty(props, 'drawing-size', 'width', formatNumber(round(width)));
  setProperty(props, 'drawing-size', 'height', formatNumber(round(height)));
  setProperty(props, 'drawing-size', 'unit', 'mm');
  const g = findGroup(props, 'drawing-size');
  if (g) setAttr(g, 'landscape', width > height ? 'true' : 'false');
}

/** Módulo M de desenho, em mm (6.1, padrão 1,5 mm). */
export function drawingModule(props: PageProperties): number {
  const v = getProperty(findGroup(props, 'basic-length'), 'M');
  const unit = getProperty(findGroup(props, 'basic-length'), 'unit')?.value ?? 'mm';
  const m = parseNumber(v?.value);
  return m !== undefined && m > 0 ? m * (LENGTH_MM[unit] ?? 1) : 1.5;
}

export function setDrawingModule(props: PageProperties, mm: number): void {
  setProperty(props, 'basic-length', 'M', formatNumber(round(mm)));
  setProperty(props, 'basic-length', 'unit', 'mm');
}

function round(v: number): number {
  return Math.round(v * 1000) / 1000;
}

// ── Divisões de página (6.3) ─────────────────────────────────────────

export interface DivisionAxis {
  /** Posições das divisões, em unidades de 0,25 mm a partir do canto da folha, crescentes. */
  stops: number[];
  /** Rótulo de cada faixa entre duas divisões. */
  labels: string[];
}

export interface PageDivisions {
  rows: DivisionAxis;
  cols: DivisionAxis;
}

function readStops(s: string | undefined): number[] {
  return (s ?? '')
    .split(/[\s;]+/)
    .map((v) => parseNumber(v))
    .filter((v): v is number => v !== undefined);
}

function readLabels(g: XmlElement | undefined, name: string): string[] {
  const e = g ? firstElement(g, name) : undefined;
  return e ? textOf(e).split('\n').map((l) => l.trim()) : [];
}

export function pageDivisions(props: PageProperties): PageDivisions {
  const g = findGroup(props, 'page-division');
  const axis = (stops: string, labels: string, fallback: string): DivisionAxis => ({
    stops: readStops(getProperty(g, stops)?.value ?? fallback),
    labels: readLabels(g, labels),
  });
  return {
    rows: axis('row-tab-stops', 'row-descriptions', '0 198 396 594 792 990 1188'),
    cols: axis('col-tab-stops', 'col-descriptions', '0 210 420 630 840'),
  };
}

/** Grava as divisões (posições e rótulos). Use dentro de uma edição. */
export function setPageDivisions(props: PageProperties, d: PageDivisions): void {
  setProperty(props, 'page-division', 'row-tab-stops', d.rows.stops.map((v) => formatNumber(round(v))).join(' '));
  setProperty(props, 'page-division', 'col-tab-stops', d.cols.stops.map((v) => formatNumber(round(v))).join(' '));
  const g = findGroup(props, 'page-division');
  if (!g) return;
  for (const [name, labels] of [
    ['row-descriptions', d.rows.labels],
    ['col-descriptions', d.cols.labels],
  ] as const) {
    const old = firstElement(g, name);
    const next = el(name, [], [{ text: labels.join('\n') }]);
    const i = old ? g.children.indexOf(old) : -1;
    if (i >= 0) g.children[i] = next;
    else g.children.push(next);
  }
}

export type DivisionLabels = 'numbers' | 'upper' | 'lower';

/**
 * Rótulos das faixas: números a partir de `first`, ou letras a partir da
 * letra de ordem `first` (1 = A), sem I e O (ISO 5457), seguindo com AA, AB...
 * `reverse` numera da última faixa para a primeira.
 */
export function divisionLabels(count: number, style: DivisionLabels, first = 1, reverse = false): string[] {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const letter = (n: number): string => {
    let s = '';
    let k = n;
    do {
      s = (letters[k % letters.length] as string) + s;
      k = Math.floor(k / letters.length) - 1;
    } while (k >= 0);
    return style === 'lower' ? s.toLowerCase() : s;
  };
  const out = Array.from({ length: Math.max(0, count) }, (_, i) => (style === 'numbers' ? String(first + i) : letter(Math.max(0, first - 1) + i)));
  return reverse ? out.reverse() : out;
}

/** Ordem de um rótulo de letras (A = 1, Z = 24, AA = 25), sem I e O; undefined se não for de letras. */
function letterOrder(s: string): number | undefined {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let n = 0;
  for (const ch of s.toUpperCase()) {
    const i = letters.indexOf(ch);
    if (i < 0) return undefined;
    n = n * letters.length + i + 1;
  }
  return n > 0 ? n : undefined;
}

/** Primeiro item digitado ("1", "A", "c") na ordem de `divisionLabels`; undefined se não servir para o estilo. */
export function firstDivisionItem(text: string, style: DivisionLabels): number | undefined {
  const t = text.trim();
  if (style === 'numbers') return /^-?\d+$/.test(t) ? Number(t) : undefined;
  if (style === 'upper' ? t !== t.toUpperCase() : t !== t.toLowerCase()) return undefined;
  return letterOrder(t);
}

/**
 * Estilo, primeiro item e sentido que geram estes rótulos (o diálogo de
 * divisões mostra assim os gravados); undefined se forem rótulos livres.
 */
export function guessDivisionLabels(labels: readonly string[]): { style: DivisionLabels; first: number; reverse: boolean } | undefined {
  const n = labels.length;
  if (!n) return undefined;
  for (const reverse of [false, true]) {
    const head = labels[reverse ? n - 1 : 0] as string;
    const candidates: [DivisionLabels, number | undefined][] = [
      ['numbers', /^-?\d+$/.test(head) ? Number(head) : undefined],
      ['upper', head === head.toUpperCase() ? letterOrder(head) : undefined],
      ['lower', head === head.toLowerCase() ? letterOrder(head) : undefined],
    ];
    for (const [style, first] of candidates) {
      if (first === undefined) continue;
      const made = divisionLabels(n, style, first, reverse);
      if (made.every((l, i) => l === labels[i])) return { style, first, reverse };
    }
  }
  return undefined;
}

/**
 * Divisões de um trecho [a, b]: por quantidade (faixas iguais) ou por
 * largura fixa a partir do centro (as das pontas podem ficar menores),
 * como na ISO 5457.
 */
export function divisionStops(a: number, b: number, mode: 'count' | 'width', count: number, width: number): number[] {
  const len = b - a;
  if (len <= 0) return [a, b];
  if (mode === 'count' || width <= 0) {
    const n = Math.max(1, Math.round(count));
    return Array.from({ length: n + 1 }, (_, i) => a + (len * i) / n);
  }
  const c = (a + b) / 2;
  const half = Math.ceil(len / 2 / width - 1e-9);
  const stops = [a, b];
  for (let k = 0; k < half; k++) {
    stops.push(c - k * width, c + k * width);
  }
  return [...new Set(stops.filter((v) => v >= a && v <= b).map((v) => round(v)))].sort((x, y) => x - y);
}

/** Limites do ajuste com o mouse: largura mínima de faixa e o trecho em que as divisões ficam (a folha). */
export interface DivisionLimits {
  gap: number;
  from: number;
  to: number;
}

const clampTo = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));

/**
 * Arrasta a divisão `index` até `at` (6.3): uma interna muda só as faixas
 * vizinhas; uma das pontas (margem externa) redimensiona todas as faixas
 * proporcionalmente, em torno da outra ponta.
 */
export function moveDivision(stops: readonly number[], index: number, at: number, lim: DivisionLimits): number[] {
  const s = [...stops];
  const n = s.length - 1;
  if (n < 1 || index < 0 || index > n) return s;
  if (index > 0 && index < n) {
    s[index] = clampTo(at, (s[index - 1] as number) + lim.gap, (s[index + 1] as number) - lim.gap);
    return s;
  }
  const pivot = (index === 0 ? s[n] : s[0]) as number;
  const span = (s[index] as number) - pivot;
  const next = index === 0 ? clampTo(at, lim.from, pivot - lim.gap * n) : clampTo(at, pivot + lim.gap * n, lim.to);
  const f = (next - pivot) / span;
  return s.map((v) => pivot + (v - pivot) * f);
}

/**
 * Arrasta a faixa `band` inteira por `delta` (6.3): as vizinhas cedem ou
 * ganham o espaço; na primeira e na última, a margem externa acompanha.
 */
export function moveBand(stops: readonly number[], band: number, delta: number, lim: DivisionLimits): number[] {
  const s = [...stops];
  const n = s.length - 1;
  if (band < 0 || band >= n) return s;
  const a = s[band] as number;
  const b = s[band + 1] as number;
  const lo = band > 0 ? (s[band - 1] as number) + lim.gap - a : lim.from - a;
  const hi = band + 1 < n ? (s[band + 2] as number) - lim.gap - b : lim.to - b;
  const d = clampTo(delta, lo, hi);
  s[band] = a + d;
  s[band + 1] = b + d;
  return s;
}

// ── Quadro de desenho (6.2) ──────────────────────────────────────────

export type FrameLineType = 'solid' | 'dash' | 'dot' | 'dashdot';

export interface FrameLine {
  show: boolean;
  /** mm */
  width: number;
  type: FrameLineType;
  /** #AARRGGBB */
  color: string;
}

export interface FrameDivision {
  show: boolean;
  mode: 'count' | 'width';
  count: number;
  /** mm */
  width: number;
  labels: DivisionLabels;
  /** Primeiro rótulo: número, ou ordem da letra (1 = A). */
  first: number;
  /** Numera da direita para a esquerda (colunas) ou de baixo para cima (linhas). */
  reverse: boolean;
}

export type CellAlign = 'left' | 'center' | 'right';
export type CellVAlign = 'top' | 'middle' | 'bottom';

/**
 * Célula do carimbo. O texto tem uma linha por item: texto fixo, um
 * marcador (`%PageNumber`), um atributo da página (`Page.nome`, com os
 * herdados) ou do projeto (`Project.nome`); entre aspas, o texto vale como
 * está mesmo começando com `%` ou `Page.`.
 */
export interface TitleCell {
  row: number;
  col: number;
  rows: number;
  cols: number;
  text: string;
  halign: CellAlign;
  valign: CellVAlign;
  /** Altura da letra, em mm. */
  height: number;
  /** Imagem (logotipo) embutida, como endereço `data:`, ajustada à célula. */
  image?: string;
}

export type FrameCorner = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';

export interface TitleBlock {
  /** Larguras das colunas, em mm. */
  cols: number[];
  /** Alturas das linhas, em mm. */
  rows: number[];
  /** Células com conteúdo ou mescladas; as que faltam são vazias, de 1 × 1. */
  cells: TitleCell[];
  /** Linhas entre as células. */
  grid: boolean;
  corner: FrameCorner;
  /** Afastamento do canto do quadro interno, em mm (para dentro). */
  dx: number;
  dy: number;
}

/** Atributo do quadro (6.2): criado na página ou no nó com o valor padrão quando o quadro é aplicado. */
export interface FrameAttribute {
  name: string;
  /** Nome exibido. */
  label: string;
  value: string;
}

export interface FrameSpec {
  /** Designação do quadro. */
  name: string;
  /** Tamanho preferido da folha, em mm: aplicado às páginas que usam o quadro. */
  width: number;
  height: number;
  outer: FrameLine;
  inner: FrameLine;
  /** Margem externa, da borda do papel até a linha externa, em mm. */
  margins: { left: number; top: number; right: number; bottom: number };
  /** Margem interna, entre a linha externa e a interna, em mm (faixa dos rótulos das divisões). */
  band: number;
  centerMarks: boolean;
  foldMarks: boolean;
  rows: FrameDivision;
  cols: FrameDivision;
  title: TitleBlock;
  attributes: FrameAttribute[];
}

const BLACK = '#FF000000';

/** Quadro novo: A4 retrato, bordas da ISO 5457 (margem de arquivamento à esquerda), divisões e um carimbo simples. */
export function defaultFrameSpec(): FrameSpec {
  return {
    name: 'Quadro',
    width: 210,
    height: 297,
    outer: { show: true, width: 0.7, type: 'solid', color: BLACK },
    inner: { show: true, width: 0.35, type: 'solid', color: BLACK },
    margins: { left: 15, top: 5, right: 5, bottom: 5 },
    band: 5,
    centerMarks: true,
    foldMarks: false,
    rows: { show: true, mode: 'count', count: 6, width: 50, labels: 'upper', first: 1, reverse: false },
    cols: { show: true, mode: 'count', count: 4, width: 50, labels: 'numbers', first: 1, reverse: false },
    title: {
      cols: [25, 60, 25, 30],
      rows: [6, 6, 6],
      grid: true,
      corner: 'bottom-right',
      dx: 0,
      dy: 0,
      cells: [
        cell(0, 0, '"Título"'),
        { ...cell(0, 1, 'Page.Title'), cols: 3 },
        cell(1, 0, '"Desenhado por"'),
        cell(1, 1, 'Page.DrawnBy'),
        cell(1, 2, '"Data"'),
        cell(1, 3, '%PageFileDate'),
        cell(2, 0, '"Projeto"'),
        cell(2, 1, '%ProjectDescription'),
        cell(2, 2, '"Página"'),
        cell(2, 3, '%PageNumber'),
      ],
    },
    attributes: [
      { name: 'Title', label: 'Título', value: '' },
      { name: 'DrawnBy', label: 'Desenhado por', value: '' },
    ],
  };
}

function cell(row: number, col: number, text: string): TitleCell {
  return { row, col, rows: 1, cols: 1, text, halign: 'left', valign: 'middle', height: 2.5 };
}

/** Quadro do grupo `drawing-frame` (6.2). */
export interface DrawingFrame {
  /** Usa o quadro de cima (pasta ou projeto). */
  inherit: boolean;
  /** Arquivo de onde o quadro veio (Recarregar). */
  file?: string;
  spec?: FrameSpec;
  /** Objetos de uma página usada como quadro, como no arquivo. */
  objects?: XmlElement;
  /** Símbolos embutidos dessa página. */
  symbols?: XmlElement;
}

const num = (e: XmlElement, name: string, fallback: number) => parseNumber(attr(e, name)) ?? fallback;
const bool = (e: XmlElement, name: string, fallback: boolean) => parseBool(attr(e, name)) ?? fallback;
const pick = <T extends string>(v: string | undefined, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback);

const LINE_TYPES = ['solid', 'dash', 'dot', 'dashdot'] as const;
const LABELS = ['numbers', 'upper', 'lower'] as const;
const CORNERS = ['bottom-right', 'bottom-left', 'top-right', 'top-left'] as const;

function readLine(e: XmlElement | undefined, d: FrameLine): FrameLine {
  if (!e) return d;
  return { show: bool(e, 'show', d.show), width: num(e, 'width', d.width), type: pick(attr(e, 'type'), LINE_TYPES, d.type), color: attr(e, 'color') ?? d.color };
}

function readDivision(e: XmlElement | undefined, d: FrameDivision): FrameDivision {
  if (!e) return d;
  return {
    show: bool(e, 'show', d.show),
    mode: attr(e, 'mode') === 'width' ? 'width' : 'count',
    count: Math.max(1, Math.round(num(e, 'count', d.count))),
    width: num(e, 'width', d.width),
    labels: pick(attr(e, 'labels'), LABELS, d.labels),
    first: Math.round(num(e, 'first', d.first)),
    reverse: bool(e, 'reverse', d.reverse),
  };
}

const sizes = (s: string | undefined) => readStops(s).filter((v) => v > 0);

/** Lê `<frame-spec>`; o que falta fica no padrão. */
export function readFrameSpec(e: XmlElement): FrameSpec {
  const d = defaultFrameSpec();
  const border = (which: string) => elements(e, 'border').find((b) => attr(b, 'which') === which);
  const division = (axis: string) => elements(e, 'division').find((b) => attr(b, 'axis') === axis);
  const m = firstElement(e, 'margins');
  const marks = firstElement(e, 'marks');
  const t = firstElement(e, 'title-block');
  return {
    name: attr(e, 'name') ?? d.name,
    width: num(e, 'width', d.width),
    height: num(e, 'height', d.height),
    outer: readLine(border('outer'), d.outer),
    inner: readLine(border('inner'), d.inner),
    margins: m ? { left: num(m, 'left', d.margins.left), top: num(m, 'top', d.margins.top), right: num(m, 'right', d.margins.right), bottom: num(m, 'bottom', d.margins.bottom) } : d.margins,
    band: m ? num(m, 'band', d.band) : d.band,
    centerMarks: marks ? bool(marks, 'center', d.centerMarks) : d.centerMarks,
    foldMarks: marks ? bool(marks, 'fold', d.foldMarks) : d.foldMarks,
    rows: readDivision(division('rows'), d.rows),
    cols: readDivision(division('cols'), d.cols),
    title: t
      ? {
          cols: sizes(attr(t, 'cols')),
          rows: sizes(attr(t, 'rows')),
          grid: bool(t, 'grid', true),
          corner: pick(attr(t, 'corner'), CORNERS, 'bottom-right'),
          dx: num(t, 'dx', 0),
          dy: num(t, 'dy', 0),
          cells: elements(t, 'cell').map((c) => {
            const image = attr(c, 'image');
            return {
              row: Math.max(0, Math.round(num(c, 'row', 0))),
              col: Math.max(0, Math.round(num(c, 'col', 0))),
              rows: Math.max(1, Math.round(num(c, 'rows', 1))),
              cols: Math.max(1, Math.round(num(c, 'cols', 1))),
              text: textOf(c),
              halign: pick(attr(c, 'halign'), ['left', 'center', 'right'] as const, 'left'),
              valign: pick(attr(c, 'valign'), ['top', 'middle', 'bottom'] as const, 'middle'),
              height: num(c, 'height', 2.5),
              ...(image ? { image } : {}),
            };
          }),
        }
      : { ...d.title, cols: [], rows: [], cells: [] },
    attributes: elements(e, 'attribute').map((a) => ({ name: attr(a, 'name') ?? '', label: attr(a, 'label') ?? '', value: attr(a, 'value') ?? '' })).filter((a) => a.name),
  };
}

const f = (v: number) => formatNumber(round(v));

function writeLine(which: string, l: FrameLine): XmlElement {
  return el('border', [
    ['which', which],
    ['show', String(l.show)],
    ['width', f(l.width)],
    ['type', l.type],
    ['color', l.color],
  ]);
}

function writeDivision(axis: string, d: FrameDivision): XmlElement {
  return el('division', [
    ['axis', axis],
    ['show', String(d.show)],
    ['mode', d.mode],
    ['count', String(d.count)],
    ['width', f(d.width)],
    ['labels', d.labels],
    ['first', String(d.first)],
    ['reverse', String(d.reverse)],
  ]);
}

export function writeFrameSpec(s: FrameSpec): XmlElement {
  const t = s.title;
  return el(
    'frame-spec',
    [
      ['name', s.name],
      ['width', f(s.width)],
      ['height', f(s.height)],
    ],
    [
      writeLine('outer', s.outer),
      writeLine('inner', s.inner),
      el('margins', [
        ['left', f(s.margins.left)],
        ['top', f(s.margins.top)],
        ['right', f(s.margins.right)],
        ['bottom', f(s.margins.bottom)],
        ['band', f(s.band)],
      ]),
      el('marks', [
        ['center', String(s.centerMarks)],
        ['fold', String(s.foldMarks)],
      ]),
      writeDivision('rows', s.rows),
      writeDivision('cols', s.cols),
      el(
        'title-block',
        [
          ['cols', t.cols.map(f).join(' ')],
          ['rows', t.rows.map(f).join(' ')],
          ['grid', String(t.grid)],
          ['corner', t.corner],
          ['dx', f(t.dx)],
          ['dy', f(t.dy)],
        ],
        t.cells.map((c) =>
          el(
            'cell',
            [
              ['row', String(c.row)],
              ['col', String(c.col)],
              ['rows', String(c.rows)],
              ['cols', String(c.cols)],
              ['halign', c.halign],
              ['valign', c.valign],
              ['height', f(c.height)],
              ...(c.image ? ([['image', c.image]] as [string, string][]) : []),
            ],
            c.text ? [{ text: c.text }] : [],
          ),
        ),
      ),
      ...s.attributes.map((a) =>
        el('attribute', [
          ['name', a.name],
          ['label', a.label],
          ['value', a.value],
        ]),
      ),
    ],
  );
}

/** Quadro das propriedades da página ou do nó; sem o grupo, `inherit` (o padrão da página, 19.6). */
export function drawingFrameOf(props: PageProperties): DrawingFrame {
  const g = findGroup(props, 'drawing-frame');
  if (!g) return { inherit: true };
  const spec = firstElement(g, 'frame-spec');
  const objects = firstElement(g, 'circuit-objects');
  const symbols = firstElement(g, 'symbol-graphics');
  const file = attr(g, 'file');
  return {
    inherit: parseBool(attr(g, 'inherit')) ?? false,
    ...(file ? { file } : {}),
    ...(spec ? { spec: readFrameSpec(spec) } : {}),
    ...(objects && objects.children.some(isElement) ? { objects } : {}),
    ...(symbols && symbols.children.some(isElement) ? { symbols } : {}),
  };
}

/** Grava o quadro; os atributos desconhecidos do grupo ficam (19.7). Use dentro de uma edição ou num objeto não congelado. */
export function setDrawingFrame(props: PageProperties, frame: DrawingFrame): void {
  let g = findGroup(props, 'drawing-frame');
  if (!g) {
    g = el('drawing-frame');
    props.groups.push(g);
  }
  setAttr(g, 'inherit', String(frame.inherit));
  setAttr(g, 'file', frame.inherit ? undefined : frame.file);
  const known = new Set(['frame-spec', 'circuit-objects', 'symbol-graphics']);
  g.children = g.children.filter((c) => !isElement(c) || !known.has(c.name));
  if (frame.inherit) return;
  if (frame.spec) g.children.push(writeFrameSpec(frame.spec));
  if (frame.objects) g.children.push(frame.objects);
  if (frame.symbols) g.children.push(frame.symbols);
}

/** Quadro a partir de uma página usada como quadro (6.2): os objetos dela e, se ela tiver, o quadro dela. */
export function frameFromPage(page: CircuitPage, file?: string): DrawingFrame {
  const own = drawingFrameOf(page.properties);
  return {
    inherit: false,
    ...(file ? { file } : {}),
    ...(own.spec ? { spec: own.spec } : {}),
    ...(page.objects.length ? { objects: el('circuit-objects', [], writeObjects(page.objects)) } : {}),
    ...(page.symbols.length ? { symbols: el('symbol-graphics', [], [...page.symbols]) } : {}),
  };
}

const parsedObjects = new WeakMap<XmlElement, CircuitObject[]>();

/** Objetos e símbolos embutidos da página usada como quadro. */
export function frameObjects(frame: DrawingFrame): { objects: CircuitObject[]; symbols: XmlElement[] } {
  if (!frame.objects) return { objects: [], symbols: [] };
  let objects = parsedObjects.get(frame.objects);
  if (!objects) {
    objects = readObjects(frame.objects, { warnings: [] });
    parsedObjects.set(frame.objects, objects);
  }
  return { objects, symbols: frame.symbols ? frame.symbols.children.filter(isElement) : [] };
}

/** O quadro tem algo para desenhar. */
export function hasFrame(frame: DrawingFrame | undefined): boolean {
  return !!frame && !frame.inherit && (!!frame.spec || !!frame.objects);
}

/** Atributos que os textos do quadro mostram e que ainda não estão na lista (6.2): os do carimbo e os `Page.` dos objetos. */
export function frameAttributeNames(frame: DrawingFrame): string[] {
  const names = new Set<string>();
  for (const a of frame.spec?.attributes ?? []) names.add(a.name);
  for (const c of frame.spec?.title.cells ?? []) for (const l of c.text.split('\n')) if (l.trim().startsWith('Page.')) names.add(l.trim().slice(5));
  if (frame.objects) {
    const scan = (e: XmlElement) => {
      for (const c of e.children) {
        if (!isElement(c)) {
          for (const l of c.text.split('\n')) if (l.trim().startsWith('Page.')) names.add(l.trim().slice(5));
        } else scan(c);
      }
    };
    scan(frame.objects);
  }
  return [...names].filter(Boolean);
}

/** Atributos do quadro com o valor padrão (6.2): os declarados no quadro e os que os textos dele mostram. */
export function frameAttributeDefaults(frame: DrawingFrame): NamedValue[] {
  const declared = new Map((frame.spec?.attributes ?? []).map((a) => [a.name, a.value]));
  return frameAttributeNames(frame).map((name) => ({ name, value: declared.get(name) ?? '' }));
}

/** A lista de atributos com os do quadro que faltam (nem na lista nem em `inherited`), no valor padrão. */
export function withFrameAttributes<T extends NamedValue>(list: readonly T[], frame: DrawingFrame, inherited: readonly NamedValue[] = []): (T | NamedValue)[] {
  const have = new Set([...list, ...inherited].map((a) => a.name));
  return [...list, ...frameAttributeDefaults(frame).filter((a) => !have.has(a.name))];
}

/** Quadro de uma pasta ou do projeto: as propriedades do nó são os grupos dele. */
export function folderFrameOf(folder: TreeFolder): DrawingFrame {
  return drawingFrameOf({ attrs: [], groups: folder.properties });
}

export function setFolderFrame(folder: TreeFolder, frame: DrawingFrame): void {
  setDrawingFrame({ attrs: [], groups: folder.properties }, frame);
}

/**
 * Quadro que vale abaixo do caminho `path` (do projeto até a pasta mais
 * próxima): o da pasta mais próxima que não herda. O projeto sem quadro
 * próprio não tem nenhum; uma pasta com o quadro removido também não.
 */
export function inheritedFrame(path: readonly TreeFolder[]): DrawingFrame | undefined {
  for (let i = path.length - 1; i >= 0; i--) {
    const f = folderFrameOf(path[i] as TreeFolder);
    if (!f.inherit) return hasFrame(f) ? f : undefined;
  }
  return undefined;
}

/** Tamanho preferido do quadro, em mm (6.2): o do carimbo paramétrico; a página usada como quadro traz o dela. */
export function frameSize(frame: DrawingFrame): { width: number; height: number } | undefined {
  return frame.spec ? { width: frame.spec.width, height: frame.spec.height } : undefined;
}
