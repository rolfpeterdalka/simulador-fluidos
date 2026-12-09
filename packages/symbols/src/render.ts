/**
 * Desenho de símbolos em Canvas 2D, com as camadas animadas pelas variáveis
 * do modelo (19.4, 8.7). Quem chama posiciona e escala o contexto: aqui as
 * coordenadas são as do símbolo, em unidades.
 */
import { arrowHead, DIM_TEXT, dimensionLayout } from './dimension.ts';
import type { Cap, Condition, Dash, Shape, SymbolConnector, SymbolDef, SymbolLayer, VarLink } from './types.ts';

/** Leitura das variáveis: valor da simulação, ou `undefined` (vale o de repouso). */
export type Values = (name: string) => number | undefined;

export interface RenderOptions {
  /** Cor do traço; padrão preto. */
  color?: string;
  /** Variáveis da simulação; ausente, o símbolo fica em repouso (modo de edição). */
  values?: Values;
  /** Pixels por unidade, para manter os traços com pelo menos 1 pixel. */
  pixelsPerUnit?: number;
  /** Pixels por unidade da página, sem a escala do objeto: hachura alinhada à página (5.11). */
  pagePixels?: number;
  /** Mostrar os mostradores de valor (8.7). */
  displays?: boolean;
  /** Mostrar as designações internas dos conectores (5.6); padrão ligado. */
  designations?: boolean;
  /** Esconde algumas designações internas (número dos contatos desligado, opções, Aparência). */
  hideDesignation?: (text: string) => boolean;
  /** Troca as designações internas na exibição (numeração das portas a partir de 1, Aparência do projeto). */
  relabel?: (text: string) => string;
  font?: string;
  /** Variáveis de exibição, também na edição (por exemplo o texto do GRAFCET, 12.2); valem depois das da simulação. */
  view?: Values;
  /** Cores com nome dos símbolos (as do GRAFCET, 4.8): o nome vale a cor dada aqui ou a padrão (`definePaletteColors`). */
  palette?: Readonly<Record<string, string>>;
}

/** Cores padrão das cores com nome. */
const PALETTE_DEFAULTS = new Map<string, string>();

/** Registra cores com nome usadas pelos símbolos, com a cor padrão de cada uma (por exemplo "grafcet:stepActive"). */
export function definePaletteColors(colors: Readonly<Record<string, string>>): void {
  for (const [k, v] of Object.entries(colors)) PALETTE_DEFAULTS.set(k, v);
}

/** Cor CSS de uma cor do símbolo (com nome ou não). */
export function paletteColor(color: string, palette?: Readonly<Record<string, string>>): string {
  return palette?.[color] ?? PALETTE_DEFAULTS.get(color) ?? color;
}

export function valueOf(sym: SymbolDef, values: Values | undefined, name: string): number {
  return values?.(name) ?? sym.rest[name] ?? 0;
}

export function holds(c: Condition, get: (v: string) => number): boolean {
  if ('and' in c) return c.and.every((x) => holds(x, get));
  if ('or' in c) return c.or.some((x) => holds(x, get));
  const a = get(c.v);
  switch (c.op) {
    case '=':
      return Math.abs(a - c.value) < 1e-9;
    case '!=':
      return Math.abs(a - c.value) >= 1e-9;
    case '<':
      return a < c.value;
    case '<=':
      return a <= c.value;
    case '>':
      return a > c.value;
    case '>=':
      return a >= c.value;
  }
}

const link = (l: VarLink | undefined, get: (v: string) => number): number => (l ? l.k * (get(l.v) - (l.base ?? 0)) : 0);

/** Transformação de uma camada como matriz afim [a, b, c, d, e, f] (a do Canvas). */
export function layerMatrix(layer: SymbolLayer, get: (v: string) => number): [number, number, number, number, number, number] {
  const tx = link(layer.move?.x, get);
  const ty = link(layer.move?.y, get);
  const sx = 1 + link(layer.scale?.x, get);
  const sy = 1 + link(layer.scale?.y, get);
  const deg = link(layer.rotate, get);
  const rx = layer.ref?.x ?? 0;
  const ry = layer.ref?.y ?? 0;
  const r = (deg * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  // p' = T(move) · T(ref) · R · S · T(-ref) · p
  const a = cos * sx;
  const b = sin * sx;
  const c = -sin * sy;
  const d = cos * sy;
  const e = tx + rx - (a * rx + c * ry);
  const f = ty + ry - (b * rx + d * ry);
  return [a, b, c, d, e, f];
}

/** Camada visível no estado dado. */
export function layerVisible(layer: SymbolLayer, get: (v: string) => number): boolean {
  return layer.when ? holds(layer.when, get) : true;
}

/** Posição do conector com o deslocamento da camada a que pertence. */
export function connectorPoint(sym: SymbolDef, c: SymbolConnector, values?: Values): { x: number; y: number } {
  if (!c.layer) return { x: c.x, y: c.y };
  const layer = sym.layers.find((l) => l.id === c.layer);
  if (!layer) return { x: c.x, y: c.y };
  const [a, b, cc, d, e, f] = layerMatrix(layer, (v) => valueOf(sym, values, v));
  return { x: a * c.x + cc * c.y + e, y: b * c.x + d * c.y + f };
}

export function drawSymbol(g: CanvasRenderingContext2D, sym: SymbolDef, opts: RenderOptions = {}): void {
  const color = opts.color ?? '#000000';
  const paint = (c: string) => paletteColor(c, opts.palette);
  const get = (v: string) => opts.values?.(v) ?? opts.view?.(v) ?? sym.rest[v] ?? 0;
  const minWidth = opts.pixelsPerUnit ? 1 / opts.pixelsPerUnit : 0;
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'butt';
  for (const layer of sym.layers) {
    if (!layerVisible(layer, get)) continue;
    g.save();
    g.transform(...layerMatrix(layer, get));
    const glow = layer.glow ? Math.max(0, Math.min(1, get(layer.glow.v))) : 0;
    const font = opts.font ?? 'Arial, sans-serif';
    for (const raw of layer.shapes) {
      const designation = raw.kind === 'text' && raw.role === 'designation';
      if (designation && (opts.designations === false || opts.hideDesignation?.(raw.text))) continue;
      const shape = opts.relabel && designation ? { ...raw, text: opts.relabel(raw.text) } : raw;
      drawShape(g, shape, color, minWidth, font, paint, layer.glow && glow > 0 ? { color: paint(layer.glow.color), alpha: GLOW_ALPHA * glow } : undefined, opts.pagePixels);
    }
    g.restore();
  }
  if (opts.displays) {
    for (const d of sym.displays) {
      if (!opts.values && !d.edit) continue;
      let v = get(d.v) * (d.scale ?? 1) + (d.offset ?? 0);
      if (d.abs) v = Math.abs(v);
      g.fillStyle = color;
      g.font = `${d.size}px ${opts.font ?? 'Arial, sans-serif'}`;
      g.textAlign = d.align ?? 'center';
      g.textBaseline = 'middle';
      if (Number.isNaN(v)) continue;
      const text = !Number.isFinite(v) ? (v > 0 ? '∞' : '−∞') : d.decimals === 'auto' ? String(Number(v.toFixed(3))) : v.toFixed(d.decimals ?? 1);
      g.fillText(`${d.prefix ?? ''}${text}${d.suffix ?? ''}`, d.x, d.y);
    }
  }
  g.restore();
}

/** Padrões de traço, em unidades, para a espessura 1 (crescem com ela). */
const DASHES: Record<Dash, number[]> = { dash: [3, 2], dot: [0.8, 1.6], dashdot: [3, 1.5, 0.8, 1.5] };

/** Padrão de traço do estilo, proporcional à espessura (mínimo 1). */
export const dashPattern = (dash: Dash, width = 1): number[] => DASHES[dash].map((v) => v * Math.max(1, width));

/** Imagens dos elementos gráficos, carregadas uma vez por endereço; `null` não abriu. */
const images = new Map<string, HTMLImageElement | null>();
let imageListener: (() => void) | undefined;

/** Avisa quando uma imagem termina de carregar (ou falha), para redesenhar. */
export function setImageListener(fn: (() => void) | undefined): void {
  imageListener = fn;
}

/** Imagem já carregada do endereço; undefined enquanto carrega (o ouvinte avisa quando terminar). */
export function cachedImage(src: string): HTMLImageElement | undefined {
  return imageFor(src);
}

/**
 * Espera as imagens que ainda carregam (exportar e imprimir precisam delas
 * prontas); responde se havia alguma.
 */
export async function imagesSettled(): Promise<boolean> {
  const waiting = [...images.values()].filter((img): img is HTMLImageElement => !!img && !img.complete);
  await Promise.all(
    waiting.map(
      (img) =>
        new Promise<void>((done) => {
          img.addEventListener('load', () => done(), { once: true });
          img.addEventListener('error', () => done(), { once: true });
        }),
    ),
  );
  return waiting.length > 0;
}

function imageFor(src: string): HTMLImageElement | undefined {
  if (typeof Image === 'undefined' || !src) return undefined;
  const known = images.get(src);
  if (known === undefined) {
    const img = new Image();
    images.set(src, img);
    img.onload = () => imageListener?.();
    img.onerror = () => {
      images.set(src, null);
      imageListener?.();
    };
    img.src = src;
    return undefined;
  }
  return known && known.complete && known.naturalWidth > 0 ? known : undefined;
}

/** Retângulo que envolve a figura, nas coordenadas do símbolo. */
function shapeBox(s: Shape): { x: number; y: number; w: number; h: number } | undefined {
  switch (s.kind) {
    case 'rect':
    case 'image':
      return { x: s.x, y: s.y, w: s.w, h: s.h };
    case 'circle':
      return { x: s.cx - s.r, y: s.cy - s.r, w: 2 * s.r, h: 2 * s.r };
    case 'ellipse':
      return { x: s.cx - s.rx, y: s.cy - s.ry, w: 2 * s.rx, h: 2 * s.ry };
    case 'arc':
      return { x: s.cx - s.r, y: s.cy - (s.ry ?? s.r), w: 2 * s.r, h: 2 * (s.ry ?? s.r) };
    case 'polyline': {
      const xs = s.points.filter((_, i) => i % 2 === 0);
      const ys = s.points.filter((_, i) => i % 2 === 1);
      if (!xs.length) return undefined;
      const x = Math.min(...xs);
      const y = Math.min(...ys);
      return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
    }
    default:
      return undefined;
  }
}

/**
 * Hachura (5.11) recortada pelo caminho atual, que ela consome (o contorno
 * é refeito depois). Sem `hatchFollow`, as linhas
 * ficam alinhadas à página (ângulo, espaçamento e espessura não mudam com
 * a rotação e a escala do objeto).
 */
function drawHatch(g: CanvasRenderingContext2D, s: Shape, stroke: string, minWidth: number, paint: (c: string) => string, pagePixels?: number): void {
  const box = shapeBox(s);
  if (!box) return;
  g.save();
  g.clip();
  let corners = [
    { x: box.x, y: box.y },
    { x: box.x + box.w, y: box.y },
    { x: box.x, y: box.y + box.h },
    { x: box.x + box.w, y: box.y + box.h },
  ];
  let thin = minWidth;
  if (!s.hatchFollow && pagePixels) {
    // Desenha num sistema alinhado à página, com a origem na do objeto.
    const m = g.getTransform();
    const k = pagePixels;
    corners = corners.map((p) => ({ x: (m.a * p.x + m.c * p.y) / k, y: (m.b * p.x + m.d * p.y) / k }));
    g.setTransform(k, 0, 0, k, m.e, m.f);
    thin = 1 / k;
  }
  const xs = corners.map((p) => p.x);
  const ys = corners.map((p) => p.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const reach = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2 + 1;
  for (const h of s.hatch ?? []) {
    if (!(h.spacing > 0)) continue;
    const a = (h.angle * Math.PI) / 180;
    // Ângulo anti-horário com y para cima: no Canvas, y cresce para baixo.
    const dir = { x: Math.cos(a), y: -Math.sin(a) };
    const normal = { x: -dir.y, y: dir.x };
    g.beginPath();
    const n = Math.ceil(reach / h.spacing);
    for (let i = -n; i <= n; i++) {
      const ox = cx + normal.x * i * h.spacing;
      const oy = cy + normal.y * i * h.spacing;
      g.moveTo(ox - dir.x * reach, oy - dir.y * reach);
      g.lineTo(ox + dir.x * reach, oy + dir.y * reach);
    }
    g.strokeStyle = h.color ? paint(h.color) : stroke;
    g.lineWidth = Math.max(h.width ?? 1, thin);
    const k = Math.max(1, h.width ?? 1);
    g.setLineDash((h.dash ? DASHES[h.dash] : []).map((v) => v * k));
    g.stroke();
  }
  g.restore();
}

/** Opacidade máxima do brilho: o desenho sob a cor continua legível. */
const GLOW_ALPHA = 0.55;

function drawShape(g: CanvasRenderingContext2D, s: Shape, color: string, minWidth: number, font: string, paint: (c: string) => string, glow?: { color: string; alpha: number }, pagePixels?: number): void {
  const stroke = s.color ? paint(s.color) : color;
  g.strokeStyle = stroke;
  g.lineWidth = Math.max(s.width ?? 1, minWidth);
  const k = Math.max(1, s.width ?? 1);
  g.setLineDash((s.dash ? DASHES[s.dash] : []).map((v) => v * k));
  const fill = s.fill === 'stroke' ? stroke : s.fill && paint(s.fill);
  // `trace` refaz o caminho da figura: a hachura o consome ao recortar (5.11).
  const finish = (closed: boolean, trace?: () => void) => {
    if (closed && glow) {
      g.save();
      g.globalAlpha = glow.alpha;
      g.fillStyle = glow.color;
      g.fill();
      g.restore();
    } else if (closed && fill) {
      g.fillStyle = fill;
      g.fill();
    }
    if (closed && !glow && trace && s.hatch?.length) {
      drawHatch(g, s, stroke, minWidth, paint, pagePixels);
      g.strokeStyle = stroke;
      g.lineWidth = Math.max(s.width ?? 1, minWidth);
      g.setLineDash((s.dash ? DASHES[s.dash] : []).map((v) => v * k));
      trace();
    }
    g.stroke();
  };
  switch (s.kind) {
    case 'line': {
      const pts = [s.x1, s.y1, s.x2, s.y2];
      polyline(g, pts, false, s.start, s.end, stroke);
      return;
    }
    case 'polyline':
      if (s.closed) {
        const trace = () => {
          g.beginPath();
          g.moveTo(s.points[0], s.points[1]);
          for (let i = 2; i < s.points.length; i += 2) g.lineTo(s.points[i], s.points[i + 1]);
          g.closePath();
        };
        trace();
        finish(true, trace);
      } else polyline(g, s.points, false, s.start, s.end, stroke);
      return;
    case 'rect': {
      const trace = () => {
        g.beginPath();
        g.rect(s.x, s.y, s.w, s.h);
      };
      trace();
      finish(true, trace);
      return;
    }
    case 'circle': {
      const trace = () => {
        g.beginPath();
        g.arc(s.cx, s.cy, s.r, 0, 2 * Math.PI);
      };
      trace();
      finish(true, trace);
      return;
    }
    case 'ellipse': {
      const trace = () => {
        g.beginPath();
        g.ellipse(s.cx, s.cy, s.rx, s.ry, 0, 0, 2 * Math.PI);
      };
      trace();
      finish(true, trace);
      return;
    }
    case 'arc': {
      const trace = () => {
        g.beginPath();
        if (s.closure === 'sector') g.moveTo(s.cx, s.cy);
        // 19.4: graus anti-horários com y para cima; no Canvas o ângulo cresce no sentido horário.
        g.ellipse(s.cx, s.cy, s.r, s.ry ?? s.r, 0, (-s.start * Math.PI) / 180, (-s.end * Math.PI) / 180, true);
        if (s.closure) g.closePath();
      };
      trace();
      if (s.closure) finish(true, trace);
      else g.stroke();
      return;
    }
    case 'image': {
      const img = imageFor(s.src);
      if (img) {
        g.drawImage(img, s.x, s.y, s.w, s.h);
        return;
      }
      // Enquanto carrega, ou se o arquivo não abrir: moldura com um X.
      g.setLineDash([2, 2]);
      g.beginPath();
      g.rect(s.x, s.y, s.w, s.h);
      g.moveTo(s.x, s.y);
      g.lineTo(s.x + s.w, s.y + s.h);
      g.moveTo(s.x + s.w, s.y);
      g.lineTo(s.x, s.y + s.h);
      g.stroke();
      return;
    }
    case 'text':
      g.save();
      g.translate(s.x, s.y);
      if (s.rotation) g.rotate((-s.rotation * Math.PI) / 180);
      g.fillStyle = s.color ? paint(s.color) : color;
      g.font = `${s.bold ? 'bold ' : ''}${s.size}px ${font}`;
      g.textAlign = s.align ?? 'center';
      g.textBaseline = s.valign === 'top' ? 'top' : s.valign === 'bottom' ? 'alphabetic' : 'middle';
      g.fillText(s.text, 0, 0);
      g.restore();
      return;
    case 'dimension': {
      // Escala do objeto (pixels por unidade do símbolo sobre os da página): o valor automático a acompanha.
      const scale = pagePixels && minWidth > 0 ? 1 / minWidth / pagePixels : 1;
      const l = dimensionLayout(s, scale);
      g.beginPath();
      for (const [a, b] of l.segments) {
        g.moveTo(a.x, a.y);
        g.lineTo(b.x, b.y);
      }
      if (l.arc) {
        g.moveTo(l.arc.cx + l.arc.r * Math.cos(l.arc.from), l.arc.cy + l.arc.r * Math.sin(l.arc.from));
        g.arc(l.arc.cx, l.arc.cy, l.arc.r, l.arc.from, l.arc.to, false);
      }
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = stroke;
      for (const a of l.arrows) {
        const [p, q, r] = arrowHead(a);
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(q.x, q.y);
        g.lineTo(r.x, r.y);
        g.closePath();
        g.fill();
      }
      g.save();
      g.translate(l.text.x, l.text.y);
      if (l.text.angle) g.rotate(l.text.angle);
      g.font = `${s.size ?? DIM_TEXT}px ${s.font ?? font}`;
      g.textAlign = l.text.align;
      g.textBaseline = 'middle';
      g.fillText(l.text.value, 0, 0);
      g.restore();
      return;
    }
  }
}

const ARROW = 3.5;

function polyline(g: CanvasRenderingContext2D, pts: number[], closed: boolean, start: Cap | undefined, end: Cap | undefined, color: string): void {
  const p = pts.slice();
  const n = p.length;
  // Encurta o traço sob as pontas de seta cheias.
  if (end === 'arrow' && n >= 4) shorten(p, n - 2, n - 4);
  if (start === 'arrow' && n >= 4) shorten(p, 0, 2);
  g.beginPath();
  g.moveTo(p[0], p[1]);
  for (let i = 2; i < n; i += 2) g.lineTo(p[i], p[i + 1]);
  if (closed) g.closePath();
  g.stroke();
  if (end && n >= 4) cap(g, pts[n - 2], pts[n - 1], pts[n - 4], pts[n - 3], end, color);
  if (start && n >= 4) cap(g, pts[0], pts[1], pts[2], pts[3], start, color);
}

function shorten(p: number[], tip: number, from: number): void {
  const dx = p[tip] - p[from];
  const dy = p[tip + 1] - p[from + 1];
  const len = Math.hypot(dx, dy);
  if (len <= ARROW) return;
  p[tip] -= (dx / len) * (ARROW - 0.5);
  p[tip + 1] -= (dy / len) * (ARROW - 0.5);
}

/** Ponta em (x, y), chegando de (fx, fy). */
function cap(g: CanvasRenderingContext2D, x: number, y: number, fx: number, fy: number, kind: Cap, color: string): void {
  const dx = x - fx;
  const dy = y - fy;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const half = 1.5;
  g.save();
  g.setLineDash([]);
  g.beginPath();
  if (kind === 'ortho') {
    g.moveTo(x - uy * 2.5, y + ux * 2.5);
    g.lineTo(x + uy * 2.5, y - ux * 2.5);
    g.stroke();
  } else {
    g.moveTo(x, y);
    g.lineTo(x - ux * ARROW - uy * half, y - uy * ARROW + ux * half);
    g.lineTo(x - ux * ARROW + uy * half, y - uy * ARROW - ux * half);
    g.closePath();
    if (kind === 'arrow') {
      g.fillStyle = color;
      g.fill();
    }
    g.stroke();
  }
  g.restore();
}
