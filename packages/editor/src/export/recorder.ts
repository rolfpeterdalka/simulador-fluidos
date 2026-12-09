/**
 * Contexto de gravação (6.10, 6.11): imita a parte do Canvas 2D que o
 * desenho da página usa e guarda o que seria desenhado numa lista de
 * operações vetoriais (caminhos, textos e imagens), da qual saem o SVG e o
 * PDF. Os pontos dos caminhos ficam no espaço do dispositivo (como o Canvas
 * os transforma ao serem acrescentados); cada traço e cada texto guarda a
 * matriz do momento, para a espessura e a fonte saírem certas. Arcos e
 * elipses viram curvas de Bézier cúbicas. Textos saem já alinhados à
 * esquerda e na linha de base alfabética, com a medida do Canvas real
 * quando existe (no navegador).
 */

import { IDENTITY, invert, type Matrix, multiply } from '../geometry.ts';

export { IDENTITY, invert, multiply, type Matrix };

/** Ponto (x, y) pela matriz, como par. */
export function transformXY(m: Matrix, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

export type Segment = { op: 'M'; x: number; y: number } | { op: 'L'; x: number; y: number } | { op: 'C'; x1: number; y1: number; x2: number; y2: number; x: number; y: number } | { op: 'Z' };

/** Cor RGBA, componentes de 0 a 1. */
export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface StrokeInfo {
  color: Rgba;
  width: number;
  dash: number[];
  cap: CanvasLineCap;
  join: CanvasLineJoin;
  miter: number;
}

export interface FontInfo {
  family: string;
  /** Tamanho em unidades do usuário (px do Canvas). */
  size: number;
  bold: boolean;
  italic: boolean;
}

export type DrawOp =
  | { kind: 'path'; segments: Segment[]; m: Matrix; fill?: { color: Rgba; rule: CanvasFillRule }; stroke?: StrokeInfo; clip: number }
  | { kind: 'text'; text: string; m: Matrix; x: number; y: number; font: FontInfo; color: Rgba; hscale: number; clip: number }
  | { kind: 'image'; src: string; natural: { w: number; h: number }; source?: { x: number; y: number; w: number; h: number }; m: Matrix; x: number; y: number; w: number; h: number; alpha: number; clip: number };

/** Recorte: caminho no espaço do dispositivo, dentro do recorte `parent` (-1: nenhum). */
export interface ClipPath {
  segments: Segment[];
  rule: CanvasFillRule;
  parent: number;
}

export interface Drawing {
  /** Tamanho em px do dispositivo. */
  width: number;
  height: number;
  ops: DrawOp[];
  clips: ClipPath[];
}

/** Recortes de fora para dentro até o recorte `index` (vazio sem recorte). */
export function clipChain(clips: readonly ClipPath[], index: number): number[] {
  const chain: number[] = [];
  for (let i = index; i >= 0; i = clips[i]?.parent ?? -1) chain.unshift(i);
  return chain;
}

/** Escala média de uma matriz (raiz do determinante): espessuras e tracejados no espaço do dispositivo. */
export function matrixScale(m: Matrix): number {
  return Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
}

/** Número curto (até milésimos) para SVG e PDF. */
export function num(v: number): string {
  const r = Math.round(v * 1000) / 1000;
  return r === 0 ? '0' : String(r);
}

// ── Cores ───────────────────────────────────────────────────────────

const NAMED: Record<string, string> = {
  black: '#000000',
  white: '#ffffff',
  red: '#ff0000',
  green: '#008000',
  lime: '#00ff00',
  blue: '#0000ff',
  yellow: '#ffff00',
  orange: '#ffa500',
  gray: '#808080',
  grey: '#808080',
  silver: '#c0c0c0',
  lightgray: '#d3d3d3',
  lightgrey: '#d3d3d3',
  darkgray: '#a9a9a9',
  darkgrey: '#a9a9a9',
  lightgreen: '#90ee90',
  darkgreen: '#006400',
  magenta: '#ff00ff',
  fuchsia: '#ff00ff',
  cyan: '#00ffff',
  aqua: '#00ffff',
  purple: '#800080',
  navy: '#000080',
  maroon: '#800000',
  olive: '#808000',
  teal: '#008080',
  brown: '#a52a2a',
  pink: '#ffc0cb',
  gold: '#ffd700',
};

function hsl(h: number, s: number, l: number): [number, number, number] {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}

/** Cor CSS (hexadecimal, rgb, rgba, hsl, hsla, nomes comuns, transparent) em RGBA; ilegível vale preto. */
export function parseColor(input: string): Rgba {
  const s = input.trim().toLowerCase();
  if (s === 'transparent' || s === 'none') return { r: 0, g: 0, b: 0, a: 0 };
  const hex = NAMED[s] ?? s;
  const h = /^#([0-9a-f]{3,8})$/.exec(hex);
  if (h) {
    const v = h[1] as string;
    const at = (i: number, n: number) => parseInt(v.slice(i, i + n), 16) / (n === 1 ? 15 : 255);
    if (v.length === 3 || v.length === 4) return { r: at(0, 1), g: at(1, 1), b: at(2, 1), a: v.length === 4 ? at(3, 1) : 1 };
    if (v.length === 6 || v.length === 8) return { r: at(0, 2), g: at(2, 2), b: at(4, 2), a: v.length === 8 ? at(6, 2) : 1 };
  }
  const f = /^(rgba?|hsla?)\(([^)]*)\)$/.exec(s);
  if (f) {
    const parts = (f[2] as string).split(/[\s,/]+/).filter(Boolean);
    const num = (p: string | undefined, scale: number) => (p === undefined ? undefined : p.endsWith('%') ? (parseFloat(p) / 100) * scale : parseFloat(p));
    const alpha = num(parts[3], 1) ?? 1;
    if ((f[1] as string).startsWith('rgb')) return { r: (num(parts[0], 255) ?? 0) / 255, g: (num(parts[1], 255) ?? 0) / 255, b: (num(parts[2], 255) ?? 0) / 255, a: alpha };
    const [r, g, b] = hsl(parseFloat(parts[0] ?? '0'), (num(parts[1], 1) ?? 0) / (parts[1]?.endsWith('%') ? 1 : 100), (num(parts[2], 1) ?? 0) / (parts[2]?.endsWith('%') ? 1 : 100));
    return { r, g, b, a: alpha };
  }
  return { r: 0, g: 0, b: 0, a: 1 };
}

// ── Fontes e medida de texto ────────────────────────────────────────

/** Fonte do Canvas ("bold 12px Arial, sans-serif"). */
export function parseFont(font: string): FontInfo {
  const m = /^(.*?)([\d.]+)px(?:\s*\/\s*\S+)?\s+(.+)$/.exec(font.trim());
  if (!m) return { family: 'Arial, sans-serif', size: 10, bold: false, italic: false };
  const pre = (m[1] as string).toLowerCase();
  const weight = /\b([1-9]00)\b/.exec(pre);
  return { family: (m[3] as string).trim(), size: parseFloat(m[2] as string), bold: /\bbold(er)?\b/.test(pre) || (weight !== null && Number(weight[1]) >= 600), italic: /\b(italic|oblique)\b/.test(pre) };
}

interface Measure {
  width: number;
  /** Deslocamento da linha de base pedida até a alfabética (somar a y). */
  toAlphabetic: number;
}

let measurer: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null | undefined;

function realContext(): CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null {
  if (measurer !== undefined) return measurer;
  measurer = null;
  try {
    if (typeof OffscreenCanvas !== 'undefined') measurer = new OffscreenCanvas(1, 1).getContext('2d');
    else if (typeof document !== 'undefined') measurer = document.createElement('canvas').getContext('2d');
  } catch {
    measurer = null;
  }
  return measurer;
}

/** Medida aproximada sem Canvas (testes): Arial tem largura média perto de 0,55 em. */
function roughMeasure(text: string, size: number, baseline: CanvasTextBaseline): Measure {
  const shift: Record<CanvasTextBaseline, number> = { alphabetic: 0, top: 0.8, hanging: 0.7, middle: 0.3, ideographic: -0.2, bottom: -0.2 };
  return { width: text.length * size * 0.55, toAlphabetic: shift[baseline] * size };
}

export function measureText(text: string, font: string, baseline: CanvasTextBaseline): Measure {
  const g = realContext();
  if (!g) return roughMeasure(text, parseFont(font).size, baseline);
  g.font = font;
  g.textBaseline = 'alphabetic';
  const alpha = g.measureText(text);
  if (baseline === 'alphabetic') return { width: alpha.width, toAlphabetic: 0 };
  g.textBaseline = baseline;
  const other = g.measureText(text);
  // O topo do texto fica no mesmo lugar: y_alfabético = y_pedido − subida_pedida + subida_alfabética.
  return { width: alpha.width, toAlphabetic: (alpha.fontBoundingBoxAscent ?? alpha.actualBoundingBoxAscent) - (other.fontBoundingBoxAscent ?? other.actualBoundingBoxAscent) };
}

// ── Contexto ────────────────────────────────────────────────────────

interface GraphicState {
  m: Matrix;
  fillStyle: string;
  strokeStyle: string;
  lineWidth: number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  miterLimit: number;
  dash: number[];
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  globalAlpha: number;
  clip: number;
}

const TAU = Math.PI * 2;

/** Imagem de onde dá para tirar um endereço (as do desenho são `HTMLImageElement` ou canvas). */
type ImageLike = { src?: string; naturalWidth?: number; naturalHeight?: number; width?: number; height?: number; toDataURL?: (type?: string) => string };

function imageSource(img: ImageLike): { src: string; w: number; h: number } | undefined {
  const w = img.naturalWidth || img.width || 0;
  const h = img.naturalHeight || img.height || 0;
  if (typeof img.toDataURL === 'function') {
    try {
      return { src: img.toDataURL('image/png'), w, h };
    } catch {
      return undefined;
    }
  }
  return img.src ? { src: img.src, w, h } : undefined;
}

export class RecordingContext {
  readonly ops: DrawOp[] = [];
  readonly clips: ClipPath[] = [];
  readonly canvas: { width: number; height: number };
  #s: GraphicState = { m: IDENTITY, fillStyle: '#000000', strokeStyle: '#000000', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', miterLimit: 10, dash: [], font: '10px sans-serif', textAlign: 'start', textBaseline: 'alphabetic', globalAlpha: 1, clip: -1 };
  readonly #stack: GraphicState[] = [];
  #path: Segment[] = [];
  #cur: [number, number] | undefined;
  #start: [number, number] | undefined;
  imageSmoothingEnabled = true;
  lineDashOffset = 0;

  constructor(width: number, height: number) {
    this.canvas = { width, height };
  }

  /** O que foi gravado. */
  drawing(): Drawing {
    return { width: this.canvas.width, height: this.canvas.height, ops: this.ops, clips: this.clips };
  }

  /** Este contexto no lugar de um Canvas 2D, para as funções de desenho. */
  get context(): CanvasRenderingContext2D {
    return this as unknown as CanvasRenderingContext2D;
  }

  // Estilos
  get fillStyle(): string {
    return this.#s.fillStyle;
  }
  set fillStyle(v: string | CanvasGradient | CanvasPattern) {
    if (typeof v === 'string') this.#s.fillStyle = v;
  }
  get strokeStyle(): string {
    return this.#s.strokeStyle;
  }
  set strokeStyle(v: string | CanvasGradient | CanvasPattern) {
    if (typeof v === 'string') this.#s.strokeStyle = v;
  }
  get lineWidth(): number {
    return this.#s.lineWidth;
  }
  set lineWidth(v: number) {
    if (Number.isFinite(v) && v > 0) this.#s.lineWidth = v;
  }
  get lineCap(): CanvasLineCap {
    return this.#s.lineCap;
  }
  set lineCap(v: CanvasLineCap) {
    this.#s.lineCap = v;
  }
  get lineJoin(): CanvasLineJoin {
    return this.#s.lineJoin;
  }
  set lineJoin(v: CanvasLineJoin) {
    this.#s.lineJoin = v;
  }
  get miterLimit(): number {
    return this.#s.miterLimit;
  }
  set miterLimit(v: number) {
    if (Number.isFinite(v) && v > 0) this.#s.miterLimit = v;
  }
  get font(): string {
    return this.#s.font;
  }
  set font(v: string) {
    this.#s.font = v;
  }
  get textAlign(): CanvasTextAlign {
    return this.#s.textAlign;
  }
  set textAlign(v: CanvasTextAlign) {
    this.#s.textAlign = v;
  }
  get textBaseline(): CanvasTextBaseline {
    return this.#s.textBaseline;
  }
  set textBaseline(v: CanvasTextBaseline) {
    this.#s.textBaseline = v;
  }
  get globalAlpha(): number {
    return this.#s.globalAlpha;
  }
  set globalAlpha(v: number) {
    if (Number.isFinite(v) && v >= 0 && v <= 1) this.#s.globalAlpha = v;
  }

  setLineDash(segments: number[]): void {
    if (segments.every((v) => Number.isFinite(v) && v >= 0)) this.#s.dash = segments.length % 2 ? [...segments, ...segments] : [...segments];
  }

  getLineDash(): number[] {
    return [...this.#s.dash];
  }

  // Estado e transformação
  save(): void {
    this.#stack.push({ ...this.#s, dash: [...this.#s.dash] });
  }

  restore(): void {
    const s = this.#stack.pop();
    if (s) this.#s = s;
  }

  setTransform(a: number | DOMMatrix2DInit = 1, b = 0, c = 0, d = 1, e = 0, f = 0): void {
    if (typeof a === 'object') this.#s.m = [a.a ?? 1, a.b ?? 0, a.c ?? 0, a.d ?? 1, a.e ?? 0, a.f ?? 0];
    else this.#s.m = [a, b, c, d, e, f];
  }

  resetTransform(): void {
    this.#s.m = IDENTITY;
  }

  getTransform(): { a: number; b: number; c: number; d: number; e: number; f: number } {
    const [a, b, c, d, e, f] = this.#s.m;
    return { a, b, c, d, e, f };
  }

  transform(a: number, b: number, c: number, d: number, e: number, f: number): void {
    this.#s.m = multiply(this.#s.m, [a, b, c, d, e, f]);
  }

  translate(x: number, y: number): void {
    this.transform(1, 0, 0, 1, x, y);
  }

  scale(x: number, y: number): void {
    this.transform(x, 0, 0, y, 0, 0);
  }

  rotate(angle: number): void {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    this.transform(c, s, -s, c, 0, 0);
  }

  // Caminho
  beginPath(): void {
    this.#path = [];
    this.#cur = undefined;
    this.#start = undefined;
  }

  #to(x: number, y: number): [number, number] {
    return transformXY(this.#s.m, x, y);
  }

  moveTo(x: number, y: number): void {
    const p = this.#to(x, y);
    this.#path.push({ op: 'M', x: p[0], y: p[1] });
    this.#cur = p;
    this.#start = p;
  }

  lineTo(x: number, y: number): void {
    if (!this.#cur) {
      this.moveTo(x, y);
      return;
    }
    const p = this.#to(x, y);
    this.#path.push({ op: 'L', x: p[0], y: p[1] });
    this.#cur = p;
  }

  bezierCurveTo(x1: number, y1: number, x2: number, y2: number, x: number, y: number): void {
    if (!this.#cur) this.moveTo(x1, y1);
    const a = this.#to(x1, y1);
    const b = this.#to(x2, y2);
    const p = this.#to(x, y);
    this.#path.push({ op: 'C', x1: a[0], y1: a[1], x2: b[0], y2: b[1], x: p[0], y: p[1] });
    this.#cur = p;
  }

  quadraticCurveTo(cx: number, cy: number, x: number, y: number): void {
    if (!this.#cur) this.moveTo(cx, cy);
    const p0 = this.#cur as [number, number];
    const q = this.#to(cx, cy);
    const p = this.#to(x, y);
    this.#path.push({ op: 'C', x1: p0[0] + (2 / 3) * (q[0] - p0[0]), y1: p0[1] + (2 / 3) * (q[1] - p0[1]), x2: p[0] + (2 / 3) * (q[0] - p[0]), y2: p[1] + (2 / 3) * (q[1] - p[1]), x: p[0], y: p[1] });
    this.#cur = p;
  }

  closePath(): void {
    if (!this.#cur) return;
    this.#path.push({ op: 'Z' });
    this.#cur = this.#start;
  }

  rect(x: number, y: number, w: number, h: number): void {
    this.moveTo(x, y);
    this.lineTo(x + w, y);
    this.lineTo(x + w, y + h);
    this.lineTo(x, y + h);
    this.closePath();
    this.moveTo(x, y);
  }

  roundRect(x: number, y: number, w: number, h: number, radii: number | DOMPointInit | (number | DOMPointInit)[] = 0): void {
    const first = Array.isArray(radii) ? radii[0] : radii;
    const r0 = typeof first === 'number' ? first : (first?.x ?? 0);
    const r = Math.max(0, Math.min(r0, Math.abs(w) / 2, Math.abs(h) / 2));
    if (r <= 0) {
      this.rect(x, y, w, h);
      return;
    }
    this.moveTo(x + r, y);
    this.lineTo(x + w - r, y);
    this.arc(x + w - r, y + r, r, -Math.PI / 2, 0);
    this.lineTo(x + w, y + h - r);
    this.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
    this.lineTo(x + r, y + h);
    this.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
    this.lineTo(x, y + r);
    this.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
    this.closePath();
  }

  arc(cx: number, cy: number, r: number, a0: number, a1: number, ccw = false): void {
    this.ellipse(cx, cy, r, r, 0, a0, a1, ccw);
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, rotation: number, a0: number, a1: number, ccw = false): void {
    if (rx < 0 || ry < 0) return;
    let sweep: number;
    if (!ccw) sweep = a1 - a0 >= TAU ? TAU : (((a1 - a0) % TAU) + TAU) % TAU;
    else sweep = a0 - a1 >= TAU ? -TAU : -((((a0 - a1) % TAU) + TAU) % TAU);
    const cr = Math.cos(rotation);
    const sr = Math.sin(rotation);
    const at = (t: number): [number, number] => {
      const x = rx * Math.cos(t);
      const y = ry * Math.sin(t);
      return [cx + x * cr - y * sr, cy + x * sr + y * cr];
    };
    const tangent = (t: number): [number, number] => {
      const x = -rx * Math.sin(t);
      const y = ry * Math.cos(t);
      return [x * cr - y * sr, x * sr + y * cr];
    };
    const p0 = at(a0);
    if (this.#cur) this.lineTo(p0[0], p0[1]);
    else this.moveTo(p0[0], p0[1]);
    if (sweep === 0) return;
    const n = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2) - 1e-9));
    const step = sweep / n;
    const k = (4 / 3) * Math.tan(step / 4);
    for (let i = 0; i < n; i++) {
      const t1 = a0 + i * step;
      const t2 = t1 + step;
      const p1 = at(t1);
      const p2 = at(t2);
      const d1 = tangent(t1);
      const d2 = tangent(t2);
      this.bezierCurveTo(p1[0] + k * d1[0], p1[1] + k * d1[1], p2[0] - k * d2[0], p2[1] - k * d2[1], p2[0], p2[1]);
    }
  }

  arcTo(x1: number, y1: number, x2: number, y2: number, r: number): void {
    // Raro no desenho: aproxima pelo canto reto quando não há raio.
    if (!this.#cur || r <= 0) {
      this.lineTo(x1, y1);
      return;
    }
    const m = this.#s.m;
    const [x0, y0] = Math.abs(m[0] * m[3] - m[1] * m[2]) > 1e-12 ? transformXY(invert(m), this.#cur[0], this.#cur[1]) : [x1, y1];
    const v1 = [x0 - x1, y0 - y1];
    const v2 = [x2 - x1, y2 - y1];
    const l1 = Math.hypot(v1[0] as number, v1[1] as number);
    const l2 = Math.hypot(v2[0] as number, v2[1] as number);
    const angle = Math.acos(Math.max(-1, Math.min(1, ((v1[0] as number) * (v2[0] as number) + (v1[1] as number) * (v2[1] as number)) / (l1 * l2 || 1))));
    if (!l1 || !l2 || angle < 1e-6 || Math.abs(angle - Math.PI) < 1e-6) {
      this.lineTo(x1, y1);
      return;
    }
    const t = r / Math.tan(angle / 2);
    const s = [x1 + ((v1[0] as number) / l1) * t, y1 + ((v1[1] as number) / l1) * t];
    const e = [x1 + ((v2[0] as number) / l2) * t, y1 + ((v2[1] as number) / l2) * t];
    this.lineTo(s[0] as number, s[1] as number);
    // Controles sobre as tangentes, a (4/3)·tan(θ/4)·r do ponto de tangência (θ = π − ângulo do canto).
    const k = (4 / 3) * Math.tan((Math.PI - angle) / 4) * Math.tan(angle / 2);
    const [sx, sy, ex, ey] = [s[0] as number, s[1] as number, e[0] as number, e[1] as number];
    this.bezierCurveTo(sx + (x1 - sx) * k, sy + (y1 - sy) * k, ex + (x1 - ex) * k, ey + (y1 - ey) * k, ex, ey);
  }

  // Pintura
  #alpha(color: string): Rgba {
    const c = parseColor(color);
    return { ...c, a: c.a * this.#s.globalAlpha };
  }

  #stroke(): StrokeInfo {
    return { color: this.#alpha(this.#s.strokeStyle), width: this.#s.lineWidth, dash: [...this.#s.dash], cap: this.#s.lineCap, join: this.#s.lineJoin, miter: this.#s.miterLimit };
  }

  fill(rule: CanvasFillRule | Path2D = 'nonzero', maybe?: CanvasFillRule): void {
    const r = typeof rule === 'string' ? rule : (maybe ?? 'nonzero');
    const color = this.#alpha(this.#s.fillStyle);
    if (!this.#path.length || color.a <= 0) return;
    this.ops.push({ kind: 'path', segments: [...this.#path], m: this.#s.m, fill: { color, rule: r }, clip: this.#s.clip });
  }

  stroke(): void {
    const s = this.#stroke();
    if (!this.#path.length || s.color.a <= 0) return;
    this.ops.push({ kind: 'path', segments: [...this.#path], m: this.#s.m, stroke: s, clip: this.#s.clip });
  }

  clip(rule: CanvasFillRule | Path2D = 'nonzero', maybe?: CanvasFillRule): void {
    const r = typeof rule === 'string' ? rule : (maybe ?? 'nonzero');
    this.clips.push({ segments: [...this.#path], rule: r, parent: this.#s.clip });
    this.#s.clip = this.clips.length - 1;
  }

  #withRect(x: number, y: number, w: number, h: number, paint: () => void): void {
    const saved = { path: this.#path, cur: this.#cur, start: this.#start };
    this.beginPath();
    this.rect(x, y, w, h);
    paint();
    this.#path = saved.path;
    this.#cur = saved.cur;
    this.#start = saved.start;
  }

  fillRect(x: number, y: number, w: number, h: number): void {
    this.#withRect(x, y, w, h, () => this.fill());
  }

  strokeRect(x: number, y: number, w: number, h: number): void {
    this.#withRect(x, y, w, h, () => this.stroke());
  }

  clearRect(): void {
    // A exportação começa de uma folha vazia: limpar não grava nada.
  }

  measureText(text: string): TextMetrics {
    const g = realContext();
    if (g) {
      g.font = this.#s.font;
      g.textAlign = this.#s.textAlign;
      g.textBaseline = this.#s.textBaseline;
      return g.measureText(text);
    }
    const m = measureText(text, this.#s.font, 'alphabetic');
    const size = parseFont(this.#s.font).size;
    return { width: m.width, actualBoundingBoxAscent: size * 0.75, actualBoundingBoxDescent: size * 0.2, actualBoundingBoxLeft: 0, actualBoundingBoxRight: m.width, fontBoundingBoxAscent: size * 0.9, fontBoundingBoxDescent: size * 0.21, alphabeticBaseline: 0, emHeightAscent: size * 0.8, emHeightDescent: size * 0.2, hangingBaseline: size * 0.7, ideographicBaseline: -size * 0.2 } as TextMetrics;
  }

  #text(text: string, x: number, y: number, maxWidth: number | undefined): void {
    if (!text) return;
    const color = this.#alpha(this.#s.fillStyle);
    if (color.a <= 0) return;
    const m = measureText(text, this.#s.font, this.#s.textBaseline);
    const hscale = maxWidth !== undefined && maxWidth > 0 && m.width > maxWidth ? maxWidth / m.width : 1;
    const width = m.width * hscale;
    const align = this.#s.textAlign;
    const dx = align === 'center' ? -width / 2 : align === 'right' || align === 'end' ? -width : 0;
    this.ops.push({ kind: 'text', text, m: this.#s.m, x: x + dx, y: y + m.toAlphabetic, font: parseFont(this.#s.font), color, hscale, clip: this.#s.clip });
  }

  fillText(text: string, x: number, y: number, maxWidth?: number): void {
    this.#text(text, x, y, maxWidth);
  }

  strokeText(text: string, x: number, y: number, maxWidth?: number): void {
    const fill = this.#s.fillStyle;
    this.#s.fillStyle = this.#s.strokeStyle;
    this.#text(text, x, y, maxWidth);
    this.#s.fillStyle = fill;
  }

  drawImage(image: CanvasImageSource, ...args: number[]): void {
    const info = imageSource(image as unknown as ImageLike);
    if (!info || !info.w || !info.h) return;
    let source: { x: number; y: number; w: number; h: number } | undefined;
    let [x, y, w, h] = [0, 0, info.w, info.h];
    if (args.length === 2) [x, y] = args as [number, number];
    else if (args.length === 4) [x, y, w, h] = args as [number, number, number, number];
    else if (args.length === 8) {
      source = { x: args[0] as number, y: args[1] as number, w: args[2] as number, h: args[3] as number };
      [x, y, w, h] = args.slice(4) as [number, number, number, number];
    } else return;
    this.ops.push({ kind: 'image', src: info.src, natural: { w: info.w, h: info.h }, ...(source ? { source } : {}), m: this.#s.m, x, y, w, h, alpha: this.#s.globalAlpha, clip: this.#s.clip });
  }

  isPointInPath(): boolean {
    return false;
  }

  isPointInStroke(): boolean {
    return false;
  }
}
