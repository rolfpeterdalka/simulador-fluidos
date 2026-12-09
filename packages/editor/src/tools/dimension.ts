/**
 * Cotas (5.13): horizontal, vertical e alinhada com dois pontos e um clique
 * para o texto; angular com o centro, dois pontos e o clique do texto;
 * bandeira com dois pontos da linha inclinada e o clique do texto. Os
 * pontos encaixam como no desenho (5.10); a prévia segue o mouse. A cota
 * nova vai para a camada padrão das cotas (opções, Cotas).
 */
import { DIM_TEXT, type DimensionMode, type DimensionShape, dimensionText, type Shape } from '@sf/symbols';
import type { Point } from '../geometry.ts';
import { withStroke } from '../graphics/graphic.ts';
import { drawPoint, drawSnap, snapOverlay } from './draw.ts';
import type { PointerInput, Tool, ToolHost } from './tool.ts';

/** Opções das cotas novas (4.8 Cotas). */
export interface DimensionDefaults {
  /** O valor acompanha o comprimento; desligado, a cota nasce com o valor medido fixo. */
  auto: boolean;
  lengthUnit: string;
  angleUnit: string;
  showUnit: boolean;
  decimals: number;
  factor: number;
  /** Camada das cotas novas; vazia: a camada ativa. */
  layer: string;
}

export const DEFAULT_DIMENSIONS: DimensionDefaults = { auto: true, lengthUnit: 'mm', angleUnit: '°', showUnit: false, decimals: 1, factor: 1, layer: '' };

/** Pontos que a cota pede. */
export const dimensionClicks = (mode: DimensionMode): number => (mode === 'angle' ? 4 : 3);

/** Cota com os pontos dados (os que faltam repetem o último) e as opções. */
export function dimensionShape(mode: DimensionMode, points: readonly Point[], d: DimensionDefaults): DimensionShape {
  const need = dimensionClicks(mode);
  const pts = Array.from({ length: need }, (_, i) => points[Math.min(i, points.length - 1)] ?? { x: 0, y: 0 });
  const shape: DimensionShape = {
    kind: 'dimension',
    mode,
    points: pts.flatMap((p) => [p.x, p.y]),
    ...(mode === 'flag' ? { text: 'Texto' } : {}),
    ...(mode !== 'flag' ? { unit: mode === 'angle' ? d.angleUnit : d.lengthUnit } : {}),
    ...(d.showUnit && mode !== 'flag' ? { showUnit: true } : {}),
    ...(d.decimals !== 1 ? { decimals: d.decimals } : {}),
    ...(d.factor !== 1 ? { factor: d.factor } : {}),
  };
  if (!d.auto && mode !== 'flag') {
    // Valor fixo: o medido agora, sem a unidade (ela vai à parte).
    shape.text = dimensionText({ ...shape, showUnit: false });
  }
  return shape;
}

export class DimensionTool implements Tool {
  readonly #host: ToolHost;
  readonly #mode: DimensionMode;
  readonly #sticky: boolean;
  #points: Point[] = [];
  #last?: PointerInput;

  constructor(host: ToolHost, mode: DimensionMode, sticky = false) {
    this.#host = host;
    this.#mode = mode;
    this.#sticky = sticky;
    host.setCursor('crosshair');
  }

  down(e: PointerInput): void {
    if (e.button !== 0) return;
    this.#last = e;
    const p = drawPoint(this.#host, e);
    const prev = this.#points.at(-1);
    if (prev && prev.x === p.x && prev.y === p.y) return;
    this.#points.push(p);
    if (this.#points.length < dimensionClicks(this.#mode)) {
      this.#preview(p);
      return;
    }
    const shape = this.#shape(this.#points);
    this.#points = [];
    this.#host.setOverlay({});
    this.#host.addDimension(shape);
    if (!this.#sticky) this.#leave();
  }

  move(e: PointerInput): void {
    this.#last = e;
    this.#preview(drawPoint(this.#host, e));
  }

  up(): void {}

  cancel(): boolean {
    if (this.#points.length) {
      this.#points = [];
      this.#host.setOverlay({});
      return true;
    }
    this.#leave();
    return true;
  }

  #shape(points: readonly Point[]): Shape {
    const f = this.#host.textFonts.dimension;
    const d = dimensionShape(this.#mode, points, this.#host.dimensionDefaults);
    return withStroke({ ...d, ...(f.height !== DIM_TEXT ? { size: f.height } : {}), ...(f.font ? { font: f.font } : {}) }, this.#host.strokeStyle);
  }

  #preview(p: Point): void {
    const e = this.#last;
    const marks = e ? snapOverlay(this.#host, e, drawSnap(this.#host, e)) : { target: { at: p, ok: true } };
    // Com um ponto só, a prévia é a reta até o mouse; com dois, já a cota.
    const pts = [...this.#points, p];
    const shape: Shape | undefined =
      pts.length < 2 ? undefined : pts.length === 2 && this.#mode !== 'flag' ? withStroke({ kind: 'line', x1: (pts[0] as Point).x, y1: (pts[0] as Point).y, x2: p.x, y2: p.y, dash: 'dash' }, {}) : this.#shape(pts);
    this.#host.setOverlay({ ...marks, ...(shape ? { shape } : {}) });
  }

  #leave(): void {
    const h = this.#host;
    h.setOverlay({});
    h.setCursor('default');
    h.done();
  }
}
