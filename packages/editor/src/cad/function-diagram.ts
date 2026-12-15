/**
 * Diagrama funcional, trajeto-passo (6.9, D148): grupo com o modelo no
 * atributo reservado `@diagrama-funcional` (JSON) e, como filhos, a grade,
 * os textos das colunas à esquerda, os números dos passos e as curvas,
 * refeitos a cada edição no editor próprio. Cada linha é um componente com
 * `states` estados (2: recuado e avançado, desligado e ligado...); a curva
 * liga os vértices na ordem dos passos (dois no mesmo passo: salto).
 */
import type { CircuitObject } from '@sf/document';
import { createGraphic } from '../graphics/graphic.ts';
import type { TextMeasure } from '../text/markup.ts';
import { createTextBox, DEFAULT_TEXT_STYLE } from '../text/textbox.ts';

export const FUNCTION_DIAGRAM_KEY = '@diagrama-funcional';

export interface FunctionVertex {
  step: number;
  /** Estado, de 0 (embaixo) a `states - 1`. */
  level: number;
}

export interface FunctionRow {
  /** Um texto por coluna de texto (identificação, descrição...). */
  texts: string[];
  states: number;
  /** Nomes dos estados, de baixo para cima (opcional). */
  stateNames?: string[];
  points: FunctionVertex[];
}

export interface FunctionDiagram {
  textCols: number[];
  steps: number;
  stepWidth: number;
  /** Altura de um intervalo de estado, em unidades. */
  rowHeight: number;
  gridColor: string;
  rows: FunctionRow[];
}

export function newFunctionDiagram(): FunctionDiagram {
  return {
    textCols: [60, 120],
    steps: 6,
    stepWidth: 48,
    rowHeight: 24,
    gridColor: '#9a9a9a',
    rows: [
      { texts: ['1A', 'Cilindro'], states: 2, stateNames: ['0', '1'], points: [] },
      { texts: ['2A', 'Cilindro'], states: 2, stateNames: ['0', '1'], points: [] },
    ],
  };
}

export function readFunctionDiagram(o: { userData?: readonly { name: string; value: string }[] }): FunctionDiagram | undefined {
  const v = o.userData?.find((a) => a.name === FUNCTION_DIAGRAM_KEY)?.value;
  if (!v) return undefined;
  try {
    return normalizeFunctionDiagram(JSON.parse(v));
  } catch {
    return undefined;
  }
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const clampInt = (x: unknown, lo: number, hi: number, d: number): number => (typeof x === 'number' && Number.isFinite(x) ? Math.max(lo, Math.min(hi, Math.round(x))) : d);
const strings = (x: unknown): string[] => (Array.isArray(x) ? x.map((t) => (typeof t === 'string' ? t : '')) : []);

/** Modelo lido de um arquivo, com cada campo conferido e nos limites do editor (D169). */
export function normalizeFunctionDiagram(x: unknown): FunctionDiagram | undefined {
  if (!isObj(x)) return undefined;
  const d = newFunctionDiagram();
  const steps = clampInt(x.steps, 1, 60, d.steps);
  return {
    textCols: Array.isArray(x.textCols) ? x.textCols.slice(0, 8).map((w) => clampInt(w, 4, 2000, 60)) : d.textCols,
    steps,
    stepWidth: clampInt(x.stepWidth, 4, 2000, d.stepWidth),
    rowHeight: clampInt(x.rowHeight, 4, 2000, d.rowHeight),
    gridColor: typeof x.gridColor === 'string' ? x.gridColor : d.gridColor,
    rows: (Array.isArray(x.rows) ? x.rows.filter(isObj) : []).slice(0, 200).map((r) => {
      const states = clampInt(r.states, 2, 6, 2);
      return {
        texts: strings(r.texts),
        states,
        ...(Array.isArray(r.stateNames) ? { stateNames: strings(r.stateNames) } : {}),
        points: (Array.isArray(r.points) ? r.points.filter(isObj) : []).map((p) => ({ step: clampInt(p.step, 0, steps, 0), level: clampInt(p.level, 0, states - 1, 0) })),
      };
    }),
  };
}

/** Margem acima e abaixo da faixa de cada linha, em unidades. */
export const ROW_PAD = 8;
/** Altura do cabeçalho com os números dos passos. */
export const HEAD = 16;

/** Geometria: topo de cada linha e altura dela, e x do passo `s` (a partir do fim das colunas de texto). */
export function functionLayout(d: FunctionDiagram): { tops: number[]; heights: number[]; x0: number; stepX: (s: number) => number; levelY: (row: number, level: number) => number; width: number; height: number } {
  const x0 = d.textCols.reduce((a, b) => a + b, 0);
  const heights = d.rows.map((r) => Math.max(1, r.states - 1) * d.rowHeight + 2 * ROW_PAD);
  const tops: number[] = [];
  let y = HEAD;
  for (const h of heights) {
    tops.push(y);
    y += h;
  }
  const stepX = (s: number) => x0 + s * d.stepWidth;
  const levelY = (row: number, level: number) => (tops[row] as number) + (heights[row] as number) - ROW_PAD - level * d.rowHeight;
  return { tops, heights, x0, stepX, levelY, width: stepX(d.steps), height: y };
}

export function functionDiagramObjects(d: FunctionDiagram, ident: () => string, measure?: TextMeasure): CircuitObject[] {
  const L = functionLayout(d);
  const out: CircuitObject[] = [];
  const grid = { color: d.gridColor, width: 0.5 };
  const text = (x: number, y: number, t: string, height = 9, halign: 'left' | 'center' = 'left') => {
    if (!t) return;
    out.push(createTextBox(ident(), x, y, t, { style: { ...DEFAULT_TEXT_STYLE, height, halign }, ...(measure ? { measure } : {}) }));
  };
  out.push(createGraphic(ident(), { kind: 'rect', x: 0, y: 0, w: L.width, h: L.height, width: 0.7 }));
  // Cabeçalho: números dos passos sobre as linhas verticais.
  out.push(createGraphic(ident(), { kind: 'line', x1: 0, y1: HEAD, x2: L.width, y2: HEAD, width: 0.7 }));
  for (let s = 0; s <= d.steps; s++) {
    const x = L.stepX(s);
    out.push(createGraphic(ident(), { kind: 'line', x1: x, y1: s === 0 ? 0 : HEAD, x2: x, y2: L.height, ...grid }));
    text(x + 2, 3, String(s + 1), 9);
  }
  // Colunas de texto.
  let cx = 0;
  for (const w of d.textCols.slice(0, -1)) {
    cx += w;
    out.push(createGraphic(ident(), { kind: 'line', x1: cx, y1: HEAD, x2: cx, y2: L.height, ...grid }));
  }
  d.rows.forEach((r, i) => {
    const top = L.tops[i] as number;
    const h = L.heights[i] as number;
    if (i > 0) out.push(createGraphic(ident(), { kind: 'line', x1: 0, y1: top, x2: L.width, y2: top, width: 0.7 }));
    let x = 0;
    d.textCols.forEach((w, k) => {
      text(x + 2, top + h / 2 - 6, r.texts[k] ?? '', 10);
      x += w;
    });
    for (let lv = 0; lv < r.states; lv++) {
      const y = L.levelY(i, lv);
      out.push(createGraphic(ident(), { kind: 'line', x1: L.x0, y1: y, x2: L.width, y2: y, ...grid, dash: 'dot' }));
      text(L.x0 - 10, y - 5, r.stateNames?.[lv] ?? '', 7);
    }
    const pts = r.points.filter((p) => p.step >= 0 && p.step <= d.steps && p.level >= 0 && p.level < r.states);
    if (pts.length >= 2) out.push(createGraphic(ident(), { kind: 'polyline', points: pts.flatMap((p) => [L.stepX(p.step), L.levelY(i, p.level)]), width: 1.6 }));
  });
  return out;
}

/** Vértices em ordem de passo; a ordem de entrada decide entre dois no mesmo passo. */
export function orderedPoints(points: readonly FunctionVertex[]): FunctionVertex[] {
  return points.map((p, i) => ({ p, i })).sort((a, b) => a.p.step - b.p.step || a.i - b.i).map(({ p }) => p);
}
