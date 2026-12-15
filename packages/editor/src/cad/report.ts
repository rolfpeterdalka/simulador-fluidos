/**
 * Relatórios (6.8, D147): lista tabular de objetos, refeita sempre que o
 * projeto muda. O relatório é um grupo na página com o modelo no atributo
 * reservado `@relatorio` (JSON) e, como filhos, um texto ligado por coluna
 * (cabeçalho e linhas, um item por linha) e o traço sob o cabeçalho. O
 * texto de cada coluna vem do mapa dos alvos (chave ident + `#relatorio:k`),
 * calculado pelo app a partir das páginas do projeto.
 */
import { getClass } from '@sf/catalog';
import { type CircuitObject, findObject, pageDescription, pageNumber, walkObjects } from '@sf/document';
import { createGraphic } from '../graphics/graphic.ts';
import type { TextMeasure } from '../text/markup.ts';
import { createTextBox, DEFAULT_TEXT_STYLE } from '../text/textbox.ts';
import { cableEntries, cableLines, readWires, assignWires } from './cables.ts';
import type { ProjectCable, TerminalStrip } from './project.ts';
import { divisionAt, type RefSource } from './references.ts';
import { stripList, terminalEntries } from './strips.ts';

export const REPORT_KEY = '@relatorio';
export const REPORT_COLUMN = 'ReportColumn';

export type ReportClass = 'components' | 'connectors' | 'lines' | 'terminals' | 'strips' | 'cables' | 'wires' | 'pages';
export type ReportOp = '=' | '<>' | '{}' | '!{}' | '[*]' | '[!*]' | '>' | '>=' | '<' | '<=';
export type ReportCompare = 'text' | 'natural' | 'number';
export type ReportFn = 'group' | 'list' | 'sum' | 'min' | 'max' | 'count';

export interface ReportFilter {
  prop: string;
  op1: ReportOp;
  v1: string;
  op2?: ReportOp;
  v2?: string;
  method: ReportCompare;
  /** Filtro rápido: aparece no diálogo para trocar o valor. */
  quick?: boolean;
  /** Trava os operadores no filtro rápido. */
  lockOps?: boolean;
  name?: string;
}

export interface ReportColumnDef {
  title: string;
  /** Propriedades e textos: `Designation " - " Description` (texto entre aspas, separadores simples sem aspas). */
  content: string;
  /** Largura em unidades. */
  width: number;
  /** Função da coluna no agrupamento. */
  fn?: ReportFn;
}

export interface ReportSort {
  column: number;
  desc?: boolean;
  mode: 'natural' | 'alpha' | 'number';
}

export interface ReportModel {
  name: string;
  scope: 'page' | 'project' | 'pages';
  /** Arquivos (fileId) das páginas escolhidas. */
  pages?: string[];
  objects: ReportClass;
  filters: ReportFilter[];
  /** "all", "any" ou expressão com os números dos critérios ("1 AND (2 OR 3)"). */
  logic: string;
  columns: ReportColumnDef[];
  sort: ReportSort[];
  grouped: boolean;
  /** Aparência, em %: tamanho da fonte e espaçamentos extras. */
  fontScale: number;
  lineSpacing: number;
  columnSpacing: number;
}

export type ReportRow = Record<string, string>;

/** Modelo gravado no grupo, ou `undefined` se o grupo não é relatório. */
export function readReport(o: { userData?: readonly { name: string; value: string }[] }): ReportModel | undefined {
  const v = o.userData?.find((a) => a.name === REPORT_KEY)?.value;
  if (!v) return undefined;
  try {
    return normalizeReport(JSON.parse(v));
  } catch {
    return undefined;
  }
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const str = (x: unknown, d = ''): string => (typeof x === 'string' ? x : d);
const finite = (x: unknown, d: number): number => (typeof x === 'number' && Number.isFinite(x) ? x : d);
const oneOf = <T extends string>(x: unknown, all: readonly T[], d: T): T => (all.includes(x as T) ? (x as T) : d);
const list = <T>(x: unknown, f: (e: Record<string, unknown>) => T): T[] => (Array.isArray(x) ? x.filter(isObj).map(f) : []);
const OPS: readonly ReportOp[] = ['=', '<>', '{}', '!{}', '[*]', '[!*]', '>', '>=', '<', '<='];
const FNS: readonly ReportFn[] = ['group', 'list', 'sum', 'min', 'max', 'count'];
const CLASSES: readonly ReportClass[] = ['components', 'connectors', 'lines', 'terminals', 'strips', 'cables', 'wires', 'pages'];

/** Modelo lido de um arquivo, com cada campo conferido: um relatório gravado com forma errada não derruba a atualização das referências (D169). */
export function normalizeReport(x: unknown): ReportModel | undefined {
  if (!isObj(x)) return undefined;
  return {
    name: str(x.name),
    scope: oneOf(x.scope, ['page', 'project', 'pages'], 'project'),
    ...(Array.isArray(x.pages) ? { pages: x.pages.filter((p): p is string => typeof p === 'string') } : {}),
    objects: oneOf(x.objects, CLASSES, 'components'),
    filters: list(x.filters, (e) => ({
      prop: str(e.prop),
      op1: oneOf(e.op1, OPS, '='),
      v1: str(e.v1),
      ...(e.op2 !== undefined ? { op2: oneOf(e.op2, OPS, '=') } : {}),
      ...(e.v2 !== undefined ? { v2: str(e.v2) } : {}),
      method: oneOf(e.method, ['text', 'natural', 'number'], 'text'),
      ...(e.quick === true ? { quick: true } : {}),
      ...(e.lockOps === true ? { lockOps: true } : {}),
      ...(typeof e.name === 'string' ? { name: e.name } : {}),
    })),
    logic: str(x.logic, 'all'),
    columns: list(x.columns, (e) => ({ title: str(e.title), content: str(e.content), width: finite(e.width, 20), ...(e.fn !== undefined ? { fn: oneOf(e.fn, FNS, 'list') } : {}) })),
    sort: list(x.sort, (e) => ({ column: Math.max(0, Math.trunc(finite(e.column, 0))), ...(e.desc === true ? { desc: true } : {}), mode: oneOf(e.mode, ['natural', 'alpha', 'number'], 'natural') })),
    grouped: x.grouped === true,
    fontScale: finite(x.fontScale, 100),
    lineSpacing: finite(x.lineSpacing, 0),
    columnSpacing: finite(x.columnSpacing, 50),
  };
}

// ── Objetos ─────────────────────────────────────────────────────────────

const pageProps = (src: RefSource): ReportRow => ({ Page: pageNumber(src.page.properties), PageTitle: pageDescription(src.page.properties) });

const position = (src: RefSource, at: { x: number; y: number }) => {
  const d = divisionAt(src.page, at, src.divisions);
  return { Column: d.column, Row: d.row, Position: `/${pageNumber(src.page.properties)}.${d.column}` };
};

const userAttrs = (o: { userData?: readonly { name: string; value: string }[] }): ReportRow =>
  Object.fromEntries((o.userData ?? []).filter((a) => !a.name.startsWith('@')).map((a) => [`${a.name}*`, a.value]));

/** Linhas de dados de uma classe de objetos, nas páginas dadas. */
export function reportObjects(kind: ReportClass, sources: readonly RefSource[], project: { strips?: readonly TerminalStrip[]; cables?: readonly ProjectCable[] } = {}): ReportRow[] {
  const out: ReportRow[] = [];
  if (kind === 'pages') {
    for (const s of sources) out.push({ ...pageProps(s), File: s.fileId });
    return out;
  }
  if (kind === 'terminals') {
    for (const t of terminalEntries(sources)) {
      const src = sources[t.page] as RefSource;
      out.push({ ...pageProps(src), Strip: t.strip, Position: String(t.position), Level: t.level > 1 ? String(t.level) : '', Designation: t.designation, External: t.external, Internal: t.internal, Ident: t.ident });
    }
    return out;
  }
  if (kind === 'strips') {
    for (const s of stripList(terminalEntries(sources), project.strips ?? [])) out.push({ Name: s.name, Count: String(s.count || ''), Used: String(s.terminals.length), Description: s.description });
    return out;
  }
  if (kind === 'cables') {
    const entries = cableEntries(sources).filter((e) => !e.harness);
    const names = new Set([...(project.cables ?? []).map((c) => c.name), ...entries.map((e) => e.cable).filter(Boolean)]);
    for (const name of names) {
      const c = project.cables?.find((x) => x.name === name);
      const mine = entries.filter((e) => e.cable === name);
      out.push({ Name: name, Wires: String(c?.wires ?? ''), Description: c?.description ?? '', PartNumber: c?.partNumber ?? '', Symbols: String(mine.length), Pages: [...new Set(mine.map((e) => pageNumber((sources[e.page] as RefSource).page.properties)))].join(', '), Lines: String(mine.reduce((n, e) => n + e.lines.length, 0)) });
    }
    return out;
  }
  sources.forEach((src) => {
    const scene = src.scene;
    if (kind === 'components') {
      for (const o of walkObjects(src.page.objects)) {
        if (o.kind !== 'component' || o.graphic || !o.objectRef) continue;
        out.push({ ...pageProps(src), ...position(src, { x: o.x1 + o.width / 2, y: o.y1 + o.height / 2 }), ...userAttrs(o), Designation: o.dki?.designation?.value ?? '', Description: o.dki?.description ?? '', Class: o.objectRef, Title: getClass(o.objectRef)?.title ?? '', Type: o.classificationType ?? '', Ident: o.ident, Count: '1' });
      }
      return;
    }
    if (!scene) return;
    const endName = (key: string) => {
      const owner = key.slice(0, key.lastIndexOf('.'));
      const c = scene.components.get(owner);
      if (!c) return '';
      const k = c.connectors.find((x) => `${owner}.${x.key}` === key);
      return `${c.object.dki?.designation?.value || owner}:${k?.name ?? ''}`;
    };
    if (kind === 'connectors') {
      for (const c of scene.components.values()) {
        if (c.graphic) continue;
        for (const k of c.connectors) out.push({ ...pageProps(src), Component: c.object.dki?.designation?.value || c.ident, Connector: k.name, Type: k.type, Label: k.link?.text ?? '', Wired: k.wired ? 'sim' : 'não', Ident: c.ident });
      }
    } else if (kind === 'lines') {
      for (const item of scene.items) {
        if (item.kind !== 'line') continue;
        const ref = item.object.lineRef ? findObject(src.page.objects, item.object.lineRef) : undefined;
        const designation = ref && 'dki' in ref ? (ref.dki?.designation?.value ?? '') : '';
        const len = item.points.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - (item.points[i] as typeof p).x, p.y - (item.points[i] as typeof p).y), 0);
        out.push({ ...pageProps(src), Designation: designation, From: endName(item.ends[0]), To: endName(item.ends[1]), Type: item.type ?? '', Bridge: item.object.bridge?.kind ?? '', Length: String(Math.round(len / 4)), Ident: item.ident });
      }
    } else if (kind === 'wires') {
      for (const c of scene.components.values()) {
        const cable = c.object.parameters.find((p) => p.ident === 'cable')?.value;
        if (c.object.objectRef !== 'Cad.Cable' || c.object.parameters.find((p) => p.ident === 'harness')?.value === 'true') continue;
        const lines = cableLines(scene, c);
        const wires = assignWires(lines, readWires(c.object.parameters.find((p) => p.ident === 'wires')?.value ?? ''), project.cables?.find((x) => x.name === cable)?.wires ?? 0);
        for (const l of lines) {
          const item = scene.byIdent.get(l);
          if (item?.kind !== 'line') continue;
          out.push({ ...pageProps(src), Cable: cable ?? '', Wire: wires.get(l) ?? '', From: endName(item.ends[0]), To: endName(item.ends[1]), Ident: l });
        }
      }
    }
  });
  return out;
}

/** Propriedades das linhas de dados (para as listas do diálogo). */
export function reportProperties(rows: readonly ReportRow[]): string[] {
  const s = new Set<string>();
  for (const r of rows) for (const k of Object.keys(r)) s.add(k);
  return [...s].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

// ── Filtros ─────────────────────────────────────────────────────────────

const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });
const alpha = new Intl.Collator('pt-BR', { sensitivity: 'base' });
const num = (v: string) => Number(v.replace(',', '.'));

function compare(a: string, b: string, mode: ReportCompare | 'alpha'): number {
  if (mode === 'number') return (num(a) || 0) - (num(b) || 0);
  if (mode === 'natural') return collator.compare(a, b);
  return alpha.compare(a, b);
}

function test(op: ReportOp, v: string, ref: string, method: ReportCompare): boolean {
  const low = v.toLowerCase();
  switch (op) {
    case '{}':
      return v.trim() === '';
    case '!{}':
      return v.trim() !== '';
    case '[*]':
      return low.includes(ref.toLowerCase());
    case '[!*]':
      return !low.includes(ref.toLowerCase());
    case '=':
      return compare(v, ref, method) === 0;
    case '<>':
      return compare(v, ref, method) !== 0;
    case '>':
      return compare(v, ref, method) > 0;
    case '>=':
      return compare(v, ref, method) >= 0;
    case '<':
      return compare(v, ref, method) < 0;
    case '<=':
      return compare(v, ref, method) <= 0;
  }
}

const passes = (r: ReportRow, f: ReportFilter) => {
  const v = r[f.prop] ?? '';
  return test(f.op1, v, f.v1, f.method) && (!f.op2 || test(f.op2, v, f.v2 ?? '', f.method));
};

/** Expressão dos critérios: números, AND/E, OR/OU, NOT/NÃO e parênteses. Devolve o erro, se houver. */
export function parseLogic(expr: string, count: number): ((hits: readonly boolean[]) => boolean) | string {
  const tokens = expr.toUpperCase().match(/\d+|\(|\)|AND|OR|NOT|E|OU|NÃO|\S/g) ?? [];
  let i = 0;
  type Node = (h: readonly boolean[]) => boolean;
  const fail = (m: string): never => {
    throw new Error(m);
  };
  const primary = (): Node => {
    const t = tokens[i++];
    if (t === undefined) return fail('Expressão incompleta.');
    if (t === '(') {
      const n = or();
      if (tokens[i++] !== ')') fail('Falta fechar parêntese.');
      return n;
    }
    if (t === 'NOT' || t === 'NÃO') {
      const n = primary();
      return (h) => !n(h);
    }
    if (/^\d+$/.test(t)) {
      const k = Number(t);
      if (k < 1 || k > count) fail(`Não há o critério ${k}.`);
      return (h) => h[k - 1] === true;
    }
    return fail(`"${t}" não é esperado.`);
  };
  const and = (): Node => {
    let n = primary();
    while (tokens[i] === 'AND' || tokens[i] === 'E') {
      i++;
      const [a, b] = [n, primary()];
      n = (h) => a(h) && b(h);
    }
    return n;
  };
  const or = (): Node => {
    let n = and();
    while (tokens[i] === 'OR' || tokens[i] === 'OU') {
      i++;
      const [a, b] = [n, and()];
      n = (h) => a(h) || b(h);
    }
    return n;
  };
  try {
    const n = or();
    if (i < tokens.length) fail(`"${tokens[i]}" sobra no fim.`);
    return n;
  } catch (e) {
    return (e as Error).message;
  }
}

export function filterRows(rows: readonly ReportRow[], filters: readonly ReportFilter[], logic: string): ReportRow[] {
  if (!filters.length) return [...rows];
  const fn = logic === 'all' ? (h: readonly boolean[]) => h.every(Boolean) : logic === 'any' ? (h: readonly boolean[]) => h.some(Boolean) : parseLogic(logic, filters.length);
  if (typeof fn === 'string') return [...rows];
  return rows.filter((r) => fn(filters.map((f) => passes(r, f))));
}

// ── Colunas, ordenação e agrupamento ────────────────────────────────────

/** Valor de uma coluna: propriedades separadas por espaço, textos entre aspas; propriedade ausente fica vazia. */
export function columnValue(content: string, r: ReportRow): string {
  const parts = content.match(/"[^"]*"|[^\s"]+/g) ?? [];
  return parts.map((p) => (p.startsWith('"') ? p.slice(1, -1) : p in r ? (r[p] as string) : /^[\w*~.]+$/.test(p) && /[A-Za-z]/.test(p) ? '' : p)).join('');
}

export function reportTable(model: ReportModel, data: readonly ReportRow[]): string[][] {
  let rows = filterRows(data, model.filters, model.logic).map((r) => model.columns.map((c) => columnValue(c.content, r)));
  if (model.grouped) {
    const keys = model.columns.map((c, i) => ((c.fn ?? 'group') === 'group' ? i : -1)).filter((i) => i >= 0);
    const groups = new Map<string, string[][]>();
    for (const r of rows) {
      const k = keys.map((i) => r[i]).join('\u0000');
      groups.set(k, [...(groups.get(k) ?? []), r]);
    }
    rows = [...groups.values()].map((g) =>
      model.columns.map((c, i) => {
        const vs = g.map((r) => r[i] as string);
        const ns = vs.map(num).filter((n) => !Number.isNaN(n));
        switch (c.fn ?? 'group') {
          case 'group':
            return vs[0] as string;
          case 'list':
            return [...new Set(vs.filter(Boolean))].sort(collator.compare).join(', ');
          case 'sum':
            return String(ns.reduce((a, b) => a + b, 0));
          case 'min':
            return ns.length ? String(Math.min(...ns)) : '';
          case 'max':
            return ns.length ? String(Math.max(...ns)) : '';
          case 'count':
            return String(g.length);
        }
      }),
    );
  }
  return rows.sort((a, b) => {
    for (const s of model.sort) {
      const d = compare(a[s.column] ?? '', b[s.column] ?? '', s.mode);
      if (d) return s.desc ? -d : d;
    }
    return 0;
  });
}

/** Texto de cada coluna (cabeçalho e linhas), para os textos ligados do relatório. */
export function reportColumnTexts(model: ReportModel, table: readonly string[][]): string[] {
  return model.columns.map((c, i) => [c.title, ...table.map((r) => r[i] || ' ')].join('\n'));
}

/** Exportar para texto com separador (6.8). */
export function reportCsv(model: ReportModel, table: readonly string[][], opts: { header: boolean; quotes: boolean; separator: string }): string {
  const q = (v: string) => (opts.quotes ? `"${v.replace(/"/g, '""')}"` : v);
  const lines = opts.header ? [model.columns.map((c) => q(c.title))] : [];
  for (const r of table) lines.push(r.map(q));
  return lines.map((l) => l.join(opts.separator)).join('\r\n');
}

// ── Objetos na página ───────────────────────────────────────────────────

/** Filhos do grupo do relatório: um texto ligado por coluna e o traço sob o cabeçalho. */
export function reportBlockObjects(model: ReportModel, group: string, ident: () => string, measure?: TextMeasure): CircuitObject[] {
  const height = Math.max(4, Math.round((12 * model.fontScale) / 100));
  const gap = (12 * model.columnSpacing) / 100;
  const style = { ...DEFAULT_TEXT_STYLE, height };
  const out: CircuitObject[] = [];
  let x = 0;
  model.columns.forEach((c, k) => {
    const box = createTextBox(ident(), x, 0, `${REPORT_COLUMN}:${k}`, { style, link: group, shown: c.title, ...(measure ? { measure } : {}) });
    out.push(box);
    x += c.width + gap;
  });
  out.push(createGraphic(ident(), { kind: 'line', x1: 0, y1: height * 1.25 + 1, x2: Math.max(1, x - gap), y2: height * 1.25 + 1, width: 0.7 }));
  return out;
}

/** Modelos padrão (6.8). */
export const REPORT_TEMPLATES: readonly ReportModel[] = (() => {
  const base = { scope: 'project' as const, filters: [], logic: 'all', sort: [{ column: 0, mode: 'natural' as const }], grouped: false, fontScale: 100, lineSpacing: 0, columnSpacing: 50 };
  const col = (title: string, content: string, width = 100, fn?: ReportFn): ReportColumnDef => ({ title, content, width, ...(fn ? { fn } : {}) });
  return [
    { ...base, name: 'Lista de peças por item', objects: 'components', columns: [col('Identificação', 'Designation', 80), col('Componente', 'Title', 220), col('Descrição', 'Description', 160), col('Posição', 'Position', 60)] },
    { ...base, name: 'Lista de peças acumulada', objects: 'components', grouped: true, columns: [col('Qtd.', 'Count', 40, 'count'), col('Componente', 'Title', 220), col('Identificações', 'Designation', 220, 'list')], sort: [{ column: 1, mode: 'alpha' }] },
    { ...base, name: 'Sumário', objects: 'pages', columns: [col('Página', 'Page', 60), col('Título', 'PageTitle', 300)] },
    { ...base, name: 'Lista de conectores', objects: 'connectors', columns: [col('Componente', 'Component', 80), col('Conector', 'Connector', 60), col('Tipo', 'Type', 80), col('Rótulo', 'Label', 80), col('Página', 'Page', 50)] },
    { ...base, name: 'Diagrama de bornes', objects: 'terminals', columns: [col('Régua', 'Strip', 50), col('Borne', 'Position', 50), col('Nível', 'Level', 40), col('Externo', 'External', 140), col('Interno', 'Internal', 140), col('Página', 'Page', 50)], sort: [{ column: 0, mode: 'natural' }, { column: 1, mode: 'natural' }] },
    { ...base, name: 'Diagrama de bornes simples', objects: 'terminals', columns: [col('Régua', 'Strip', 50), col('Borne', 'Position', 50), col('Externo', 'External', 140), col('Interno', 'Internal', 140)], sort: [{ column: 0, mode: 'natural' }, { column: 1, mode: 'natural' }] },
    { ...base, name: 'Lista de cabos', objects: 'cables', columns: [col('Cabo', 'Name', 60), col('Fios', 'Wires', 40), col('Descrição', 'Description', 160), col('Nº da peça', 'PartNumber', 100), col('Páginas', 'Pages', 80)] },
    { ...base, name: 'Mapa de cabos', objects: 'wires', columns: [col('Cabo', 'Cable', 60), col('Fio', 'Wire', 40), col('De', 'From', 120), col('Para', 'To', 120), col('Página', 'Page', 50)], sort: [{ column: 0, mode: 'natural' }, { column: 1, mode: 'natural' }] },
    { ...base, name: 'Lista de tubos completa', objects: 'lines', filters: [{ prop: 'Type', op1: '=', v1: 'pneumatic', method: 'text' }, { prop: 'Type', op1: '=', v1: 'hydraulic', method: 'text' }], logic: 'any', columns: [col('Tubo', 'Designation', 60), col('Tipo', 'Type', 70), col('De', 'From', 120), col('Para', 'To', 120), col('Comprimento (mm)', 'Length', 80), col('Página', 'Page', 50)] },
    { ...base, name: 'Lista de tubos simples', objects: 'lines', filters: [{ prop: 'Type', op1: '=', v1: 'pneumatic', method: 'text' }, { prop: 'Type', op1: '=', v1: 'hydraulic', method: 'text' }], logic: 'any', columns: [col('De', 'From', 120), col('Para', 'To', 120), col('Comprimento (mm)', 'Length', 80)] },
    { ...base, name: 'Lista de fiação', objects: 'lines', filters: [{ prop: 'Type', op1: '=', v1: 'electric', method: 'text' }], columns: [col('Fio', 'Designation', 60), col('De', 'From', 120), col('Para', 'To', 120), col('Ponte', 'Bridge', 50), col('Página', 'Page', 50)] },
  ];
})();
