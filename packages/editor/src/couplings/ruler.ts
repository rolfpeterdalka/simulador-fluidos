/**
 * Régua de distância encaixada no cilindro (10.3): a régua cujo conector M
 * está no mesmo ponto que o M de um cilindro fica presa a ele (a posição do
 * êmbolo chega às marcas pelo M, sem linha) e, perto de um cilindro, encaixa
 * sozinha. Cada marca usada aparece como um traço na posição inicial (e
 * outro na final, com a faixa entre eles) e o nome em cima, pelo curso do
 * cilindro (`xMax`); sem cilindro, pelo curso padrão.
 */
import { getClass } from '@sf/catalog';
import { DISTANCE_RULE, modelValues } from '@sf/circuit';
import type { ComponentObject } from '@sf/document';
import { connectorPoint, M, rulerX, type SymbolDef } from '@sf/symbols';
import { apply, distance, type Point } from '../geometry.ts';
import { type Pose, placedSize, placementMatrix } from '../placement.ts';
import type { ComponentItem } from '../scene.ts';

/** Pontos a menos de meia unidade coincidem. */
const COINCIDE = 0.5;
/** Distância (unidades) em que a régua encaixa sozinha no cilindro. */
export const RULER_SNAP = 2 * M;
/** Marcas de uma régua. */
export const RULER_MARKS = 6;
/** Curso sem cilindro, em mm (o padrão do cilindro configurável). */
const DEFAULT_STROKE = Number(getClass('Pneu.Actuator.CYL_CONF')?.parameters.find((p) => p.ident === 'xMax')?.default ?? 200);

/** Marca gravada na régua: rótulo e faixa em mm a partir da posição recuada (-1 = sem uso). */
export interface RulerMark {
  text: string;
  start: number;
  end: number;
}

/** Marca para desenhar: nome e faixa em unidades da régua. */
export interface RulerPlace {
  text: string;
  x1: number;
  x2: number;
}

export interface RulerItem {
  /** Cilindro em que a régua está encaixada. */
  cylinder?: string;
  marks: RulerPlace[];
}

export const isRuler = (item: ComponentItem): boolean => item.object.objectRef === DISTANCE_RULE;

/** Ponto do conector M mecânico do componente (régua ou cilindro). */
export const mPoint = (item: ComponentItem): Point | undefined => item.connectors.find((c) => c.name === 'M' && c.type === 'mechanical')?.at;

/** Componentes onde a régua encaixa: os de conector M mecânico (cilindros). */
export const holdsRuler = (item: ComponentItem): boolean => !isRuler(item) && !item.graphic && !!item.object.objectRef && !!mPoint(item);

/** Valor em mm de um parâmetro de comprimento (SI no modelo). */
function mm(ident: string, si: Readonly<Record<string, number>>): number | undefined {
  const v = si[ident];
  return v === undefined ? undefined : Math.round(v * 1e6) / 1e3;
}

/** As seis marcas gravadas na régua. */
export function rulerMarks(o: ComponentObject): RulerMark[] {
  const v = modelValues(o.ident, o, true);
  return Array.from({ length: RULER_MARKS }, (_, i) => {
    const k = i + 1;
    return { text: (v.options[`label${k}`] ?? '').trim(), start: mm(`x${k}1`, v.params) ?? -1, end: mm(`x${k}2`, v.params) ?? -1 };
  });
}

/** Curso do cilindro em mm. */
export function cylinderStroke(o: ComponentObject | undefined): number {
  const v = o ? mm('xMax', modelValues(o.ident, o, true).params) : undefined;
  return v && v > 0 ? v : DEFAULT_STROKE;
}

/** As marcas com nome e início, em unidades da régua. */
export function rulerPlaces(marks: readonly RulerMark[], stroke: number): RulerPlace[] {
  const at = (x: number) => rulerX(Math.min(1, Math.max(0, x / stroke)));
  return marks.filter((m) => m.text && m.start >= 0).map((m) => ({ text: m.text, x1: at(m.start), x2: at(m.end >= m.start ? m.end : m.start) }));
}

/** Régua -> cilindro em que está encaixada, com as marcas para desenhar. */
export function rulerItems(components: ReadonlyMap<string, ComponentItem>): Map<string, RulerItem> {
  const holders = [...components.values()].filter(holdsRuler);
  const out = new Map<string, RulerItem>();
  for (const item of components.values()) {
    if (!isRuler(item)) continue;
    const at = mPoint(item);
    const cylinder = at ? holders.find((c) => distance(mPoint(c) as Point, at) <= COINCIDE) : undefined;
    out.set(item.ident, { ...(cylinder ? { cylinder: cylinder.ident } : {}), marks: rulerPlaces(rulerMarks(item.object), cylinderStroke(cylinder?.object)) });
  }
  return out;
}

/** Deslocamento que encaixa a régua no cilindro mais perto (até `RULER_SNAP`), se não estiver encaixada. */
export function rulerSnap(components: ReadonlyMap<string, ComponentItem>, ruler: ComponentItem): Point | undefined {
  const at = mPoint(ruler);
  if (!at) return undefined;
  let best: Point | undefined;
  let bestDistance = RULER_SNAP;
  for (const c of components.values()) {
    if (!holdsRuler(c)) continue;
    const p = mPoint(c) as Point;
    const d = distance(p, at);
    if (d <= COINCIDE) return undefined;
    if (d <= bestDistance) {
      best = { x: p.x - at.x, y: p.y - at.y };
      bestDistance = d;
    }
  }
  return best;
}

/** Posição de uma régua nova sobre o cilindro: a mesma pose, com os conectores M no mesmo ponto. */
export function rulerPlacement(ruler: SymbolDef, cylinder: ComponentItem): Pose & { x1: number; y1: number; width: number; height: number } {
  const o = cylinder.object;
  const pose: Pose = { ...(o.rotation ? { rotation: o.rotation } : {}), ...(o.scaleX !== undefined ? { scaleX: o.scaleX } : {}), ...(o.scaleY !== undefined ? { scaleY: o.scaleY } : {}) };
  const pin = ruler.connectors.find((c) => c.name === 'M');
  const target = mPoint(cylinder);
  const { w, h } = placedSize(ruler, pose);
  const p0 = pin ? apply(placementMatrix(ruler, { ...pose, x1: 0, y1: 0 }), connectorPoint(ruler, pin)) : { x: 0, y: 0 };
  return { ...pose, x1: (target?.x ?? o.x1) - p0.x, y1: (target?.y ?? o.y1) - p0.y, width: w, height: h };
}

/** Ligações das réguas encaixadas, para a tradução (8.2): o M da régua ao M do cilindro. */
export function rulerAttachments(rulers: ReadonlyMap<string, RulerItem>): [string, string][] {
  return [...rulers].flatMap(([ruler, r]): [string, string][] => (r.cylinder ? [[`${ruler}.M`, `${r.cylinder}.M`]] : []));
}
