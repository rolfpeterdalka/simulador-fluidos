/**
 * Diagrama de estados (9.3): caixa na página com uma faixa por curva
 * (grandeza de um componente), colunas de texto à esquerda e o eixo do
 * tempo embaixo. Os valores vêm do registro da simulação (todas as amostras
 * do intervalo de saída); na edição, a moldura, os nomes e o intervalo.
 */
import { fluidContextOf, getClass } from '@sf/catalog';
import type { ComponentObject, DiagramObject, DiagramTrace } from '@sf/document';
import { type FluidContext, fromSI } from '@sf/units';
import type { Point, Rect } from '../geometry.ts';
import type { Scene } from '../scene.ts';

/** Entrada da biblioteca que insere um diagrama (não é classe do catálogo). */
export const DIAGRAM_CLASS = '@state-diagram';

/** Tamanho de um diagrama novo, em unidades (0,25 mm). */
export const DIAGRAM_W = 480;
export const DIAGRAM_H = 200;

/** Cores das curvas novas, na ordem. */
export const TRACE_COLORS = ['#0063b1', '#c50f1f', '#107c10', '#8764b8', '#ca5010', '#038387', '#5c2e91', '#986f0b'];

export type DiagramColumn = 'description' | 'designation' | 'quantity';
export const DIAGRAM_COLUMNS: readonly DiagramColumn[] = ['description', 'designation', 'quantity'];
export const DEFAULT_COLUMNS: readonly DiagramColumn[] = ['designation', 'quantity'];

const COLUMN_W: Record<DiagramColumn, number> = { description: 90, designation: 40, quantity: 84 };
const PAD = 3;
/** Faixa dos valores mínimo e máximo de cada curva, à esquerda do gráfico. */
const SCALE_W = 34;
/** Faixa do eixo do tempo, embaixo. */
const AXIS_H = 12;

export interface DiagramItem {
  kind: 'diagram';
  ident: string;
  object: DiagramObject;
  bounds: Rect;
}

/** Curva do registro (o mesmo formato de `@sf/sim`): pontos guardados e o pendente no fim. */
export interface DiagramSeries {
  t: Float64Array;
  v: Float64Array;
  n: number;
  tail?: { t: number; v: number };
}

/** Registro da simulação visto pelos diagramas de uma página. */
export interface DiagramData {
  /** Instante simulado mais recente (s). */
  readonly time: number;
  /** Valores em SI de uma saída de um componente da página; undefined se não foi registrada. */
  series(object: string, output: string): DiagramSeries | undefined;
}

/** Grandeza oferecida no diagrama para um componente. */
export interface DiagramOutput {
  output: string;
  label: string;
  unit?: string;
  /** Desenhada em degraus (posição de válvula, estado de chave, digital). */
  discrete: boolean;
}

export function diagramItem(o: DiagramObject): DiagramItem {
  return { kind: 'diagram', ident: o.ident, object: o, bounds: { x: o.x1, y: o.y1, w: o.width, h: o.height } };
}

/**
 * Grandezas da classe para o diagrama: as saídas com índice de diagrama do
 * Anexo A, na ordem do índice; nas válvulas direcionais, também a posição
 * de comutação (a posição contínua do carretel, 19.4).
 */
export function diagramOutputs(classId: string | undefined): DiagramOutput[] {
  const cls = classId ? getClass(classId) : undefined;
  if (!cls) return [];
  const out: DiagramOutput[] = cls.outputs
    .filter((o) => o.diagram !== undefined)
    .sort((a, b) => (a.diagram ?? 0) - (b.diagram ?? 0))
    .map((o) => ({ output: o.ident, label: o.label || o.ident, ...(o.unit ? { unit: o.unit } : {}), discrete: !o.unit }));
  if (classId?.includes('DirectionalValve') && !out.some((o) => o.output === 'PIC_x')) out.unshift({ output: 'PIC_x', label: 'Posição de comutação', discrete: true });
  return out;
}

export function columnsOf(d: DiagramObject): DiagramColumn[] {
  if (d.columns === undefined) return [...DEFAULT_COLUMNS];
  const words = d.columns.split(/\s+/);
  return DIAGRAM_COLUMNS.filter((c) => words.includes(c));
}

/** Curvas desenhadas: as marcadas na lista. */
export const shownTraces = (d: DiagramObject): DiagramTrace[] => d.traces.filter((t) => !t.hidden);

/** Cor de uma curva: a gravada ou a da posição dela na lista. */
export function traceColor(d: DiagramObject, t: DiagramTrace): string {
  return t.color ?? (TRACE_COLORS[Math.max(0, d.traces.indexOf(t)) % TRACE_COLORS.length] as string);
}

/** Cor para uma curva nova: a primeira da lista que nenhuma curva usa; todas usadas, pela posição. */
export function nextTraceColor(d: DiagramObject, taken: readonly string[] = []): string {
  const used = new Set([...d.traces.map((t) => traceColor(d, t).toLowerCase()), ...taken.map((c) => c.toLowerCase())]);
  return TRACE_COLORS.find((c) => !used.has(c)) ?? (TRACE_COLORS[(d.traces.length + taken.length) % TRACE_COLORS.length] as string);
}

export interface DiagramRow {
  trace: DiagramTrace;
  /** Faixa da curva no gráfico. */
  band: Rect;
}

export interface DiagramLayout {
  /** Área das curvas. */
  plot: Rect;
  /** Colunas de texto, da esquerda para a direita. */
  columns: { kind: DiagramColumn; x: number; w: number }[];
  rows: DiagramRow[];
}

export function diagramLayout(d: DiagramObject, at: Point = { x: d.x1, y: d.y1 }): DiagramLayout {
  const columns: DiagramLayout['columns'] = [];
  let x = at.x + PAD;
  for (const kind of columnsOf(d)) {
    columns.push({ kind, x, w: COLUMN_W[kind] });
    x += COLUMN_W[kind];
  }
  x += SCALE_W;
  const plot = { x, y: at.y + PAD, w: Math.max(10, at.x + d.width - PAD - x), h: Math.max(10, d.height - 2 * PAD - AXIS_H) };
  const traces = shownTraces(d);
  const bandH = plot.h / Math.max(1, traces.length);
  return { plot, columns, rows: traces.map((trace, i) => ({ trace, band: { x: plot.x, y: plot.y + i * bandH, w: plot.w, h: bandH } })) };
}

/**
 * Intervalo exibido (s): rolagem automática mostra os últimos \`window\`
 * segundos; ajuste automático (padrão), toda a duração; senão, início e fim.
 */
export function diagramInterval(d: DiagramObject, time: number | undefined): [number, number] {
  if (d.autoScroll) {
    const w = d.window && d.window > 0 ? d.window : 10;
    const end = Math.max(time ?? 0, w);
    return [end - w, end];
  }
  if (d.autoFit !== false) return [0, time !== undefined && time > 0 ? time : 10];
  const start = d.start ?? 0;
  const end = d.end ?? 10;
  return end > start ? [start, end] : [start, start + 1];
}

/** Passo "redondo" (1, 2 ou 5 × 10^k) perto de \`raw\`. */
export function niceStep(raw: number): number {
  if (!(raw > 0) || !Number.isFinite(raw)) return 1;
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}

/** Componente da curva e o que as colunas mostram dele. */
export interface TraceInfo {
  component?: ComponentObject;
  output?: DiagramOutput;
  description: string;
  designation: string;
  /** Rótulo da grandeza com a unidade. */
  quantity: string;
  context: FluidContext;
}

export function traceInfo(scene: Scene, t: DiagramTrace): TraceInfo {
  const component = scene.components.get(t.object)?.object;
  const output = diagramOutputs(component?.objectRef).find((o) => o.output === t.output);
  const cls = component?.objectRef ? getClass(component.objectRef) : undefined;
  const designation = component?.dki?.designation?.value.trim() || t.object;
  const label = output?.label ?? t.output;
  return {
    ...(component ? { component } : {}),
    ...(output ? { output } : {}),
    description: component?.dki?.description?.trim() ?? '',
    designation,
    quantity: output?.unit ? `${label} [${output.unit}]` : label,
    context: cls ? fluidContextOf(cls.domains) : 'none',
  };
}

/** Valor em SI na unidade de exibição da saída (sem unidade conhecida, como está). */
export function shown(si: number, info: Pick<TraceInfo, 'output' | 'context'>): number {
  const unit = info.output?.unit;
  if (!unit) return si;
  try {
    return fromSI(si, unit, info.context);
  } catch {
    return si;
  }
}

/** Valor da curva em t: interpolado entre amostras; fora delas, o primeiro ou o último. */
export function seriesAt(s: DiagramSeries, t: number): number | undefined {
  const n = s.n;
  if (n === 0) return s.tail?.v;
  const lastT = s.tail?.t ?? (s.t[n - 1] as number);
  if (t >= lastT) return s.tail?.v ?? (s.v[n - 1] as number);
  if (t <= (s.t[0] as number)) return s.v[0] as number;
  let lo = 0;
  let hi = n;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((s.t[mid] as number) <= t) lo = mid + 1;
    else hi = mid;
  }
  // Entre o último guardado e o pendente, o valor ficou parado.
  if (lo >= n) return s.v[n - 1] as number;
  const t0 = s.t[lo - 1] as number;
  const t1 = s.t[lo] as number;
  const v0 = s.v[lo - 1] as number;
  const v1 = s.v[lo] as number;
  return t1 > t0 ? v0 + ((v1 - v0) * (t - t0)) / (t1 - t0) : v1;
}

/** Linhas de um arquivo de registro grande demais (aviso do diálogo, 9.3). */
export const LOG_ROWS_WARNING = 100_000;

/**
 * Arquivo de registro (9.3, formato proposto): texto com ponto e vírgula,
 * vírgula decimal, primeira coluna o tempo em segundos e uma coluna por
 * grandeza com o cabeçalho "identificação.grandeza [unidade]", uma linha
 * por incremento, do início ao instante mais recente.
 */
export function diagramCsv(d: DiagramObject, scene: Scene, data: DiagramData, step: number): string {
  const dt = step > 0 ? step : 0.01;
  const cols = d.traces.map((t) => {
    const info = traceInfo(scene, t);
    return { info, series: data.series(t.object, t.output), header: `${info.designation}.${t.output}${info.output?.unit ? ` [${info.output.unit}]` : ''}` };
  });
  const num = (v: number | undefined) => (v === undefined || !Number.isFinite(v) ? '' : String(Number(v.toPrecision(10))).replace('.', ','));
  const lines = [['t [s]', ...cols.map((c) => c.header)].join(';')];
  const rows = Math.floor(data.time / dt + 1e-9);
  for (let k = 0; k <= rows; k++) {
    const t = k * dt;
    lines.push([num(t), ...cols.map((c) => (c.series ? num(shown(seriesAt(c.series, t) ?? Number.NaN, c.info)) : ''))].join(';'));
  }
  return `${lines.join('\r\n')}\r\n`;
}
