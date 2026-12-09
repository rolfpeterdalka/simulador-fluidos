/**
 * Mudanças de linhas e derivações calculadas sobre a cena e aplicadas ao
 * documento numa única edição desfazível. As polilinhas do plano são
 * absolutas e começam na extremidade con1; o documento guarda os pontos
 * relativos a ela (19.3).
 */
import { type CircuitObject, type CircuitPage, commands, type ConnectKeep, type ConnectObject, connectIdent, endpointObject, findObject } from '@sf/document';
import type { Draft } from 'immer';
import type { Point } from '../geometry.ts';
import { type EndPoint, endpointName, junctionEnd, type LineItem, type Scene, withDescendants } from '../scene.ts';
import { type Axis, axisOf, followEnd, followStart, relative, same, shift, shiftVertices, simplify } from './polyline.ts';

/** Linha nova; as pontas podem vir como chaves da cena ("O5.A#2"), o arquivo recebe o nome. */
export interface NewLine {
  con1: string;
  con2: string;
  points: Point[];
  /** Modelo, aparência e camada herdados da ligação cortada ou unida. */
  keep?: ConnectKeep;
}

/** Aparência e camada de uma ligação, que passam aos pedaços (5.5). */
export function styleOf(c: ConnectObject): ConnectKeep {
  return { ...(c.look ? { look: c.look } : {}), ...(c.layerRef ? { layerRef: c.layerRef } : {}), ...(c.bridge ? { bridge: c.bridge } : {}) };
}

export interface NewJunction {
  ident: string;
  at: Point;
  domain?: string;
}

export class LinePlan {
  /** Novo traçado de ligações existentes. */
  readonly reshape = new Map<string, Point[]>();
  /** Ligações e derivações a excluir. */
  readonly remove = new Set<string>();
  readonly add: NewLine[] = [];
  readonly junctions: NewJunction[] = [];
  /** Deslocamento de derivações existentes. */
  readonly moveJunctions = new Map<string, Point>();
  /** Camada das ligações novas (as que não herdam de outra), quando não é a padrão (5.10). */
  layer?: string;

  get empty(): boolean {
    return !this.reshape.size && !this.remove.size && !this.add.length && !this.junctions.length && !this.moveJunctions.size;
  }

  apply(page: Draft<CircuitPage>): void {
    const refs: string[] = [];
    for (const id of this.remove) {
      const o = findObject(page.objects as CircuitObject[], id);
      if (o?.kind === 'connect' && o.lineRef) refs.push(o.lineRef);
    }
    if (this.remove.size) commands.removeObjects(page, [...this.remove]);
    for (const [ident, d] of this.moveJunctions) commands.moveObjects(page, [ident], d.x, d.y);
    for (const [ident, points] of this.reshape) {
      if (findObject(page.objects as CircuitObject[], ident)?.kind === 'connect') commands.setConnectPoints(page, ident, relative(points));
    }
    for (const j of this.junctions) commands.addJunction(page, j.ident, j.at.x, j.at.y, j.domain);
    for (const l of this.add) commands.addConnect(page, endpointName(l.con1), endpointName(l.con2), relative(l.points), l.keep ?? (this.layer ? { layerRef: this.layer } : {}));
    // Modelos de linhas excluídas e não herdados por outra (5.5).
    if (refs.length) commands.pruneLineObjects(page, refs);
  }
}

/** Objeto da extremidade ("O5.A#2" -> "O5", "J3.1" -> "J3"). */
export const objectOf = endpointObject;

/** As linhas presas a objetos que se movem acompanham (5.1): inteiras se as duas pontas se movem, senão pela ponta. */
export function planMove(scene: Scene, idents: Iterable<string>, dx: number, dy: number, grid: number): LinePlan {
  const plan = new LinePlan();
  const moved = new Set<string>();
  for (const id of idents) {
    const item = scene.byIdent.get(id);
    if (item) for (const x of withDescendants(item)) moved.add(x);
  }
  for (const item of scene.items) {
    if (item.kind !== 'line') continue;
    const m1 = moved.has(objectOf(item.ends[0]));
    const m2 = moved.has(objectOf(item.ends[1]));
    const pts = item.points;
    if (item.object.look?.straight && (m1 || m2)) {
      // Ligação reta (5.5): continua um segmento só, de ponta a ponta.
      const a = pts[0] as Point;
      const b = pts[pts.length - 1] as Point;
      plan.reshape.set(item.ident, [m1 ? { x: a.x + dx, y: a.y + dy } : a, m2 ? { x: b.x + dx, y: b.y + dy } : b]);
    } else if (m1 && m2) plan.reshape.set(item.ident, pts.map((p) => ({ x: p.x + dx, y: p.y + dy })));
    else if (m1) plan.reshape.set(item.ident, followStart(pts, { x: (pts[0] as Point).x + dx, y: (pts[0] as Point).y + dy }, grid));
    else if (m2) {
      const last = pts[pts.length - 1] as Point;
      plan.reshape.set(item.ident, followEnd(pts, { x: last.x + dx, y: last.y + dy }, grid));
    }
  }
  return plan;
}

/** Ponta de uma linha nova: extremidade existente, ponto de uma linha (derivação nova) ou ponto livre (derivação com uma linha). */
export type WireEnd = { kind: 'end'; end: EndPoint } | { kind: 'line'; line: LineItem; index: number; at: Point } | { kind: 'free'; at: Point };

/** Corta a linha no ponto com uma derivação nova (5.3). */
export function splitLine(plan: LinePlan, line: LineItem, index: number, at: Point, junction: string): void {
  const end = junctionEnd(junction);
  plan.remove.add(line.ident);
  const first = simplify([...line.points.slice(0, index + 1), at]);
  const second = simplify([at, ...line.points.slice(index + 1)]);
  const style = styleOf(line.object);
  plan.add.push({ con1: line.ends[0], con2: end, points: first, keep: { ...style, ...(line.object.lineRef ? { lineRef: line.object.lineRef } : {}) } });
  plan.add.push({ con1: end, con2: line.ends[1], points: second, keep: style });
}

/** Linha nova entre duas pontas (5.2, 5.3); `path` vai de `from` a `to`. */
export function planWire(from: WireEnd, to: WireEnd, path: readonly Point[], domain: string | undefined, nextJunction: () => string): LinePlan {
  const plan = new LinePlan();
  const endKey = (w: WireEnd): string => {
    if (w.kind === 'end') return w.end.key;
    const j = nextJunction();
    plan.junctions.push({ ident: j, at: w.at, ...(domain ? { domain } : {}) });
    if (w.kind === 'line') splitLine(plan, w.line, w.index, w.at, j);
    return junctionEnd(j);
  };
  const con1 = endKey(from);
  const con2 = endKey(to);
  plan.add.push({ con1, con2, points: simplify(path) });
  return plan;
}

interface Wire {
  ends: [string, string];
  points: Point[];
  keep: ConnectKeep;
  original: boolean;
}

/** Linhas da página numa forma que se pode cortar e unir antes de virar plano. */
class Wires {
  readonly lines = new Map<string, Wire>();
  readonly removed = new Set<string>();

  constructor(scene: Scene) {
    for (const item of scene.items) {
      if (item.kind === 'line') {
        const keep = { ...styleOf(item.object), ...(item.object.lineRef ? { lineRef: item.object.lineRef } : {}) };
        this.lines.set(item.ident, { ends: [item.ends[0], item.ends[1]], points: [...item.points], keep, original: true });
      }
    }
  }

  at(end: string): string[] {
    return [...this.lines].filter(([, w]) => w.ends.includes(end)).map(([id]) => id);
  }

  delete(ident: string): void {
    const w = this.lines.get(ident);
    if (!w) return;
    this.lines.delete(ident);
    if (w.original) this.removed.add(ident);
  }

  /** Une as duas linhas da derivação numa só (5.3); recusa laços e linhas repetidas. */
  merge(junction: string): boolean {
    const end = junctionEnd(junction);
    const ids = this.at(end);
    if (ids.length !== 2) return false;
    const [a, b] = ids.map((id) => this.lines.get(id) as Wire) as [Wire, Wire];
    const pa = a.ends[1] === end ? a.points : [...a.points].reverse();
    const pb = b.ends[0] === end ? b.points : [...b.points].reverse();
    const x = a.ends[1] === end ? a.ends[0] : a.ends[1];
    const y = b.ends[0] === end ? b.ends[1] : b.ends[0];
    const ident = connectIdent(endpointName(x), endpointName(y));
    if (x === y || this.lines.has(ident) || this.lines.has(connectIdent(endpointName(y), endpointName(x)))) return false;
    for (const id of ids) this.delete(id);
    // A linha unida fica com o modelo e a aparência da primeira que os tiver.
    const keep: ConnectKeep = { ...b.keep, ...a.keep };
    this.lines.set(ident, { ends: [x, y], points: simplify([...pa, ...pb.slice(1)]), keep, original: false });
    return true;
  }

  toPlan(plan: LinePlan): void {
    for (const id of this.removed) plan.remove.add(id);
    for (const w of this.lines.values()) {
      if (!w.original) plan.add.push({ con1: w.ends[0], con2: w.ends[1], points: w.points, keep: w.keep });
    }
  }
}

/**
 * Excluir (5.3, 5.5): linhas selecionadas; derivações com 3 ou 4 linhas
 * levam as linhas, com 2 viram uma linha só, com 1 levam a linha. Uma
 * derivação que perde linhas fica arrumada: sem linhas some, com 2 une.
 */
export function planDelete(scene: Scene, selection: Iterable<string>): LinePlan {
  const plan = new LinePlan();
  const wires = new Wires(scene);
  const junctions = new Map<string, number>();
  for (const item of scene.items) if (item.kind === 'junction') junctions.set(item.ident, item.lines.length);
  const chosen = new Set<string>();
  for (const id of selection) {
    const item = scene.byIdent.get(id);
    if (!item) continue;
    if (item.kind === 'line') wires.delete(id);
    else if (item.kind === 'junction') chosen.add(id);
    else {
      plan.remove.add(id);
      const gone = new Set(withDescendants(item));
      for (const [lid, w] of [...wires.lines]) if (w.ends.some((e) => gone.has(objectOf(e)))) wires.delete(lid);
    }
  }
  for (const j of chosen) {
    if (wires.at(junctionEnd(j)).length >= 3) for (const id of wires.at(junctionEnd(j))) wires.delete(id);
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (const [j, before] of junctions) {
      if (plan.remove.has(j)) continue;
      const left = wires.at(junctionEnd(j));
      const isChosen = chosen.has(j);
      if (!isChosen && left.length === before) continue;
      if (left.length === 2 && wires.merge(j)) {
        plan.remove.add(j);
        changed = true;
      } else if (left.length === 0 || (isChosen && left.length <= 2)) {
        for (const id of left) wires.delete(id);
        plan.remove.add(j);
        changed = true;
      }
    }
    for (const [j] of junctions) if (!plan.remove.has(j)) junctions.set(j, wires.at(junctionEnd(j)).length);
  }
  wires.toPlan(plan);
  return plan;
}

/** O segmento da linha que toca a extremidade. */
function segmentAtEnd(line: LineItem, end: string): number {
  return line.ends[0] === end ? 0 : line.points.length - 2;
}

const coordinate = (p: Point, axis: Axis) => (axis === 'h' ? p.y : p.x);

/**
 * Arrastar um segmento na perpendicular (5.5). Com `chain`, os segmentos
 * alinhados com ele através de derivações vão junto, com as derivações; as
 * outras linhas dessas derivações acompanham pela ponta.
 */
export function planSegmentMove(scene: Scene, line: LineItem, index: number, d: number, chain: boolean): LinePlan {
  const plan = new LinePlan();
  const a = line.points[index] as Point;
  const axis = axisOf(a, line.points[index + 1] as Point);
  // A ligação reta não tem segmentos para arrastar (5.5).
  if (!axis || d === 0 || line.object.look?.straight) return plan;
  const c = coordinate(a, axis);
  const marked = new Map<string, Set<number>>([[line.ident, new Set([index, index + 1])]]);
  const movedEnds = new Set<string>();
  const queue: [LineItem, number][] = [[line, index]];
  while (chain && queue.length) {
    const [l, i] = queue.shift() as [LineItem, number];
    const touching = [i === 0 ? l.ends[0] : undefined, i + 2 === l.points.length ? l.ends[1] : undefined];
    for (const end of touching) {
      if (!end || movedEnds.has(end) || !scene.ends.get(end)?.junction) continue;
      movedEnds.add(end);
      for (const id of scene.attached.get(end) ?? []) {
        const other = scene.byIdent.get(id);
        if (other?.kind !== 'line' || marked.has(id)) continue;
        const k = segmentAtEnd(other, end);
        const p = other.points[k] as Point;
        const q = other.points[k + 1] as Point;
        if (axisOf(p, q) === axis && Math.abs(coordinate(p, axis) - c) < 1e-6) {
          marked.set(id, new Set([k, k + 1]));
          queue.push([other, k]);
        }
      }
    }
  }
  const affected = new Set(marked.keys());
  for (const end of movedEnds) for (const id of scene.attached.get(end) ?? []) affected.add(id);
  for (const id of affected) {
    const l = scene.byIdent.get(id) as LineItem;
    const marks = new Set(marked.get(id) ?? []);
    const start = movedEnds.has(l.ends[0]);
    const end = movedEnds.has(l.ends[1]);
    if (start) marks.add(0);
    if (end) marks.add(l.points.length - 1);
    plan.reshape.set(id, shiftVertices(l.points, marks, axis, d, { start, end }));
  }
  for (const end of movedEnds) {
    const at = (scene.ends.get(end) as EndPoint).at;
    const to = shift(at, axis, d);
    plan.moveJunctions.set(objectOf(end), { x: to.x - at.x, y: to.y - at.y });
  }
  return plan;
}

/** Polilinhas e derivações como ficam depois do plano, para a prévia. */
export function previewOf(scene: Scene, plan: LinePlan): { lines: Map<string, Point[]>; junctions: Map<string, Point> } {
  const lines = new Map(plan.reshape);
  for (const id of plan.remove) if (scene.byIdent.get(id)?.kind === 'line') lines.set(id, []);
  plan.add.forEach((l, i) => lines.set(`+${i}`, l.points));
  const junctions = new Map<string, Point>();
  for (const [j, dlt] of plan.moveJunctions) {
    const at = scene.ends.get(junctionEnd(j))?.at;
    if (at) junctions.set(j, { x: at.x + dlt.x, y: at.y + dlt.y });
  }
  for (const j of plan.junctions) junctions.set(j.ident, j.at);
  return { lines, junctions };
}

export { same };
