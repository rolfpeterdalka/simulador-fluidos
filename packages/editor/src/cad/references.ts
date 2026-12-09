/**
 * Referências cruzadas e interrupções do projeto (6.4, D143): quem aponta
 * para quem e o texto da posição do alvo ("/3.4" no formato das opções).
 *
 * - Interrupção ou potencial: o par é a outra interrupção de mesmo tipo e
 *   identificação (em qualquer página).
 * - Referência cruzada em par: a outra de mesmo rótulo.
 * - Referência unidirecional: o objeto alvo ("fileId:ident").
 *
 * A posição é a da coluna e da linha das divisões da página (6.3) em que o
 * centro do objeto cai.
 */
import { INTERRUPTION } from '@sf/catalog';
import { type CircuitObject, type CircuitPage, divisionLabels, type DivisionAxis, identOf, type PageDivisions, pageDescription, pageDivisions, pageNumber, walkObjects } from '@sf/document';
import type { Point } from '../geometry.ts';
import type { Scene } from '../scene.ts';

export type RefValueKey = 'pageNumber' | 'page' | 'column' | 'row' | 'targetConnector' | 'targetObject' | 'designation';
export type RefValues = Partial<Record<RefValueKey, string>>;

/** Página do projeto, com o identificador estável dela. */
export interface RefSource {
  fileId: string;
  page: CircuitPage;
  /** Divisões em vigor (as do quadro, quando ele as mostra); sem elas, as gravadas na página. */
  divisions?: PageDivisions;
  /** Cena da página aberta: geometria das linhas (cabos, 6.6). */
  scene?: Scene;
}

export interface RefEntry {
  /** Índice da página em `sources`. */
  page: number;
  ident: string;
  kind: 'interruption' | 'crossref';
  /** Identificação da interrupção ou rótulo da referência. */
  label: string;
  /** Tipo da interrupção (pneumatic, electric...); vazio na referência. */
  type: string;
  /** Alvo unidirecional ("fileId:ident"). */
  target?: string;
  at: Point;
}

const centerOf = (o: { x1: number; y1: number; width: number; height: number }): Point => ({ x: o.x1 + o.width / 2, y: o.y1 + o.height / 2 });

const param = (o: CircuitObject, ident: string) => (o.kind === 'component' ? o.parameters.find((p) => p.ident === ident)?.value : undefined);

/** Interrupções e referências cruzadas de todas as páginas. */
export function referenceEntries(sources: readonly RefSource[]): RefEntry[] {
  const out: RefEntry[] = [];
  sources.forEach(({ page }, index) => {
    for (const o of walkObjects(page.objects)) {
      if (o.kind === 'component' && o.objectRef === INTERRUPTION) {
        out.push({ page: index, ident: o.ident, kind: 'interruption', label: o.dki?.designation?.value ?? '', type: param(o, 'kind') ?? 'electric', at: centerOf(o) });
      } else if (o.kind === 'group' && o.crossRef) {
        out.push({ page: index, ident: o.ident, kind: 'crossref', label: o.crossRef.label, type: '', ...(o.crossRef.target ? { target: o.crossRef.target } : {}), at: centerOf(o) });
      }
    }
  });
  return out;
}

/** Faixa de um eixo em que `v` cai, com o rótulo gravado ou o padrão (números nas colunas, letras nas linhas). */
function band(axis: DivisionAxis, v: number, style: 'numbers' | 'upper'): string {
  const n = axis.stops.length - 1;
  for (let i = 0; i < n; i++) {
    if (v >= (axis.stops[i] as number) && v < (axis.stops[i + 1] as number)) return axis.labels[i] || (divisionLabels(n, style)[i] as string);
  }
  return '';
}

/** Coluna e linha das divisões da página no ponto. */
export function divisionAt(page: CircuitPage, p: Point, divisions?: PageDivisions): { column: string; row: string } {
  const d = divisions ?? pageDivisions(page.properties);
  return { column: band(d.cols, p.x, 'numbers'), row: band(d.rows, p.y, 'upper') };
}

/** Valores da posição de um objeto, para o formato das opções. */
export function positionValues(source: RefSource, at: Point, designation = ''): RefValues {
  const { column, row } = divisionAt(source.page, at, source.divisions);
  return {
    pageNumber: pageNumber(source.page.properties),
    page: pageDescription(source.page.properties),
    column,
    row,
    ...(designation ? { designation, targetObject: designation } : {}),
  };
}

/** Os alvos de uma entrada: o par (ou os pares) ou o objeto apontado. */
export function partnersOf(e: RefEntry, entries: readonly RefEntry[]): RefEntry[] {
  if (e.target || !e.label) return [];
  return entries.filter((x) => x !== e && x.kind === e.kind && x.label === e.label && x.type === e.type && !x.target);
}

/**
 * Pares mostrados no texto do alvo. Potencial (interrupção elétrica, 6.6):
 * o predecessor e o sucessor, as ocorrências mais próximas nas páginas
 * anteriores e seguintes; só há outras na mesma página, elas. Demais: todos.
 */
export function shownPartners(e: RefEntry, entries: readonly RefEntry[]): RefEntry[] {
  const all = partnersOf(e, entries);
  if (e.kind !== 'interruption' || e.type !== 'electric') return all;
  const before = all.filter((p) => p.page < e.page);
  const after = all.filter((p) => p.page > e.page);
  if (!before.length && !after.length) return all;
  const last = before.filter((p) => p.page === Math.max(...before.map((x) => x.page)))[0];
  const next = after.filter((p) => p.page === Math.min(...after.map((x) => x.page)))[0];
  return [last, next].filter((p): p is RefEntry => p !== undefined);
}

/** Objeto apontado por "fileId:ident". */
export function findTarget(sources: readonly RefSource[], target: string): { page: number; object: CircuitObject } | undefined {
  const cut = target.indexOf(':');
  const [fileId, ident] = [target.slice(0, cut), target.slice(cut + 1)];
  const page = sources.findIndex((s) => s.fileId === fileId);
  const source = sources[page];
  if (!source) return undefined;
  for (const o of walkObjects(source.page.objects)) if (identOf(o) === ident) return { page, object: o };
  return undefined;
}

/**
 * Texto do alvo de cada interrupção e referência, por página e ident. Vários
 * pares ficam separados por vírgula; sem alvo, texto vazio.
 */
export function referenceTargets(sources: readonly RefSource[], format: (v: RefValues) => string): Map<number, Map<string, string>> {
  const entries = referenceEntries(sources);
  const out = new Map<number, Map<string, string>>(sources.map((_, i) => [i, new Map()]));
  for (const e of entries) {
    let text = '';
    if (e.target) {
      const t = findTarget(sources, e.target);
      if (t && 'x1' in t.object && 'width' in t.object) {
        const designation = t.object.kind === 'component' || t.object.kind === 'group' ? (t.object.dki?.designation?.value ?? '') : '';
        text = format(positionValues(sources[t.page] as RefSource, centerOf(t.object as { x1: number; y1: number; width: number; height: number }), designation));
      }
    } else {
      text = shownPartners(e, entries)
        .map((p) => format(positionValues(sources[p.page] as RefSource, p.at)))
        .join(', ');
    }
    out.get(e.page)?.set(e.ident, text);
  }
  return out;
}

/** Interrupções do projeto sem par (filtro "somente livres", 6.4). */
export function freeInterruptions(entries: readonly RefEntry[]): RefEntry[] {
  return entries.filter((e) => e.kind === 'interruption' && partnersOf(e, entries).length === 0);
}
