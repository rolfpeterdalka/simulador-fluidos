/**
 * Importar DXF (6.11, D149): leitor próprio do formato de texto (pares de
 * código de grupo e valor). Lê camadas (ligada, congelada, cor), blocos e
 * as entidades LINE, LWPOLYLINE, POLYLINE/VERTEX, CIRCLE, ARC, ELLIPSE,
 * SPLINE (pelos pontos), TEXT, MTEXT e INSERT (o bloco expandido com
 * escala, rotação e posição). Espaço do papel: código 67 = 1. Oculto:
 * código 60 = 1 ou camada desligada ou congelada. O y do DXF sobe; o da
 * página desce. Unidades pelo $INSUNITS (sem ele, mm).
 */
import type { CircuitObject } from '@sf/document';
import type { Shape } from '@sf/symbols';
import { createGraphic } from '../graphics/graphic.ts';
import type { TextMeasure } from '../text/markup.ts';
import { createTextBox, DEFAULT_TEXT_STYLE } from '../text/textbox.ts';

type Pt = { x: number; y: number };

export type DxfEntity =
  | { kind: 'line'; a: Pt; b: Pt }
  | { kind: 'poly'; points: Pt[]; closed: boolean }
  | { kind: 'circle'; c: Pt; r: number }
  | { kind: 'arc'; c: Pt; r: number; start: number; end: number }
  | { kind: 'text'; at: Pt; height: number; text: string; rotation: number };

export interface DxfItem {
  entity: DxfEntity;
  layer: string;
  paper: boolean;
  hidden: boolean;
  color?: string;
}

export interface DxfDrawing {
  items: DxfItem[];
  /** mm por unidade do desenho. */
  unit: number;
}

/** Cores do índice ACI mais comuns; 7 (preto ou branco) fica com a cor do desenho. */
const ACI: Record<number, string> = { 1: '#ff0000', 2: '#c8b400', 3: '#00a000', 4: '#00a0a0', 5: '#0000ff', 6: '#c000c0', 8: '#808080', 9: '#c0c0c0' };
const UNITS: Record<number, number> = { 1: 25.4, 2: 304.8, 4: 1, 5: 10, 6: 1000 };

type Pair = [number, string];

function pairs(text: string): Pair[] {
  const lines = text.split(/\r?\n/);
  const out: Pair[] = [];
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const code = Number((lines[i] as string).trim());
    if (!Number.isFinite(code)) {
      i -= 1;
      continue;
    }
    out.push([code, (lines[i + 1] as string).replace(/\s+$/, '')]);
  }
  return out;
}

/** Texto do MTEXT sem os códigos de formatação. */
function plainMtext(t: string): string {
  return t
    .replace(/\\P/g, '\n')
    .replace(/\\[ACcFfHhQqTtWw][^;]*;/g, '')
    .replace(/\\[LlOoKk]/g, '')
    .replace(/\\S([^;^]*)[\^/#]([^;]*);/g, '$1/$2')
    .replace(/[{}]/g, '')
    .replace(/\\\\/g, '\\');
}

interface Raw {
  type: string;
  codes: Pair[];
}

const num = (codes: readonly Pair[], code: number, d = 0) => {
  const v = codes.find(([c]) => c === code)?.[1];
  return v === undefined ? d : Number(v);
};
const str = (codes: readonly Pair[], code: number) => codes.find(([c]) => c === code)?.[1];

/** Entidades cruas de uma lista de pares, juntando VERTEX ao POLYLINE. */
function entities(list: readonly Pair[]): Raw[] {
  const out: Raw[] = [];
  let cur: Raw | undefined;
  for (const [code, value] of list) {
    if (code === 0) {
      if (value === 'VERTEX' && cur?.type === 'POLYLINE') {
        cur.codes.push([-1, 'VERTEX']);
        continue;
      }
      if (value === 'SEQEND' && cur?.type === 'POLYLINE') continue;
      cur = { type: value, codes: [] };
      out.push(cur);
    } else cur?.codes.push([code, value]);
  }
  return out;
}

/** Seções do arquivo: nome → pares. */
function sections(all: readonly Pair[]): Map<string, Pair[]> {
  const out = new Map<string, Pair[]>();
  for (let i = 0; i < all.length; i++) {
    if (all[i]?.[0] === 0 && all[i]?.[1] === 'SECTION' && all[i + 1]?.[0] === 2) {
      const name = all[i + 1]?.[1] as string;
      const body: Pair[] = [];
      i += 2;
      while (i < all.length && !(all[i]?.[0] === 0 && all[i]?.[1] === 'ENDSEC')) body.push(all[i++] as Pair);
      out.set(name, body);
    }
  }
  return out;
}

export function parseDxf(text: string): DxfDrawing {
  const all = pairs(text);
  const secs = sections(all);
  const header = secs.get('HEADER') ?? [];
  const iu = header.findIndex(([c, v]) => c === 9 && v === '$INSUNITS');
  const unit = UNITS[Number(header[iu + 1]?.[1])] ?? 1;
  // Camadas: desligada (cor negativa) ou congelada (bit 1 de 70) contam como ocultas.
  const layers = new Map<string, { hidden: boolean; color?: string }>();
  for (const e of entities(secs.get('TABLES') ?? [])) {
    if (e.type !== 'LAYER') continue;
    const color = num(e.codes, 62, 7);
    const c = ACI[Math.abs(color)];
    layers.set(str(e.codes, 2) ?? '0', { hidden: color < 0 || (num(e.codes, 70) & 1) === 1, ...(c ? { color: c } : {}) });
  }
  // Blocos: nome → entidades.
  const blocks = new Map<string, Raw[]>();
  let block: Raw[] | undefined;
  for (const e of entities(secs.get('BLOCKS') ?? [])) {
    if (e.type === 'BLOCK') blocks.set(str(e.codes, 2) ?? '', (block = []));
    else if (e.type === 'ENDBLK') block = undefined;
    else block?.push(e);
  }
  const items: DxfItem[] = [];
  const emit = (raws: readonly Raw[], tf: (p: Pt) => Pt, scale: number, rot: number, depth: number, inherit?: { paper: boolean; layer: string }) => {
    for (const e of raws) {
      const c = e.codes;
      const layerName = str(c, 8) ?? inherit?.layer ?? '0';
      const layer = layers.get(layerName);
      const own = num(c, 62, 256);
      const color = own > 0 && own < 256 ? ACI[own] : layer?.color;
      const meta = { layer: layerName, paper: inherit?.paper ?? num(c, 67) === 1, hidden: num(c, 60) === 1 || !!layer?.hidden, ...(color ? { color } : {}) };
      const push = (entity: DxfEntity) => items.push({ entity, ...meta });
      const p = (xc: number, yc: number) => tf({ x: num(c, xc), y: num(c, yc) });
      switch (e.type) {
        case 'LINE':
          push({ kind: 'line', a: p(10, 20), b: p(11, 21) });
          break;
        case 'LWPOLYLINE':
        case 'SPLINE': {
          const xs = c.filter(([k]) => k === (e.type === 'SPLINE' && c.some(([q]) => q === 11) ? 11 : 10)).map(([, v]) => Number(v));
          const ys = c.filter(([k]) => k === (e.type === 'SPLINE' && c.some(([q]) => q === 21) ? 21 : 20)).map(([, v]) => Number(v));
          const points = xs.map((x, i) => tf({ x, y: ys[i] ?? 0 }));
          if (points.length >= 2) push({ kind: 'poly', points, closed: (num(c, 70) & 1) === 1 });
          break;
        }
        case 'POLYLINE': {
          const points: Pt[] = [];
          let v: Pt | undefined;
          for (const [k, val] of c) {
            if (k === -1) {
              if (v) points.push(tf(v));
              v = { x: 0, y: 0 };
            } else if (v && k === 10) v.x = Number(val);
            else if (v && k === 20) v.y = Number(val);
          }
          if (v) points.push(tf(v));
          if (points.length >= 2) push({ kind: 'poly', points, closed: (num(c, 70) & 1) === 1 });
          break;
        }
        case 'CIRCLE':
          push({ kind: 'circle', c: p(10, 20), r: num(c, 40) * scale });
          break;
        case 'ARC':
          push({ kind: 'arc', c: p(10, 20), r: num(c, 40) * scale, start: num(c, 50) + rot, end: num(c, 51) + rot });
          break;
        case 'ELLIPSE': {
          const ctr = { x: num(c, 10), y: num(c, 20) };
          const major = { x: num(c, 11), y: num(c, 21) };
          const ratio = num(c, 40, 1);
          const [t0, t1] = [num(c, 41, 0), num(c, 42, Math.PI * 2)];
          const span = t1 > t0 ? t1 - t0 : t1 + Math.PI * 2 - t0;
          const n = Math.max(12, Math.round((span / (Math.PI * 2)) * 48));
          const points: Pt[] = [];
          for (let i = 0; i <= n; i++) {
            const t = t0 + (span * i) / n;
            points.push(tf({ x: ctr.x + major.x * Math.cos(t) - major.y * ratio * Math.sin(t), y: ctr.y + major.y * Math.cos(t) + major.x * ratio * Math.sin(t) }));
          }
          push({ kind: 'poly', points, closed: span >= Math.PI * 2 - 1e-6 });
          break;
        }
        case 'TEXT':
        case 'MTEXT': {
          const raw = e.type === 'MTEXT' ? plainMtext(c.filter(([k]) => k === 3 || k === 1).map(([, v]) => v).join('')) : (str(c, 1) ?? '');
          if (raw.trim()) push({ kind: 'text', at: p(10, 20), height: num(c, 40, 2.5) * scale, text: raw, rotation: num(c, 50) + rot });
          break;
        }
        case 'INSERT': {
          const blk = blocks.get(str(c, 2) ?? '');
          if (!blk || depth > 8) break;
          const sx = num(c, 41, 1);
          const sy = num(c, 42, sx);
          const a = (num(c, 50) * Math.PI) / 180;
          const at = { x: num(c, 10), y: num(c, 20) };
          const inner = (q: Pt) => {
            const x = q.x * sx;
            const y = q.y * sy;
            return tf({ x: at.x + x * Math.cos(a) - y * Math.sin(a), y: at.y + x * Math.sin(a) + y * Math.cos(a) });
          };
          emit(blk, inner, scale * Math.abs(sx), rot + num(c, 50), depth + 1, { paper: meta.paper, layer: layerName });
          break;
        }
      }
    }
  };
  emit(entities(secs.get('ENTITIES') ?? []), (q) => q, 1, 0, 0);
  return { items, unit };
}

export interface DxfOptions {
  model: boolean;
  paper: boolean;
  hidden: boolean;
  /** Fator de escala sobre as unidades do desenho. */
  scale: number;
  /** Ajustar à folha de destino (largura e altura em mm), com margem de 10 mm. */
  fit?: { w: number; h: number };
}

export function dxfSelected(d: DxfDrawing, o: DxfOptions): DxfItem[] {
  return d.items.filter((i) => (i.paper ? o.paper : o.model) && (o.hidden || !i.hidden));
}

function boundsOf(items: readonly DxfItem[]): { x0: number; y0: number; x1: number; y1: number } {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  const add = (p: Pt, r = 0) => {
    x0 = Math.min(x0, p.x - r);
    y0 = Math.min(y0, p.y - r);
    x1 = Math.max(x1, p.x + r);
    y1 = Math.max(y1, p.y + r);
  };
  for (const { entity: e } of items) {
    if (e.kind === 'line') (add(e.a), add(e.b));
    else if (e.kind === 'poly') e.points.forEach((p) => add(p));
    else if (e.kind === 'circle' || e.kind === 'arc') add(e.c, e.r);
    else add(e.at), add({ x: e.at.x, y: e.at.y + e.height });
  }
  return Number.isFinite(x0) ? { x0, y0, x1, y1 } : { x0: 0, y0: 0, x1: 1, y1: 1 };
}

/** Fator mm de página por unidade do desenho, com o ajuste à folha. */
export function dxfFactor(d: DxfDrawing, items: readonly DxfItem[], o: DxfOptions): number {
  if (!o.fit) return d.unit * o.scale;
  const b = boundsOf(items);
  const w = Math.max(1e-9, b.x1 - b.x0);
  const h = Math.max(1e-9, b.y1 - b.y0);
  return Math.min((o.fit.w - 20) / w, (o.fit.h - 20) / h);
}

/** Desenho em unidades da página, com o canto de cima à esquerda em (0, 0). */
export type DxfShape = { shape: Shape } | { text: string; x: number; y: number; height: number; rotation: number; color?: string };

export function dxfShapes(d: DxfDrawing, o: DxfOptions): DxfShape[] {
  const items = dxfSelected(d, o);
  if (!items.length) return [];
  const k = dxfFactor(d, items, o) * 4;
  const b = boundsOf(items);
  const P = (p: Pt) => ({ x: (p.x - b.x0) * k, y: (b.y1 - p.y) * k });
  return items.map((i): DxfShape => {
    const e = i.entity;
    const style = { width: 0.7, ...(i.color ? { color: i.color } : {}) };
    if (e.kind === 'line') {
      const [a, c] = [P(e.a), P(e.b)];
      return { shape: { kind: 'line', x1: a.x, y1: a.y, x2: c.x, y2: c.y, ...style } };
    }
    if (e.kind === 'poly') return { shape: { kind: 'polyline', points: e.points.flatMap((p) => [P(p).x, P(p).y]), ...(e.closed ? { closed: true } : {}), ...style } };
    if (e.kind === 'circle') return { shape: { kind: 'circle', cx: P(e.c).x, cy: P(e.c).y, r: e.r * k, ...style } };
    if (e.kind === 'arc') return { shape: { kind: 'arc', cx: P(e.c).x, cy: P(e.c).y, r: e.r * k, start: e.start, end: e.end, ...style } };
    const at = P(e.at);
    const height = Math.max(2, e.height * k);
    return { text: e.text, x: at.x, y: at.y - height * 1.1, height, rotation: e.rotation, ...(i.color ? { color: i.color } : {}) };
  });
}

/** Objetos da página: elementos gráficos e textos. */
export function dxfObjects(d: DxfDrawing, o: DxfOptions, ident: () => string, measure?: TextMeasure): CircuitObject[] {
  return dxfShapes(d, o).map((s) => {
    if ('shape' in s) return createGraphic(ident(), s.shape);
    const box = createTextBox(ident(), s.x, s.y, s.text, { style: { ...DEFAULT_TEXT_STYLE, height: s.height, ...(s.color ? { color: s.color } : {}) }, ...(measure ? { measure } : {}) });
    if (s.rotation) box.rotation = Math.round(-s.rotation);
    return box;
  });
}
