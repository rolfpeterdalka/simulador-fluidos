/**
 * Conexão automática (5.4, Shift+A liga e desliga), ao soltar símbolos:
 *
 * 1. Sobre uma linha: com dois ou mais conectores livres do símbolo
 *    exatamente sobre ela, a linha é cortada e liga ao primeiro e ao último
 *    deles, se as partes novas não atravessam o símbolo.
 * 2. Alinhamento: um conector livre alinhado na horizontal ou na vertical
 *    com um conector livre de outro símbolo (ou uma derivação) ganha uma
 *    linha reta, se ela sai pelo lado certo dos dois e não cruza símbolos.
 *    As direções permitidas vêm das opções, por tipo de conector.
 */
import type { ConnectorType, Direction } from '@sf/symbols';
import type { Point, Rect } from '../geometry.ts';
import { type ComponentItem, components, type EndPoint, JUNCTION_MAX, type LineItem, type PlacedConnector, type Scene } from '../scene.ts';
import { LinePlan, styleOf } from './plan.ts';
import { simplify } from './polyline.ts';

export type AutoDirections = Partial<Record<ConnectorType, { horizontal: boolean; vertical: boolean }>>;

export interface AutoConnectOptions {
  directions: AutoDirections;
  /** Ligar só conectores do mesmo tipo (5.2). */
  sameTypesOnly: boolean;
}

const EPS = 0.01;
/** Folga com que a linha pode tocar a borda de um símbolo sem "atravessá-lo". */
const INSIDE = 0.5;

/** Onde o ponto cai sobre a polilinha: segmento e distância desde o início. */
function along(points: readonly Point[], q: Point): { index: number; s: number } | undefined {
  let s = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i] as Point;
    const b = points[i + 1] as Point;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len > 0) {
      const t = ((q.x - a.x) * (b.x - a.x) + (q.y - a.y) * (b.y - a.y)) / (len * len);
      const px = a.x + t * (b.x - a.x);
      const py = a.y + t * (b.y - a.y);
      if (t >= -EPS / len && t <= 1 + EPS / len && Math.hypot(q.x - px, q.y - py) < EPS) return { index: i, s: s + t * len };
    }
    s += len;
  }
  return undefined;
}

/** O segmento entra no interior do retângulo (recorte de Liang–Barsky). */
export function segmentCrossesRect(a: Point, b: Point, r: Rect): boolean {
  if (r.w <= 0 || r.h <= 0) return false;
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const edges: [number, number][] = [
    [-dx, a.x - r.x],
    [dx, r.x + r.w - a.x],
    [-dy, a.y - r.y],
    [dy, r.y + r.h - a.y],
  ];
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) return false;
    } else {
      const t = q / p;
      if (p < 0) t0 = Math.max(t0, t);
      else t1 = Math.min(t1, t);
      if (t0 > t1) return false;
    }
  }
  return t1 - t0 > 1e-9;
}

const inner = (r: Rect): Rect => ({ x: r.x + INSIDE, y: r.y + INSIDE, w: r.w - 2 * INSIDE, h: r.h - 2 * INSIDE });

const crossesAny = (points: readonly Point[], rects: readonly Rect[]): boolean =>
  points.some((p, i) => i > 0 && rects.some((r) => segmentCrossesRect(points[i - 1] as Point, p, r)));

/** Lado por onde sai uma linha que vai de `a` para `b`, reta na horizontal ou na vertical. */
function heading(a: Point, b: Point): Direction {
  if (Math.abs(b.y - a.y) < EPS) return b.x > a.x ? 'e' : 'w';
  return b.y > a.y ? 's' : 'n';
}

const OPPOSITE: Record<Direction, Direction> = { n: 's', s: 'n', e: 'w', w: 'e' };

export function planAutoConnect(scene: Scene, idents: readonly string[], opts: AutoConnectOptions): LinePlan {
  const plan = new LinePlan();
  const mine = new Set<string>();
  const dropped: ComponentItem[] = [];
  for (const id of idents) {
    const item = scene.byIdent.get(id);
    if (!item || scene.frozen.has(id)) continue;
    for (const c of components([item])) {
      dropped.push(c);
      mine.add(c.ident);
    }
  }
  const used = new Set<string>();
  const keyOf = (c: ComponentItem, k: PlacedConnector) => `${c.ident}.${k.key}`;
  const free = (c: ComponentItem, k: PlacedConnector) => {
    const key = keyOf(c, k);
    return k.wired && !k.termination && !used.has(key) && !scene.coupled.has(key) && !(scene.attached.get(key)?.length ?? 0) && scene.ends.has(key);
  };
  const fits = (a: ConnectorType | undefined, b: ConnectorType | undefined) => !opts.sameTypesOnly || !a || !b || a === b;
  const bodies = [...scene.components.values()].filter((c) => !c.graphic && !scene.hidden.has(c.ident)).map((c) => inner(c.bounds));

  // 1. Símbolo solto sobre uma linha.
  const cut = new Set<string>();
  for (const c of dropped) {
    for (const item of scene.items) {
      if (item.kind !== 'line' || cut.has(item.ident) || scene.frozen.has(item.ident) || item.ends.some((e) => e.startsWith(`${c.ident}.`))) continue;
      const line: LineItem = item;
      const hits = c.connectors
        .filter((k) => free(c, k) && fits(k.type, line.type))
        .map((k) => ({ k, at: along(line.points, k.at) }))
        .filter((h): h is { k: PlacedConnector; at: { index: number; s: number } } => h.at !== undefined)
        .sort((a, b) => a.at.s - b.at.s);
      if (hits.length < 2) continue;
      const first = hits[0] as (typeof hits)[number];
      const last = hits[hits.length - 1] as (typeof hits)[number];
      const before = simplify([...line.points.slice(0, first.at.index + 1), first.k.at]);
      const after = simplify([last.k.at, ...line.points.slice(last.at.index + 1)]);
      if (before.length < 2 || after.length < 2) continue;
      const body = [inner(c.bounds)];
      if (crossesAny(before, body) || crossesAny(after, body)) continue;
      const style = styleOf(line.object);
      plan.remove.add(line.ident);
      plan.add.push({ con1: line.ends[0], con2: keyOf(c, first.k), points: before, keep: { ...style, ...(line.object.lineRef ? { lineRef: line.object.lineRef } : {}) } });
      plan.add.push({ con1: keyOf(c, last.k), con2: line.ends[1], points: after, keep: style });
      cut.add(line.ident);
      used.add(keyOf(c, first.k)).add(keyOf(c, last.k));
    }
  }

  // 2. Conectores alinhados com conectores livres de outros símbolos ou derivações.
  const targets: EndPoint[] = [...scene.ends.values()].filter((e) => {
    if (mine.has(e.object) || scene.frozen.has(e.object) || e.terminated || scene.coupled.has(e.key)) return false;
    const lines = scene.attached.get(e.key)?.length ?? 0;
    return e.junction ? lines < JUNCTION_MAX : lines === 0;
  });
  for (const c of dropped) {
    for (const k of c.connectors) {
      if (!free(c, k)) continue;
      const allowed = opts.directions[k.type];
      if (!allowed) continue;
      let best: { end: EndPoint; d: number } | undefined;
      for (const e of targets) {
        if (used.has(e.key) || !fits(k.type, e.type)) continue;
        const dx = e.at.x - k.at.x;
        const dy = e.at.y - k.at.y;
        const horizontal = Math.abs(dy) < EPS && Math.abs(dx) > EPS;
        const vertical = Math.abs(dx) < EPS && Math.abs(dy) > EPS;
        if (!(horizontal && allowed.horizontal) && !(vertical && allowed.vertical)) continue;
        const out = heading(k.at, e.at);
        if (k.dir !== out || (e.dir && e.dir !== OPPOSITE[out])) continue;
        const d = Math.abs(dx) + Math.abs(dy);
        if (best && best.d <= d) continue;
        if (crossesAny([k.at, e.at], bodies)) continue;
        best = { end: e, d };
      }
      if (!best) continue;
      plan.add.push({ con1: keyOf(c, k), con2: best.end.key, points: [{ ...k.at }, { ...best.end.at }] });
      used.add(keyOf(c, k)).add(best.end.key);
    }
  }
  return plan;
}
