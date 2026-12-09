/**
 * Construtor de símbolos: acumula camadas, elementos, conectores e
 * mostradores. Medidas em unidades de desenho (use múltiplos de `M`).
 */
import type {
  Cap,
  Condition,
  ConnectorType,
  Direction,
  Shape,
  Style,
  SymbolConnector,
  SymbolDef,
  SymbolLayer,
  ValueDisplay,
} from './types.ts';

/** Camada fixa, sempre visível. */
export const STATIC = 'StaticLayer';

export type LayerOptions = Omit<SymbolLayer, 'id' | 'shapes'>;

export interface TextOptions extends Style {
  align?: 'left' | 'center' | 'right';
  valign?: 'top' | 'middle' | 'bottom';
  bold?: boolean;
  rotation?: number;
}

export class Sym {
  width: number;
  height: number;
  readonly layers: SymbolLayer[] = [];
  readonly connectors: SymbolConnector[] = [];
  readonly displays: ValueDisplay[] = [];
  readonly rest: Record<string, number> = {};
  #cur: SymbolLayer;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.#cur = { id: STATIC, shapes: [] };
    this.layers.push(this.#cur);
  }

  /** Cria uma camada e passa a desenhar nela. */
  layer(id: string, options: LayerOptions = {}): this {
    if (this.layers.some((l) => l.id === id)) throw new Error(`camada repetida: ${id}`);
    this.#cur = { id, shapes: [], ...options };
    this.layers.push(this.#cur);
    return this;
  }

  /** Volta a desenhar numa camada existente. */
  on(id: string): this {
    const l = this.layers.find((x) => x.id === id);
    if (!l) throw new Error(`camada inexistente: ${id}`);
    this.#cur = l;
    return this;
  }

  get current(): string {
    return this.#cur.id;
  }

  /** Camada que só aparece quando a condição vale. */
  when(id: string, condition: Condition, options: LayerOptions = {}): this {
    return this.layer(id, { ...options, when: condition });
  }

  add(shape: Shape): this {
    this.#cur.shapes.push(shape);
    return this;
  }

  line(x1: number, y1: number, x2: number, y2: number, style: Style & { start?: Cap; end?: Cap } = {}): this {
    return this.add({ kind: 'line', x1, y1, x2, y2, ...style });
  }

  /** Linha aberta por vários pontos: x0, y0, x1, y1... */
  path(points: number[], style: Style & { start?: Cap; end?: Cap } = {}): this {
    return this.add({ kind: 'polyline', points, ...style });
  }

  /** Polígono fechado. */
  poly(points: number[], style: Style = {}): this {
    return this.add({ kind: 'polyline', points, closed: true, ...style });
  }

  rect(x: number, y: number, w: number, h: number, style: Style = {}): this {
    return this.add({ kind: 'rect', x, y, w, h, ...style });
  }

  circle(cx: number, cy: number, r: number, style: Style = {}): this {
    return this.add({ kind: 'circle', cx, cy, r, ...style });
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, style: Style = {}): this {
    return this.add({ kind: 'ellipse', cx, cy, rx, ry, ...style });
  }

  /** Arco em graus, anti-horário com y para cima (0° = direita, 90° = acima). */
  arc(cx: number, cy: number, r: number, start: number, end: number, style: Style = {}): this {
    return this.add({ kind: 'arc', cx, cy, r, start, end, ...style });
  }

  text(x: number, y: number, text: string, size: number, options: TextOptions = {}): this {
    return this.add({ kind: 'text', x, y, text, size, align: 'center', valign: 'middle', ...options });
  }

  /**
   * Conector que recebe linha, na ponta (x, y), saindo no sentido `dir`.
   * Fica na camada atual se ela se move, senão é fixo.
   */
  pin(name: string, type: ConnectorType, x: number, y: number, dir: Direction, designation?: string): this {
    const c: SymbolConnector = { name, type, x, y, dir };
    if (designation !== undefined) c.designation = designation;
    if (this.#cur.id !== STATIC) c.layer = this.#cur.id;
    this.connectors.push(c);
    return this;
  }

  /** Conector acoplado por rótulo (10.1), no ponto em que o rótulo aparece. */
  label(name: string, type: ConnectorType, x: number, y: number, dir: Direction = 'n'): this {
    return this.pin(name, type, x, y, dir);
  }

  display(d: ValueDisplay): this {
    this.displays.push(d);
    return this;
  }

  /** Valor de uma variável de animação fora da simulação. */
  restValue(v: string, value: number): this {
    this.rest[v] = value;
    return this;
  }

  done(): SymbolDef {
    return markDesignations({
      width: this.width,
      height: this.height,
      layers: this.layers.filter((l) => l.shapes.length > 0 || l.id === STATIC),
      connectors: this.connectors,
      displays: this.displays,
      rest: this.rest,
    });
  }
}

/**
 * Marca como designação de conector (5.6) cada texto do símbolo igual à
 * designação de um dos conectores dele, para que a opção de exibir as
 * designações internas os esconda sem mexer no resto do desenho.
 */
export function markDesignations(def: SymbolDef): SymbolDef {
  const names = new Set(def.connectors.flatMap((c) => (c.designation ? [c.designation] : [])));
  if (!names.size) return def;
  for (const layer of def.layers) {
    layer.shapes = layer.shapes.map((s) => (s.kind === 'text' && !s.role && names.has(s.text) ? { ...s, role: 'designation' } : s));
  }
  return def;
}

/** Atalho para condições de igualdade. */
export const is = (v: string, value: number): Condition => ({ v, op: '=', value });
export const above = (v: string, value: number): Condition => ({ v, op: '>', value });
export const below = (v: string, value: number): Condition => ({ v, op: '<', value });
export const not = (c: Condition): Condition => negate(c);

function negate(c: Condition): Condition {
  if ('and' in c) return { or: c.and.map(negate) };
  if ('or' in c) return { and: c.or.map(negate) };
  const inv = { '=': '!=', '!=': '=', '<': '>=', '<=': '>', '>': '<=', '>=': '<' } as const;
  return { v: c.v, op: inv[c.op], value: c.value };
}

/** Lê um parâmetro booleano gravado como texto. */
export function flag(params: Readonly<Record<string, string>>, name: string, fallback: boolean): boolean {
  const v = params[name];
  if (v === undefined || v === '') return fallback;
  return v.toLowerCase() === 'true' || v === '1';
}

/** Lê um parâmetro numérico gravado como texto. */
export function num(params: Readonly<Record<string, string>>, name: string, fallback: number): number {
  const v = Number(params[name]);
  return Number.isFinite(v) && params[name] !== '' && params[name] !== undefined ? v : fallback;
}
