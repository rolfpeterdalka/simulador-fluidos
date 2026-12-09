/**
 * Cabos e chicotes (6.6): o símbolo é um traço de dois cliques; as linhas
 * que ele cruza pertencem ao cabo. O cabo aponta para um cabo do projeto
 * pelo nome (parâmetro `cable`); os fios ficam no parâmetro `wires`, um
 * JSON {linha: fio}. Linhas sem fio escolhido recebem os fios livres em
 * ordem ao longo do traço; sobrando linhas, ficam sem fio (verificação 16).
 * Chicote é só gráfico: sem cabo do projeto e fora dos relatórios.
 */
import { CABLE } from '@sf/catalog';
import { apply, type Point } from '../geometry.ts';
import type { ComponentItem, Scene } from '../scene.ts';
import type { ProjectCable } from './project.ts';
import type { RefSource } from './references.ts';

const num = (v: string | undefined, d: number) => {
  const n = Number((v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : d;
};

const param = (c: ComponentItem, k: string) => c.object.parameters.find((p) => p.ident === k)?.value;

/** Pontas do traço do cabo na página. */
export function cableSegment(c: ComponentItem): [Point, Point] {
  const dx = num(param(c, 'dx'), 40);
  const dy = num(param(c, 'dy'), 0);
  const w = Math.max(Math.abs(dx), 1);
  const h = Math.max(Math.abs(dy), 1);
  const a = { x: dx < 0 ? w : 0, y: dy < 0 ? h : 0 };
  return [apply(c.matrix, a), apply(c.matrix, { x: a.x + dx, y: a.y + dy })];
}

/** Onde o segmento ab cruza cd: a fração ao longo de ab (0 a 1), ou nada. */
export function crossing(a: Point, b: Point, c: Point, d: Point): number | undefined {
  const r = { x: b.x - a.x, y: b.y - a.y };
  const s = { x: d.x - c.x, y: d.y - c.y };
  const den = r.x * s.y - r.y * s.x;
  if (Math.abs(den) < 1e-9) return undefined;
  const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / den;
  const u = ((c.x - a.x) * r.y - (c.y - a.y) * r.x) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : undefined;
}

/** Linhas cruzadas pelo traço, em ordem a partir da primeira ponta. */
export function cableLines(scene: Scene, c: ComponentItem): string[] {
  const [a, b] = cableSegment(c);
  const hits: { line: string; t: number }[] = [];
  for (const item of scene.items) {
    if (item.kind !== 'line') continue;
    let best: number | undefined;
    for (let i = 0; i + 1 < item.points.length; i++) {
      const t = crossing(a, b, item.points[i] as Point, item.points[i + 1] as Point);
      if (t !== undefined && (best === undefined || t < best)) best = t;
    }
    if (best !== undefined) hits.push({ line: item.ident, t: best });
  }
  return hits.sort((x, y) => x.t - y.t).map((h) => h.line);
}

/** Fios escolhidos {linha: fio} gravados no símbolo. */
export function readWires(text: string | undefined): Record<string, string> {
  if (!text) return {};
  try {
    const v = JSON.parse(text) as unknown;
    return v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, String(x)])) : {};
  } catch {
    return {};
  }
}

/**
 * Fio de cada linha: o escolhido, ou o próximo livre de 1 a `wires` (0: sem
 * limite) em ordem; `undefined` quando não sobra fio.
 */
export function assignWires(lines: readonly string[], chosen: Readonly<Record<string, string>>, wires: number): Map<string, string | undefined> {
  const out = new Map<string, string | undefined>();
  const used = new Set(lines.map((l) => chosen[l]).filter((w): w is string => !!w));
  let next = 1;
  for (const l of lines) {
    const w = chosen[l];
    if (w) {
      out.set(l, w);
      continue;
    }
    while (used.has(String(next))) next++;
    if (wires && next > wires) out.set(l, undefined);
    else {
      out.set(l, String(next));
      used.add(String(next));
    }
  }
  return out;
}

export interface CableEntry {
  page: number;
  ident: string;
  /** Cabo do projeto ('' sem cabo). */
  cable: string;
  harness: boolean;
  designation: string;
  /** Linhas cruzadas, em ordem; vazias quando a página não está aberta (sem cena). */
  lines: string[];
  chosen: Record<string, string>;
}

export function cableEntries(sources: readonly RefSource[]): CableEntry[] {
  const out: CableEntry[] = [];
  sources.forEach(({ scene }, page) => {
    if (!scene) return;
    for (const c of scene.components.values()) {
      if (c.object.objectRef !== CABLE) continue;
      out.push({
        page,
        ident: c.ident,
        cable: param(c, 'cable') ?? '',
        harness: param(c, 'harness') === 'true',
        designation: c.object.dki?.designation?.value ?? '',
        lines: cableLines(scene, c),
        chosen: readWires(param(c, 'wires')),
      });
    }
  });
  return out;
}

export interface CableIssue {
  text: string;
  entries: CableEntry[];
}

/** Verificação 16: linhas de um cabo do projeto (somando os símbolos) além do número de fios dele. */
export function cableIssues(entries: readonly CableEntry[], cables: readonly ProjectCable[]): CableIssue[] {
  const out: CableIssue[] = [];
  for (const cable of cables) {
    if (!cable.wires) continue;
    const mine = entries.filter((e) => !e.harness && e.cable === cable.name);
    const lines = new Set(mine.flatMap((e) => e.lines.map((l) => `${e.page}:${l}`)));
    const numbers = mine.flatMap((e) => Object.values(e.chosen)).filter((w) => /^\d+$/.test(w) && Number(w) > cable.wires);
    if (lines.size > cable.wires || numbers.length)
      out.push({ text: `O cabo ${cable.name} tem ${cable.wires} fios; ${lines.size > cable.wires ? `${lines.size} linhas passam sob os símbolos dele` : `fio ${numbers[0]} não existe`}.`, entries: mine });
  }
  return out;
}
