/**
 * Desenho do diagrama de estados (9.3): moldura, faixas com os nomes à
 * esquerda, valores mínimo e máximo de cada curva, eixo do tempo e as
 * curvas, em degraus as discretas e em linhas as contínuas. Muitas amostras
 * por pixel viram o primeiro, o mínimo, o máximo e o último de cada coluna.
 */
import type { Point } from '../geometry.ts';
import type { Scene } from '../scene.ts';
import { type DiagramData, type DiagramItem, type DiagramSeries, diagramInterval, diagramLayout, niceStep, shown, traceColor, traceInfo } from './diagram.ts';

/** Altura do texto das colunas e da escala, em unidades (a das identificações é 10). */
const TEXT = 9;
const SMALL = 7;
const GRID = '#e4e4e4';
const SEPARATOR = '#c8c8c8';
const HINT = '#8a8a8a';
const DASH: Record<string, number[]> = { solid: [], dash: [4, 2], dot: [1, 1.5] };

export interface DiagramLook {
  /** Pixels do dispositivo por unidade. */
  k: number;
  /** Cor da moldura (realce da seleção). */
  lit?: string;
  /** Deslocamento (arrasto). */
  shift?: Point;
  data?: DiagramData;
}

interface Range {
  n: number;
  min: number;
  max: number;
}

/** Mínimo e máximo por curva, calculados só sobre as amostras novas. */
const ranges = new WeakMap<ArrayBufferLike, Range>();

function rangeOf(s: DiagramSeries): { min: number; max: number } | undefined {
  let r = ranges.get(s.v.buffer);
  if (!r || r.n > s.n) r = { n: 0, min: Number.POSITIVE_INFINITY, max: Number.NEGATIVE_INFINITY };
  for (let i = r.n; i < s.n; i++) {
    const v = s.v[i] as number;
    if (!Number.isFinite(v)) continue;
    if (v < r.min) r.min = v;
    if (v > r.max) r.max = v;
  }
  r.n = s.n;
  ranges.set(s.v.buffer, r);
  let { min, max } = r;
  if (s.tail && Number.isFinite(s.tail.v)) {
    min = Math.min(min, s.tail.v);
    max = Math.max(max, s.tail.v);
  }
  return min <= max ? { min, max } : undefined;
}

/** Faixa vertical da curva: discretas incluem 0 e 1; constantes ganham folga. */
function scaleOf(range: { min: number; max: number } | undefined, discrete: boolean): [number, number] {
  let lo = range?.min ?? 0;
  let hi = range?.max ?? 1;
  if (discrete) {
    lo = Math.min(lo, 0);
    hi = Math.max(hi, 1);
  }
  if (hi - lo <= 1e-12 * Math.max(1, Math.abs(hi))) {
    const pad = Math.abs(hi) > 0 ? Math.abs(hi) * 0.5 : 1;
    lo -= pad;
    hi += pad;
  }
  return [lo, hi];
}

/** Número curto da escala: 3 algarismos; muito pequeno ou grande, em potência de 10. */
function label(v: number): string {
  const plain = String(Number(v.toPrecision(3)));
  return (plain.length > 6 ? v.toExponential(1) : plain).replace('.', ',');
}

function firstAfter(times: Float64Array, n: number, t: number): number {
  let lo = 0;
  let hi = n;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((times[mid] as number) <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Curva no intervalo [t0, t1], com redução por coluna de pixel. */
function curve(g: CanvasRenderingContext2D, s: DiagramSeries, t0: number, t1: number, x: (t: number) => number, y: (v: number) => number, steps: boolean, px: number): void {
  let started = false;
  let have = false;
  let column = 0;
  let cx = 0;
  let first = 0;
  let lo = 0;
  let hi = 0;
  let last = 0;
  let previous = 0;
  const emit = () => {
    if (!have) return;
    if (!started) {
      g.moveTo(cx, first);
      started = true;
    } else {
      if (steps) g.lineTo(cx, previous);
      g.lineTo(cx, first);
    }
    if (lo !== first || hi !== first) {
      g.lineTo(cx, lo);
      g.lineTo(cx, hi);
    }
    g.lineTo(cx, last);
    previous = last;
    have = false;
  };
  const point = (t: number, v: number) => {
    if (!Number.isFinite(v)) return;
    const X = x(t);
    const Y = y(v);
    const c = Math.floor(X / px);
    if (have && c === column) {
      lo = Math.min(lo, Y);
      hi = Math.max(hi, Y);
      last = Y;
      return;
    }
    emit();
    column = c;
    cx = X;
    first = lo = hi = last = Y;
    have = true;
  };
  g.beginPath();
  const n = s.n;
  let i = Math.max(0, firstAfter(s.t, n, t0) - 1);
  let lastT = Number.NEGATIVE_INFINITY;
  for (; i < n; i++) {
    const t = s.t[i] as number;
    point(t, s.v[i] as number);
    lastT = t;
    if (t > t1) break;
  }
  if (s.tail && s.tail.t > lastT && lastT <= t1) point(s.tail.t, s.tail.v);
  emit();
  g.stroke();
}

export function drawDiagram(g: CanvasRenderingContext2D, item: DiagramItem, scene: Scene, look: DiagramLook): void {
  const d = item.object;
  const at = { x: d.x1 + (look.shift?.x ?? 0), y: d.y1 + (look.shift?.y ?? 0) };
  const { k, data } = look;
  const px = 1 / k;
  const ink = d.color ?? '#000000';
  const layout = diagramLayout(d, at);
  const { plot } = layout;
  const [t0, t1] = diagramInterval(d, data?.time);
  const x = (t: number) => plot.x + ((t - t0) / (t1 - t0)) * plot.w;

  g.save();
  g.fillStyle = d.fill ?? '#ffffff';
  g.fillRect(at.x, at.y, d.width, d.height);

  // Grade e eixo do tempo.
  const step = niceStep((t1 - t0) / Math.max(2, Math.floor(plot.w / 60)));
  g.font = `${SMALL}px Arial, sans-serif`;
  g.textBaseline = 'top';
  g.textAlign = 'center';
  g.lineWidth = Math.max(0.3, px);
  for (let t = Math.ceil(t0 / step - 1e-9) * step; t <= t1 + step * 1e-9; t += step) {
    const X = x(t);
    g.strokeStyle = GRID;
    g.beginPath();
    g.moveTo(X, plot.y);
    g.lineTo(X, plot.y + plot.h);
    g.stroke();
    // Os números das pontas ficam dentro da largura do gráfico.
    const text = label(Math.abs(t) < step * 1e-6 ? 0 : t);
    const half = g.measureText(text).width / 2;
    g.fillStyle = ink;
    if (X - half < plot.x) {
      g.textAlign = 'left';
      g.fillText(text, plot.x, plot.y + plot.h + 2);
    } else if (X + half > plot.x + plot.w) {
      g.textAlign = 'right';
      g.fillText(text, plot.x + plot.w, plot.y + plot.h + 2);
    } else {
      g.textAlign = 'center';
      g.fillText(text, X, plot.y + plot.h + 2);
    }
  }
  g.textAlign = 'right';
  g.fillText('t [s]', plot.x - 1.5, plot.y + plot.h + 2);

  // Faixas, nomes e curvas.
  if (!layout.rows.length) {
    g.fillStyle = HINT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `${TEXT}px Arial, sans-serif`;
    g.fillText('Arraste componentes para cá', plot.x + plot.w / 2, plot.y + plot.h / 2, plot.w);
  }
  layout.rows.forEach((row, i) => {
    const { trace, band } = row;
    const info = traceInfo(scene, trace);
    const color = traceColor(d, trace);
    if (i > 0) {
      g.strokeStyle = SEPARATOR;
      g.lineWidth = Math.max(0.3, px);
      g.beginPath();
      g.moveTo(at.x, band.y);
      g.lineTo(at.x + d.width, band.y);
      g.stroke();
    }
    const size = Math.min(TEXT, band.h * 0.8);
    g.font = `${size}px Arial, sans-serif`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    for (const c of layout.columns) {
      const text = c.kind === 'description' ? info.description : c.kind === 'designation' ? info.designation : info.quantity;
      g.fillStyle = c.kind === 'quantity' ? color : ink;
      if (text) g.fillText(text, c.x, band.y + band.h / 2, c.w - 2);
    }
    const s = data?.series(trace.object, trace.output);
    const discrete = info.output?.discrete ?? false;
    const [lo, hi] = scaleOf(s ? rangeOf(s) : undefined, discrete);
    const y = (v: number) => band.y + band.h * 0.85 - ((v - lo) / (hi - lo)) * band.h * 0.7;
    g.font = `${Math.min(SMALL, band.h * 0.35)}px Arial, sans-serif`;
    g.fillStyle = ink;
    g.textAlign = 'right';
    g.fillText(label(shown(hi, info)), plot.x - 1.5, y(hi));
    g.fillText(label(shown(lo, info)), plot.x - 1.5, y(lo));
    if (!s) return;
    g.save();
    g.beginPath();
    g.rect(band.x, band.y, band.w, band.h);
    g.clip();
    g.strokeStyle = color;
    g.lineWidth = Math.max(trace.width ?? 0.8, px);
    g.setLineDash(DASH[trace.style ?? 'solid'] ?? []);
    g.lineJoin = 'round';
    curve(g, s, t0, t1, x, y, discrete, px);
    g.restore();
  });

  g.strokeStyle = SEPARATOR;
  g.lineWidth = Math.max(0.3, px);
  g.strokeRect(plot.x, plot.y, plot.w, plot.h);
  g.strokeStyle = look.lit ?? ink;
  g.lineWidth = Math.max(0.6, px);
  g.strokeRect(at.x, at.y, d.width, d.height);
  g.restore();
}
