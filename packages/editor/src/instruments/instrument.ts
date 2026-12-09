/**
 * Instrumentos virtuais (9.2): mostrador com o valor e duas pontas
 * (vermelha e preta) presas a conectores ou derivações. Não têm modelo
 * físico: leem o quadro da simulação e não alteram o circuito.
 *
 * Sinal: tensão e diferença de pressão são o esforço na ponta vermelha
 * menos o da preta. Corrente e vazão se medem num conector de componente
 * (uma ponta, o fluxo da porta, positivo entrando no componente): com a
 * ponta na vermelha, o fluxo vai da linha (vermelha) para o componente
 * (preta); trocar os cabos inverte. Pressão (uma ponta) é relativa à
 * atmosférica.
 */
import { endpointObject, type InstrumentObject, type InstrumentQuantity } from '@sf/document';
import type { ConnectorType, Direction } from '@sf/symbols';
import type { FluidContext } from '@sf/units';
import { distance, type Point, type Rect } from '../geometry.ts';
import type { EndPoint, LineItem, Scene } from '../scene.ts';
import { type FrameReader, formatQuantity, QUANTITY_DEF, type QuantityKey, type QuantitySettings, unitFor } from '../simulation/quantities.ts';

/** Mostrador, em unidades da página (0,25 mm). */
export const INSTRUMENT_W = 84;
export const INSTRUMENT_H = 24;
/** Faixa da descrição, acima do mostrador. */
export const DESCRIPTION_H = 9;
/** Raio de captura das pontas, em unidades (o mínimo; com pouco zoom vale o do mouse). */
export const TIP_GRAB = 3;

export type TipColor = 'red' | 'black';
export type InstrumentFilter = 'electric' | 'fluid';

export interface InstrumentInfo {
  label: string;
  /** Símbolo da grandeza no mostrador. */
  symbol: string;
  tips: 1 | 2;
  filter: InstrumentFilter;
  /** Grandeza de 8.7 que dá a unidade e as casas decimais. */
  quantity: QuantityKey;
}

export const INSTRUMENT_INFO: Readonly<Record<InstrumentQuantity, InstrumentInfo>> = {
  voltage: { label: 'Tensão', symbol: 'U', tips: 2, filter: 'electric', quantity: 'voltage' },
  current: { label: 'Corrente', symbol: 'I', tips: 1, filter: 'electric', quantity: 'current' },
  pressure: { label: 'Pressão', symbol: 'p', tips: 1, filter: 'fluid', quantity: 'pressure' },
  pressureDifference: { label: 'Diferença de pressão', symbol: 'Δp', tips: 2, filter: 'fluid', quantity: 'pressure' },
  flow: { label: 'Vazão', symbol: 'Q', tips: 1, filter: 'fluid', quantity: 'flow' },
};

export const INSTRUMENT_QUANTITIES = Object.keys(INSTRUMENT_INFO) as InstrumentQuantity[];

/** Ponta colocada, com a posição na página. */
export interface InstrumentTip {
  /** Extremidade, como no objeto ("O5.A", "J3.1"). */
  end: string;
  at: Point;
  /** Lado por onde a linha sai do conector (setas de referência, 8.7). */
  dir?: Direction;
  type?: ConnectorType;
  junction: boolean;
}

export interface InstrumentItem {
  kind: 'instrument';
  ident: string;
  object: InstrumentObject;
  /** Mostrador com a descrição. */
  bounds: Rect;
  /** Só o mostrador. */
  box: Rect;
  /** Pontas colocadas (as de extremidades que sumiram ficam de fora). */
  red?: InstrumentTip;
  black?: InstrumentTip;
}

export function filterOf(type: ConnectorType | undefined): InstrumentFilter | undefined {
  if (type === 'electric') return 'electric';
  return type === 'pneumatic' || type === 'hydraulic' ? 'fluid' : undefined;
}

/** Grandeza do universal pela primeira ponta: tensão na elétrica, pressão na fluídica. */
export function defaultQuantity(type: ConnectorType | undefined): InstrumentQuantity | undefined {
  const f = filterOf(type);
  return f === 'electric' ? 'voltage' : f === 'fluid' ? 'pressure' : undefined;
}

/** A ponta pode ficar nessa extremidade: tipo do filtro; corrente e vazão só em conector de componente. */
export function acceptsTip(q: InstrumentQuantity | undefined, end: Pick<EndPoint, 'type' | 'junction'>): boolean {
  const f = filterOf(end.type);
  if (!f) return false;
  if (!q) return true;
  return INSTRUMENT_INFO[q].filter === f && !(end.junction && (q === 'current' || q === 'flow'));
}

/** Pontas que a grandeza usa. */
export const tipsOf = (q: InstrumentQuantity | undefined): 1 | 2 => (q ? INSTRUMENT_INFO[q].tips : 1);

/** Instrumento completo: com todas as pontas de que a grandeza precisa. */
export function complete(o: InstrumentObject): boolean {
  return tipsOf(o.quantity) === 2 ? !!(o.red && o.black) : !!(o.red ?? o.black);
}

export function instrumentBox(o: Pick<InstrumentObject, 'x1' | 'y1'>): Rect {
  return { x: o.x1, y: o.y1, w: INSTRUMENT_W, h: INSTRUMENT_H };
}

/** Bornes dos cabos, embaixo do mostrador: vermelho à esquerda, preto à direita. */
export function jacks(box: Rect): Record<TipColor, Point> {
  return { red: { x: box.x + box.w * 0.35, y: box.y + box.h }, black: { x: box.x + box.w * 0.65, y: box.y + box.h } };
}

/** Item da cena, com as pontas pelas extremidades da página. */
export function instrumentItem(o: InstrumentObject, ends: ReadonlyMap<string, EndPoint>): InstrumentItem {
  const box = instrumentBox(o);
  const top = o.showDescription && o.description ? DESCRIPTION_H : 0;
  const tip = (end: string | undefined): InstrumentTip | undefined => {
    const e = end === undefined ? undefined : ends.get(end);
    return e && end !== undefined ? { end, at: e.at, ...(e.dir ? { dir: e.dir } : {}), ...(e.type ? { type: e.type } : {}), junction: e.junction } : undefined;
  };
  const red = tip(o.red);
  const black = tip(o.black);
  return { kind: 'instrument', ident: o.ident, object: o, box, bounds: { x: box.x, y: box.y - top, w: box.w, h: box.h + top }, ...(red ? { red } : {}), ...(black ? { black } : {}) };
}

/** Ponta colocada mais perto do ponto, dentro do raio. */
export function tipAt(scene: Scene, p: Point, radius: number, only?: (i: InstrumentItem) => boolean): { item: InstrumentItem; which: TipColor } | undefined {
  let best: { item: InstrumentItem; which: TipColor } | undefined;
  let bestDistance = radius;
  for (let i = scene.items.length - 1; i >= 0; i--) {
    const item = scene.items[i];
    if (item?.kind !== 'instrument' || scene.frozen.has(item.ident) || (only && !only(item))) continue;
    for (const which of ['red', 'black'] as const) {
      const t = item[which];
      if (!t) continue;
      const d = distance(t.at, p);
      if (d < bestDistance) {
        best = { item, which };
        bestDistance = d;
      }
    }
  }
  return best;
}

/** Mostrador sob o ponto (o de cima). */
export function instrumentAt(scene: Scene, p: Point, margin: number): InstrumentItem | undefined {
  for (let i = scene.items.length - 1; i >= 0; i--) {
    const item = scene.items[i];
    if (item?.kind !== 'instrument' || scene.frozen.has(item.ident)) continue;
    const b = item.bounds;
    if (p.x >= b.x - margin && p.x <= b.x + b.w + margin && p.y >= b.y - margin && p.y <= b.y + b.h + margin) return item;
  }
  return undefined;
}

/**
 * Onde uma ponta solta no ponto ficaria: o conector ou a derivação sob ele,
 * ou a extremidade aceita mais perto da linha sob ele (9.2). `ok` falso:
 * há algo sob o ponto, mas não serve para a grandeza.
 */
export function tipTarget(
  scene: Scene,
  p: Point,
  q: InstrumentQuantity | undefined,
  lineAt: (p: Point) => LineItem | undefined,
  endAt: (p: Point) => EndPoint | undefined,
  other?: string,
): { end: EndPoint; ok: boolean } | undefined {
  const fits = (e: EndPoint) => acceptsTip(q, e) && e.key !== other;
  const end = endAt(p);
  if (end) return { end, ok: fits(end) };
  const line = lineAt(p);
  if (!line) return undefined;
  const ends = line.ends.map((k) => scene.ends.get(k)).filter((e): e is EndPoint => e !== undefined);
  const byDistance = (a: EndPoint, b: EndPoint) => distance(a.at, p) - distance(b.at, p);
  const near = ends.filter(fits).sort(byDistance)[0];
  if (near) return { end: near, ok: true };
  const any = ends.sort(byDistance)[0];
  return any ? { end: any, ok: false } : undefined;
}

/** Esforço numa extremidade: pelo conector do componente ou pelo nó (derivações). */
function effortAt(end: string, read: FrameReader): number | undefined {
  const object = endpointObject(end);
  const name = end.slice(object.length + 1).replace(/#\d+$/, '');
  return read.port(object, name)?.effort ?? read.node?.(end);
}

/** Valor medido em SI, pela convenção de sinal de 9.2; undefined sem as pontas ou fora da simulação. */
export function instrumentValue(o: InstrumentObject, read: FrameReader): number | undefined {
  const q = o.quantity;
  if (!q) return undefined;
  if (INSTRUMENT_INFO[q].tips === 2) {
    if (!o.red || !o.black) return undefined;
    const a = effortAt(o.red, read);
    const b = effortAt(o.black, read);
    return a === undefined || b === undefined ? undefined : a - b;
  }
  const tip = o.red ?? o.black;
  if (!tip) return undefined;
  const sign = o.red ? 1 : -1;
  if (q === 'pressure') {
    const e = effortAt(tip, read);
    return e === undefined ? undefined : sign * (e - read.pAtm);
  }
  const object = endpointObject(tip);
  const flow = read.port(object, tip.slice(object.length + 1).replace(/#\d+$/, ''))?.flow;
  return flow === undefined ? undefined : sign * flow;
}

/** Texto do mostrador: símbolo, valor (traços sem leitura) e unidade, pelas opções do instrumento e de 8.7. */
export function instrumentText(item: InstrumentItem, settings: QuantitySettings, read?: FrameReader): string {
  const o = item.object;
  if (!o.quantity) return '—';
  const info = INSTRUMENT_INFO[o.quantity];
  const def = QUANTITY_DEF.get(info.quantity);
  if (!def) return '—';
  const s = { ...settings[info.quantity], showUnit: o.showUnit !== false };
  const type = (item.red ?? item.black)?.type;
  const context: FluidContext = type === 'pneumatic' || type === 'hydraulic' ? type : 'none';
  const si = read ? instrumentValue(o, read) : undefined;
  const unit = unitFor(s, def, context);
  const value = si === undefined ? `– – –${s.showUnit && unit ? ` ${unit}` : ''}` : formatQuantity(si, def, s, context);
  return o.showSymbol === false ? value : `${info.symbol} = ${value}`;
}
