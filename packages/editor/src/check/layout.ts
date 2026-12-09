/**
 * Verificações de geometria (5.14): objetos sobrepostos (nº 4), linhas
 * sobrepostas (nº 5), linhas passando por conectores (nº 6) e objetos fora
 * da área de desenho (nº 11).
 */
import { containsRect, inflate, intersects, type Point, type Rect } from '../geometry.ts';
import type { LineItem, SceneItem } from '../scene.ts';
import { connectorName, itemName, lineName, objectName, shortName } from './names.ts';
import type { Check, CheckMessage } from './types.ts';

const EPS = 1e-6;
/** Parte da área do menor objeto coberta pelo outro para contar como sobreposição. */
export const OVERLAP_SHARE = 0.25;

const area = (r: Rect) => r.w * r.h;

function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

interface Body {
  item: SceneItem & { kind: 'component' };
  /** Grupo de fora: objetos do mesmo grupo foram compostos assim de propósito. */
  group?: string;
}

/** Componentes (também os de dentro de grupos), sem elementos gráficos nem os do plano de fundo. */
function bodies(items: readonly SceneItem[]): Body[] {
  const out: Body[] = [];
  const visit = (item: SceneItem, group?: string) => {
    if (item.kind === 'component') {
      if (!item.graphic && (item.object.zLocation ?? 0) >= 0) out.push(group ? { item, group } : { item });
    } else if (item.kind === 'group') for (const c of item.children) visit(c, group ?? item.ident);
  };
  for (const item of items) visit(item);
  return out;
}

export const overlappingObjects: Check = ({ scene }) => {
  const list = bodies(scene.items).sort((a, b) => a.item.bounds.x - b.item.bounds.x);
  const out: CheckMessage[] = [];
  for (let i = 0; i < list.length; i++) {
    const a = list[i] as Body;
    const ra = a.item.bounds;
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j] as Body;
      const rb = b.item.bounds;
      if (rb.x >= ra.x + ra.w) break;
      if (a.group && a.group === b.group) continue;
      // A régua de distância encaixada fica sobre o cilindro de propósito (10.3).
      if (scene.rulers.get(a.item.ident)?.cylinder === b.item.ident || scene.rulers.get(b.item.ident)?.cylinder === a.item.ident) continue;
      const smaller = Math.min(area(ra), area(rb));
      if (smaller > 0 && overlapArea(ra, rb) >= OVERLAP_SHARE * smaller) {
        out.push({
          code: 'overlapping-objects',
          text: `${objectName(a.item.object, a.item.ident)} e ${objectName(b.item.object, b.item.ident)} estão sobrepostos.`,
          objects: [a.item.ident, b.item.ident],
        });
      }
    }
  }
  return out;
};

/** Trechos colineares de comprimento positivo (vale também para ligações retas inclinadas). */
function collinearOverlap(a: Point, b: Point, p: Point, q: Point): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < EPS) return false;
  const off = (r: Point) => Math.abs((r.x - a.x) * dy - (r.y - a.y) * dx) / len;
  if (off(p) > EPS || off(q) > EPS) return false;
  const t = (r: Point) => ((r.x - a.x) * dx + (r.y - a.y) * dy) / len;
  const lo = Math.max(0, Math.min(t(p), t(q)));
  const hi = Math.min(len, Math.max(t(p), t(q)));
  return hi - lo > EPS;
}

function linesOverlap(p: readonly Point[], q: readonly Point[]): boolean {
  for (let i = 1; i < p.length; i++) {
    for (let j = 1; j < q.length; j++) if (collinearOverlap(p[i - 1] as Point, p[i] as Point, q[j - 1] as Point, q[j] as Point)) return true;
  }
  return false;
}

const linesOf = (items: readonly SceneItem[]) => items.filter((i): i is LineItem => i.kind === 'line');

export const overlappingLines: Check = (ctx) => {
  const lines = linesOf(ctx.scene.items);
  const out: CheckMessage[] = [];
  for (let i = 0; i < lines.length; i++) {
    const a = lines[i] as LineItem;
    const ra = inflate(a.bounds, 1);
    for (let j = i + 1; j < lines.length; j++) {
      const b = lines[j] as LineItem;
      if (intersects(ra, b.bounds) && linesOverlap(a.points, b.points)) {
        out.push({ code: 'overlapping-lines', text: `A ${lineName(ctx, a)} e a ${lineName(ctx, b)} se sobrepõem.`, objects: [a.ident, b.ident] });
      }
    }
  }
  return out;
};

/** Distância do ponto ao segmento [a, b]. */
function segmentDistance(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  const t = l2 < EPS ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

const onLine = (p: Point, points: readonly Point[]) => points.some((b, i) => i > 0 && segmentDistance(p, points[i - 1] as Point, b) < 1e-3);

/** Linha que passa por um conector ou derivação sem estar presa a ele: parece ligada e não está. */
export const linesThroughConnectors: Check = (ctx) => {
  const { scene } = ctx;
  const lines = linesOf(scene.items);
  const out: CheckMessage[] = [];
  for (const e of scene.ends.values()) {
    for (const line of lines) {
      if (line.ends.includes(e.key)) continue;
      const b = line.bounds;
      if (e.at.x < b.x - 1 || e.at.x > b.x + b.w + 1 || e.at.y < b.y - 1 || e.at.y > b.y + b.h + 1 || !onLine(e.at, line.points)) continue;
      const c = scene.components.get(e.object);
      const k = c?.connectors.find((x) => `${c.ident}.${x.key}` === e.key);
      const where = e.junction ? `pela derivação ${e.object} sem estar presa a ela` : `pelo conector ${shortName(c?.object, e.object)}.${k ? connectorName(c?.object, k) : e.key} sem estar presa a ele`;
      out.push({ code: 'line-through-connector', text: `A ${lineName(ctx, line)} passa ${where}.`, objects: [line.ident, e.object] });
    }
  }
  return out;
};

/** Objetos que saem, mesmo em parte, da folha. */
export const outsideSheet: Check = (ctx) => {
  const sheet = inflate(ctx.sheet, 1e-3);
  const out: CheckMessage[] = [];
  for (const item of ctx.scene.items) {
    if (!containsRect(sheet, item.bounds)) out.push({ code: 'outside-sheet', text: `${capital(itemName(ctx, item))} sai da área de desenho.`, objects: [item.ident] });
  }
  return out;
};

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
