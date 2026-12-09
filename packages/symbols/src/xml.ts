/**
 * Símbolos em XML (19.4): leitura dos símbolos da seção `symbol-graphics` e
 * dos elementos gráficos da página (5.11), gravação dos elementos gráficos.
 * No arquivo as cores são ARGB hexadecimal (#AARRGGBB); no desenho, CSS.
 * As coordenadas dos elementos de uma camada contam a partir do ponto de
 * referência dela (`ref-x`, `ref-y`); aqui viram coordenadas do símbolo.
 */
import { markDesignations } from './draw.ts';
import { type Cap, type ConnectorType, type Dash, type Direction, type Hatch, HATCH_MAX, type Shape, type Style, type SymbolConnector, type SymbolDef, type SymbolLayer } from './types.ts';

/** Elemento XML no formato da árvore do pacote de documentos. */
export interface XmlLike {
  name: string;
  attrs: [string, string][];
  children: (XmlLike | { text: string })[];
}

const isElement = (n: XmlLike | { text: string }): n is XmlLike => (n as XmlLike).name !== undefined;
const elements = (e: XmlLike): XmlLike[] => e.children.filter(isElement);
const attr = (e: XmlLike, name: string): string | undefined => e.attrs.find(([k]) => k === name)?.[1];

function num(e: XmlLike, name: string): number | undefined;
function num(e: XmlLike, name: string, fallback: number): number;
function num(e: XmlLike, name: string, fallback?: number): number | undefined {
  const v = attr(e, name);
  const n = v === undefined || v.trim() === '' ? NaN : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

/** #AARRGGBB para CSS (#rrggbb quando opaco). Outros textos passam como estão. */
export function argbToCss(v: string): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{6})$/i.exec(v.trim());
  if (!m) return v;
  const a = parseInt(m[1] as string, 16);
  const rgb = (m[2] as string).toLowerCase();
  if (a === 255) return `#${rgb}`;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(rgb.slice(i, i + 2), 16));
  return `rgba(${r},${g},${b},${Math.round((a / 255) * 10000) / 10000})`;
}

/** CSS (#rrggbb ou rgba) para #AARRGGBB. */
export function cssToArgb(v: string): string {
  const hex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0').toUpperCase();
  const plain = /^#([0-9a-f]{6})$/i.exec(v.trim());
  if (plain) return `#FF${(plain[1] as string).toUpperCase()}`;
  const rgba = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/i.exec(v.trim());
  if (rgba) return `#${hex(Number(rgba[4] ?? 1) * 255)}${hex(Number(rgba[1]))}${hex(Number(rgba[2]))}${hex(Number(rgba[3]))}`;
  return v;
}

/** Pontas de linha: nomes do arquivo (19.4) e do desenho. */
const CAP_IN: Record<string, Cap> = { arrow1: 'arrow', arrow2: 'open', ortho1: 'ortho' };
const CAP_OUT: Record<Cap, string> = { arrow: 'arrow1', open: 'arrow2', ortho: 'ortho1' };
const DASHES: readonly Dash[] = ['dot', 'dash', 'dashdot'];

/** Ponta do arquivo (arrow1, arrow2, ortho1) para a do desenho; também a das ligações (5.5). */
export const capFromXml = (name: string | undefined): Cap | undefined => (name ? CAP_IN[name] : undefined);
export const capToXml = (cap: Cap | undefined): string | undefined => (cap ? CAP_OUT[cap] : undefined);

function styleOf(e: XmlLike): Style {
  const color = attr(e, 'color');
  const fill = attr(e, 'fill-color');
  const width = num(e, 'pen-width');
  const dash = attr(e, 'style') as Dash | undefined;
  const hatch = e.children.filter((c): c is XmlLike => isElement(c) && c.name === 'hatch').slice(0, HATCH_MAX).map(hatchOf).filter((h): h is Hatch => h !== undefined);
  return {
    ...(color ? { color: argbToCss(color) } : {}),
    ...(fill ? { fill: argbToCss(fill) } : {}),
    ...(width !== undefined && width > 0 ? { width } : {}),
    ...(dash && DASHES.includes(dash) ? { dash } : {}),
    ...(hatch.length ? { hatch } : {}),
    ...(hatch.length && attr(e, 'hatch-follow') === 'true' ? { hatchFollow: true } : {}),
  };
}

/** `<hatch color style pen-width angle spacing/>` (formato próprio, 5.11). */
function hatchOf(e: XmlLike): Hatch | undefined {
  const spacing = num(e, 'spacing');
  if (spacing === undefined || !(spacing > 0)) return undefined;
  const color = attr(e, 'color');
  const width = num(e, 'pen-width');
  const dash = attr(e, 'style') as Dash | undefined;
  return {
    angle: num(e, 'angle') ?? 45,
    spacing,
    ...(color ? { color: argbToCss(color) } : {}),
    ...(width !== undefined && width > 0 ? { width } : {}),
    ...(dash && DASHES.includes(dash) ? { dash } : {}),
  };
}

function hatchXml(s: Style): XmlLike[] {
  return (s.hatch ?? []).slice(0, HATCH_MAX).map((h) => ({
    name: 'hatch',
    attrs: [
      ...(h.color ? ([['color', cssToArgb(h.color)]] as [string, string][]) : []),
      ...(h.dash ? ([['style', h.dash]] as [string, string][]) : []),
      ...(h.width !== undefined && h.width !== 1 ? ([['pen-width', fmt(h.width)]] as [string, string][]) : []),
      ['angle', fmt(h.angle)],
      ['spacing', fmt(h.spacing)],
    ],
    children: [],
  }));
}

function capsOf(e: XmlLike): { start?: Cap; end?: Cap } {
  const start = CAP_IN[attr(e, 'start-cap') ?? ''];
  const end = CAP_IN[attr(e, 'end-cap') ?? ''];
  return { ...(start ? { start } : {}), ...(end ? { end } : {}) };
}

const textOf = (e: XmlLike): string => e.children.map((n) => ('text' in n ? n.text : '')).join('');

/** Elemento gráfico de uma camada, deslocado para o ponto de referência (dx, dy). */
export function shapeFromXml(e: XmlLike, dx = 0, dy = 0): Shape | undefined {
  const style = styleOf(e);
  switch (e.name) {
    case 'line': {
      const x1 = num(e, 'x1', 0);
      const y1 = num(e, 'y1', 0);
      return { ...style, kind: 'line', x1: x1 + dx, y1: y1 + dy, x2: num(e, 'x2', x1) + dx, y2: num(e, 'y2', y1) + dy, ...capsOf(e) };
    }
    case 'polyline': {
      const points = (attr(e, 'points') ?? '')
        .trim()
        .split(/[\s,]+/)
        .filter(Boolean)
        .map(Number)
        .map((v, i) => v + (i % 2 ? dy : dx));
      if (points.length < 4 || points.some((v) => !Number.isFinite(v))) return undefined;
      const closed = style.fill !== undefined || attr(e, 'closed') === 'true';
      return { ...style, kind: 'polyline', points, ...(closed ? { closed } : capsOf(e)) };
    }
    case 'rect':
      return { ...style, kind: 'rect', x: num(e, 'x1', 0) + dx, y: num(e, 'y1', 0) + dy, w: num(e, 'width', 0), h: num(e, 'height', 0) };
    case 'circle':
      return { ...style, kind: 'circle', cx: num(e, 'cx', 0) + dx, cy: num(e, 'cy', 0) + dy, r: num(e, 'r', 0) };
    case 'ellipse':
      return { ...style, kind: 'ellipse', cx: num(e, 'cx', 0) + dx, cy: num(e, 'cy', 0) + dy, rx: num(e, 'rx', 0), ry: num(e, 'ry', 0) };
    case 'arc': {
      const r = num(e, 'r') ?? num(e, 'rx', 0);
      const ry = num(e, 'ry');
      const closure = attr(e, 'closure');
      return {
        ...style,
        kind: 'arc',
        cx: num(e, 'cx', 0) + dx,
        cy: num(e, 'cy', 0) + dy,
        r,
        ...(ry !== undefined && ry !== r ? { ry } : {}),
        start: num(e, 'start', 0),
        end: num(e, 'end', 360),
        ...(closure === 'sector' || closure === 'segment' ? { closure } : {}),
      };
    }
    case 'text': {
      const halign = attr(e, 'halign');
      const valign = attr(e, 'valign');
      const rotation = num(e, 'rotation');
      return {
        ...style,
        kind: 'text',
        x: num(e, 'x1', 0) + dx,
        y: num(e, 'y1', 0) + dy,
        text: textOf(e),
        size: num(e, 'height', 10),
        ...(halign === 'left' || halign === 'center' || halign === 'right' ? { align: halign } : {}),
        ...(valign === 'top' || valign === 'middle' || valign === 'bottom' ? { valign } : {}),
        ...(rotation ? { rotation } : {}),
      };
    }
    case 'image':
      return { ...style, kind: 'image', x: num(e, 'x1', 0) + dx, y: num(e, 'y1', 0) + dy, w: num(e, 'width', 0), h: num(e, 'height', 0), src: attr(e, 'src') ?? '' };
    case 'dimension': {
      // Cota (5.13, formato próprio): `<dimension mode points text unit show-unit decimals factor size>`.
      const mode = attr(e, 'mode');
      if (mode !== 'horizontal' && mode !== 'vertical' && mode !== 'aligned' && mode !== 'angle' && mode !== 'flag') return undefined;
      const points = (attr(e, 'points') ?? '')
        .trim()
        .split(/[\s,]+/)
        .filter(Boolean)
        .map(Number)
        .map((v, i) => v + (i % 2 ? dy : dx));
      if (points.length !== (mode === 'angle' ? 8 : 6) || points.some((v) => !Number.isFinite(v))) return undefined;
      const text = attr(e, 'text');
      const unit = attr(e, 'unit');
      const decimals = num(e, 'decimals');
      const factor = num(e, 'factor');
      const size = num(e, 'height');
      const font = attr(e, 'font');
      return {
        ...style,
        kind: 'dimension',
        mode,
        points,
        ...(text !== undefined ? { text } : {}),
        ...(unit ? { unit } : {}),
        ...(attr(e, 'show-unit') === 'true' ? { showUnit: true } : {}),
        ...(decimals !== undefined ? { decimals } : {}),
        ...(factor !== undefined && factor > 0 ? { factor } : {}),
        ...(size !== undefined && size > 0 ? { size } : {}),
        ...(font ? { font } : {}),
      };
    }
    default:
      return undefined;
  }
}

const CONNECTOR_TYPES: readonly ConnectorType[] = [
  'pneumatic',
  'hydraulic',
  'electric',
  'digital',
  'mechanical',
  'rotational',
  'grafcet',
  'electric-label',
  'mechanical-label',
  'prop-electric-label',
  'rotational-label',
];

/** Sentido de saída do conector: para a borda mais próxima do símbolo. */
function edgeOf(x: number, y: number, width: number, height: number): Direction {
  const d: [Direction, number][] = [
    ['w', x],
    ['e', width - x],
    ['n', y],
    ['s', height - y],
  ];
  return d.reduce((a, b) => (b[1] < a[1] ? b : a))[0];
}

/** Símbolo de `symbol-graphics` (ou de um elemento gráfico), parado na posição de repouso. */
export function symbolFromXml(e: XmlLike): SymbolDef {
  const width = num(e, 'width', 0);
  const height = num(e, 'height', 0);
  const layers: SymbolLayer[] = [];
  const connectors: SymbolConnector[] = [];
  for (const l of elements(e)) {
    if (l.name !== 'symbol-layer' || attr(l, 'visible') === 'false') continue;
    const dx = num(l, 'ref-x', 0);
    const dy = num(l, 'ref-y', 0);
    const shapes: Shape[] = [];
    for (const c of elements(l)) {
      if (c.name === 'connector') {
        const type = attr(c, 'type') as ConnectorType | undefined;
        const x = num(c, 'cx', 0) + dx;
        const y = num(c, 'cy', 0) + dy;
        const designation = attr(c, 'designation');
        connectors.push({
          name: attr(c, 'ident') ?? String(connectors.length + 1),
          type: type && CONNECTOR_TYPES.includes(type) ? type : 'electric',
          x,
          y,
          dir: edgeOf(x, y, width, height),
          ...(designation ? { designation } : {}),
        });
        continue;
      }
      const s = shapeFromXml(c, dx, dy);
      if (s) shapes.push(s);
    }
    layers.push({ id: attr(l, 'ident') ?? `Layer${layers.length + 1}`, shapes });
  }
  return markDesignations({ width, height, layers, connectors, displays: [], rest: {} });
}

const fmt = (v: number): string => String(Math.round(v * 1000) / 1000);

function styleAttrs(s: Style): [string, string][] {
  const out: [string, string][] = [];
  if (s.color) out.push(['color', cssToArgb(s.color)]);
  if (s.fill && s.fill !== 'stroke') out.push(['fill-color', cssToArgb(s.fill)]);
  if (s.width !== undefined && s.width !== 1) out.push(['pen-width', fmt(s.width)]);
  if (s.dash) out.push(['style', s.dash]);
  if (s.hatch?.length && s.hatchFollow) out.push(['hatch-follow', 'true']);
  return out;
}

function capAttrs(s: { start?: Cap; end?: Cap }): [string, string][] {
  const out: [string, string][] = [];
  if (s.start) out.push(['start-cap', CAP_OUT[s.start]]);
  if (s.end) out.push(['end-cap', CAP_OUT[s.end]]);
  return out;
}

/** Elemento gráfico de uma camada (19.4). */
export function shapeToXml(s: Shape): XmlLike {
  const el = (name: string, attrs: [string, string][], children: XmlLike['children'] = []): XmlLike => ({ name, attrs: [...attrs, ...styleAttrs(s)], children: [...children, ...hatchXml(s)] });
  switch (s.kind) {
    case 'line':
      return el('line', [['x1', fmt(s.x1)], ['y1', fmt(s.y1)], ['x2', fmt(s.x2)], ['y2', fmt(s.y2)], ...capAttrs(s)]);
    case 'polyline': {
      const pts: string[] = [];
      for (let i = 0; i + 1 < s.points.length; i += 2) pts.push(`${fmt(s.points[i] as number)},${fmt(s.points[i + 1] as number)}`);
      return el('polyline', [['points', pts.join(' ')], ...(s.closed && !s.fill ? ([['closed', 'true']] as [string, string][]) : []), ...(s.closed ? [] : capAttrs(s))]);
    }
    case 'rect':
      return el('rect', [['x1', fmt(s.x)], ['y1', fmt(s.y)], ['width', fmt(s.w)], ['height', fmt(s.h)]]);
    case 'circle':
      return el('circle', [['cx', fmt(s.cx)], ['cy', fmt(s.cy)], ['r', fmt(s.r)]]);
    case 'ellipse':
      return el('ellipse', [['cx', fmt(s.cx)], ['cy', fmt(s.cy)], ['rx', fmt(s.rx)], ['ry', fmt(s.ry)]]);
    case 'arc':
      return el('arc', [
        ['cx', fmt(s.cx)],
        ['cy', fmt(s.cy)],
        ...((s.ry === undefined
          ? [['r', fmt(s.r)]]
          : [
              ['rx', fmt(s.r)],
              ['ry', fmt(s.ry)],
            ]) as [string, string][]),
        ['start', fmt(s.start)],
        ['end', fmt(s.end)],
        ...(s.closure ? ([['closure', s.closure]] as [string, string][]) : []),
      ]);
    case 'text':
      return el(
        'text',
        [
          ['x1', fmt(s.x)],
          ['y1', fmt(s.y)],
          ['height', fmt(s.size)],
          ...(s.align ? ([['halign', s.align]] as [string, string][]) : []),
          ...(s.valign ? ([['valign', s.valign]] as [string, string][]) : []),
          ...(s.rotation ? ([['rotation', fmt(s.rotation)]] as [string, string][]) : []),
        ],
        s.text ? [{ text: s.text }] : [],
      );
    case 'image':
      return el('image', [['x1', fmt(s.x)], ['y1', fmt(s.y)], ['width', fmt(s.w)], ['height', fmt(s.h)], ['src', s.src]]);
    case 'dimension': {
      const pts: string[] = [];
      for (let i = 0; i + 1 < s.points.length; i += 2) pts.push(`${fmt(s.points[i] as number)},${fmt(s.points[i + 1] as number)}`);
      const a: [string, string][] = [
        ['mode', s.mode],
        ['points', pts.join(' ')],
      ];
      if (s.text !== undefined) a.push(['text', s.text]);
      if (s.unit) a.push(['unit', s.unit]);
      if (s.showUnit) a.push(['show-unit', 'true']);
      if (s.decimals !== undefined) a.push(['decimals', fmt(s.decimals)]);
      if (s.factor !== undefined) a.push(['factor', fmt(s.factor)]);
      if (s.size !== undefined) a.push(['height', fmt(s.size)]);
      if (s.font) a.push(['font', s.font]);
      return el('dimension', a);
    }
  }
}

/** Símbolo de um elemento gráfico: uma camada fixa com os elementos dados. */
export function graphicSymbolXml(width: number, height: number, shapes: readonly Shape[]): XmlLike {
  return {
    name: 'symbol',
    attrs: [
      ['width', fmt(width)],
      ['height', fmt(height)],
    ],
    children: [{ name: 'symbol-layer', attrs: [['ident', 'StaticLayer']], children: shapes.map(shapeToXml) }],
  };
}
