/** O que está sob o mouse ou dentro de um retângulo. */
import { apply, contains, containsRect, distance, invert, type Point, type Rect } from './geometry.ts';
import { shapeHit } from './graphics/graphic.ts';
import { type SegmentHit, segmentAt } from './lines/polyline.ts';
import { type ComponentItem, components, type DiagramItem, type EndPoint, type LineItem, type PlacedConnector, type PlacedItem, type Scene, type SceneItem } from './scene.ts';

/**
 * Componente, grupo ou texto de cima sob o ponto (pelo retângulo envolvente,
 * com margem); elementos gráficos pelo traço, ou pela área quando preenchidos (5.11).
 */
export function itemAt(scene: Scene, p: Point, margin = 0): PlacedItem | undefined {
  for (let i = scene.items.length - 1; i >= 0; i--) {
    const item = scene.items[i] as SceneItem;
    if ((item.kind !== 'component' && item.kind !== 'group' && item.kind !== 'text') || scene.frozen.has(item.ident)) continue;
    if (!contains(item.bounds, p, margin + (item.kind === 'component' && item.graphic ? (item.graphic.width ?? 1) : 0))) continue;
    if (item.kind === 'group' && !item.children.some((c) => hits(c, p, margin))) continue;
    if (item.kind === 'component' && item.graphic && !graphicAt(item, p, margin)) continue;
    return item;
  }
  return undefined;
}

/** O item (ou algum de dentro, num grupo) está sob o ponto. */
function hits(item: SceneItem, p: Point, margin: number): boolean {
  if (item.kind === 'group') return item.children.some((c) => hits(c, p, margin));
  if (item.kind === 'component' && item.graphic) return graphicAt(item, p, margin);
  return (item.kind === 'component' || item.kind === 'text') && contains(item.bounds, p, margin);
}

/** O ponto da página acerta o desenho do elemento gráfico. */
export function graphicAt(item: ComponentItem, p: Point, margin: number): boolean {
  if (!item.graphic) return false;
  const m = item.matrix;
  const k = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;
  return shapeHit(item.graphic, apply(invert(m), p), margin / k);
}

/** Diagrama de estados de cima sob o ponto (9.3). */
export function diagramAt(scene: Scene, p: Point, margin = 0): DiagramItem | undefined {
  for (let i = scene.items.length - 1; i >= 0; i--) {
    const item = scene.items[i] as SceneItem;
    if (item.kind === 'diagram' && !scene.frozen.has(item.ident) && contains(item.bounds, p, margin)) return item;
  }
  return undefined;
}

/** Objetos inteiramente dentro do retângulo (seleção por retângulo, 5.1). */
export function itemsInRect(scene: Scene, r: Rect): SceneItem[] {
  return scene.items.filter((i) => !scene.frozen.has(i.ident) && containsRect(r, i.bounds));
}

export interface ConnectorHit {
  item: ComponentItem;
  connector: PlacedConnector;
}

/** Conector com linha mais próximo do ponto, dentro do raio; os com terminação só com `terminated` (5.6). */
export function connectorAt(scene: Scene, p: Point, radius: number, terminated = false): ConnectorHit | undefined {
  let best: ConnectorHit | undefined;
  let bestDistance = radius;
  for (const item of components(scene.items)) {
    if (scene.frozen.has(item.ident)) continue;
    for (const connector of item.connectors) {
      if (!connector.wired || (connector.termination && !terminated)) continue;
      const d = distance(connector.at, p);
      if (d <= bestDistance) {
        best = { item, connector };
        bestDistance = d;
      }
    }
  }
  return best;
}

/** Extremidade (conector com linha ou derivação) mais próxima, dentro do raio. */
export function endAt(scene: Scene, p: Point, radius: number, skip?: (e: EndPoint) => boolean): EndPoint | undefined {
  let best: EndPoint | undefined;
  let bestDistance = radius;
  for (const e of scene.ends.values()) {
    if (e.terminated || scene.frozen.has(e.object) || skip?.(e)) continue;
    const d = distance(e.at, p);
    if (d <= bestDistance || (best && d === bestDistance && e.junction)) {
      best = e;
      bestDistance = d;
    }
  }
  return best;
}

export interface LineHit extends SegmentHit {
  item: LineItem;
}

/** Segmento de linha mais próximo, dentro da tolerância. */
export function lineAt(scene: Scene, p: Point, tolerance: number, skip?: (l: LineItem) => boolean): LineHit | undefined {
  let best: LineHit | undefined;
  for (const item of scene.items) {
    if (item.kind !== 'line' || scene.frozen.has(item.ident) || skip?.(item) || !contains(item.bounds, p, tolerance)) continue;
    const hit = segmentAt(item.points, p, tolerance);
    if (hit && (!best || hit.distance < best.distance)) best = { ...hit, item };
  }
  return best;
}
