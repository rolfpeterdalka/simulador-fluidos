/**
 * Cena de uma página: o que se desenha e onde, derivada do documento. Os
 * objetos do documento são imutáveis (Immer): a cena guarda o resultado de
 * cada um pela identidade do objeto e só refaz o que mudou.
 *
 * Extremidades (D89): "O5.A" é o conector A do componente O5 e "J3.1" a
 * derivação J3. Na cena, um nome repetido no símbolo ganha "#n" a partir da
 * segunda vez ("O5.A#2"); o arquivo guarda só o nome, e a cena escolhe a
 * ocorrência que casa com o traçado da linha.
 */
import { type Domain, getClass, modelClassOf } from '@sf/catalog';
import { DISTANCE_RULE, LABEL_TYPES } from '@sf/circuit';
import { bindingIndex, type CircuitObject, type CircuitPage, type ComponentObject, type ConnectObject, type ConnectorTermination, endpointObject, type GroupObject, identOf, type DiagramObject, type InstrumentObject, type JunctionObject, TERMINATION_CLASS, terminationClass, type TextBoxObject, type XmlElement } from '@sf/document';
import {
  connectorPoint,
  type ConnectorType,
  type Direction,
  genericSymbol,
  M,
  type Shape,
  type SymbolDef,
  type SymbolRegistry,
  WIRED,
} from '@sf/symbols';
import { apply, applyLinear, boundsOf, type Matrix, multiply, type Point, type Rect, rotate, transformRect, translate, union } from './geometry.ts';
import { followEnd, same } from './lines/polyline.ts';
import { type DiagramItem, diagramItem } from './diagrams/diagram.ts';
import { type InstrumentItem, instrumentItem } from './instruments/instrument.ts';
import { editorConfigOf } from './editor-config.ts';
import { graphicShape, xmlSymbol } from './graphics/graphic.ts';
import { placementMatrix } from './placement.ts';
import { roughMeasure, type TextMeasure } from './text/markup.ts';
import { EMPTY_SCOPE, type TextEnvironment, type TextScope, textScope } from './text/markers.ts';
import { rulerItems, type RulerItem } from './couplings/ruler.ts';
import { type SelectKind, selectKindOf } from './selection-filter.ts';
import { applyLayers, DEFAULT_LAYER, factoryLayers, type LayerDef, layerOf, type LayerTable, tableOf } from './layers.ts';
import { displayedText, translated, linkTargets, readText, type TextStyle, textSize } from './text/textbox.ts';

export interface PlacedConnector {
  /** Nome do conector no modelo, o mesmo do símbolo. */
  name: string;
  /** Nome único no componente: o nome, ou nome#n quando se repete (D89). */
  key: string;
  type: ConnectorType;
  /** Posição na página. */
  at: Point;
  /** Lado por onde a linha sai, já com a rotação do componente. */
  dir: Direction;
  /** Recebe linha (os de rótulo não recebem, 10.1). */
  wired: boolean;
  /** Identificação dada pelo usuário no diálogo do conector (5.6). */
  label?: { text: string; shown: boolean };
  /** Terminação do conector livre (5.6), com o desenho já posto na página. */
  termination?: Termination;
  /** Rótulo de ligação do conector lógico (3.5, 10.6), com a posição do texto. */
  link?: LinkLabel;
}

/** Altura do texto dos rótulos de ligação, em unidades (2,5 mm). */
export const LINK_TEXT = 10;

/** Texto do rótulo de ligação na página (10.6). */
export interface LinkLabel {
  text: string;
  /** Ponto de referência do texto: junto ao conector, do lado de fora, mais o deslocamento gravado. */
  at: Point;
  align: 'left' | 'center' | 'right';
  baseline: 'top' | 'middle' | 'bottom';
  /** Moldura própria; ausente = a opção da exibição. */
  frame?: boolean;
  /** Retângulo do texto, para o acerto do mouse. */
  bounds: Rect;
}

export interface Termination {
  kind: ConnectorTermination;
  /** Sentido do corpo da terminação, em graus (0 = direita, horário). */
  angle: number;
  symbol: SymbolDef;
  /** Unidades do símbolo da terminação para unidades da página. */
  matrix: Matrix;
}

/** Terminações aceitas por um tipo de conector (5.6): silenciador ou bujão na pneumática, bujão na hidráulica. */
export function terminationsFor(type: ConnectorType): ConnectorTermination[] {
  return Object.keys(TERMINATION_CLASS[type] ?? {}) as ConnectorTermination[];
}

/** Ângulo de uma direção em graus, horário a partir da direita (y para baixo). */
export const DIR_ANGLE: Record<Direction, number> = { e: 0, s: 90, w: 180, n: 270 };

export interface ComponentItem {
  kind: 'component';
  ident: string;
  object: ComponentObject;
  symbol: SymbolDef;
  /** Unidades do símbolo para unidades da página. */
  matrix: Matrix;
  bounds: Rect;
  connectors: readonly PlacedConnector[];
  /** Elemento gráfico (5.11, D98): o desenho, em coordenadas do símbolo. */
  graphic?: Shape;
}

export interface GroupItem {
  kind: 'group';
  ident: string;
  object: GroupObject;
  children: readonly SceneItem[];
  bounds: Rect;
}

/** Caixa de texto (5.11), com o texto exibido (o de um texto ligado já resolvido, 5.12). */
export interface TextItem {
  kind: 'text';
  ident: string;
  object: TextBoxObject;
  text: string;
  style: TextStyle;
  /** Tamanho da caixa, em unidades. */
  size: { width: number; height: number };
  /** Unidades da caixa para unidades da página. */
  matrix: Matrix;
  bounds: Rect;
}

/** Linha de uma ligação (5.2), em pontos absolutos de con1 a con2. */
export interface LineItem {
  kind: 'line';
  ident: string;
  object: ConnectObject;
  points: readonly Point[];
  bounds: Rect;
  /** Extremidades resolvidas (chaves de `Scene.ends`). */
  ends: readonly [string, string];
  type?: ConnectorType;
}

/** Derivação em T (5.3). */
export interface JunctionItem {
  kind: 'junction';
  ident: string;
  object: JunctionObject;
  at: Point;
  bounds: Rect;
  /** Ligações presas, no máximo 4. */
  lines: readonly string[];
  type?: ConnectorType;
}

export type PlacedItem = ComponentItem | GroupItem | TextItem;
export type SceneItem = PlacedItem | LineItem | JunctionItem | InstrumentItem | DiagramItem;
export type { DiagramItem, InstrumentItem };

/** Extremidade de ligação: conector com linha de um componente, ou derivação. */
export interface EndPoint {
  key: string;
  /** Ident do componente ou da derivação. */
  object: string;
  at: Point;
  dir?: Direction;
  type?: ConnectorType;
  junction: boolean;
  /** Conector com terminação: não recebe linha (5.6). */
  terminated?: boolean;
}

export interface Scene {
  /**
   * Na ordem de desenho: plano de fundo, diagramas de estados, linhas,
   * objetos da página, derivações, instrumentos virtuais.
   */
  items: readonly SceneItem[];
  byIdent: ReadonlyMap<string, SceneItem>;
  /** Envolvente de todos os objetos; ausente na página vazia. */
  bounds?: Rect;
  ends: ReadonlyMap<string, EndPoint>;
  /** Ligações presas a cada extremidade. */
  attached: ReadonlyMap<string, readonly string[]>;
  /** Componentes, também os de dentro de grupos. */
  components: ReadonlyMap<string, ComponentItem>;
  /** Textos ligados da página por objeto ligado (5.12): acompanham o objeto. */
  linked: ReadonlyMap<string, readonly string[]>;
  /** Réguas de distância (10.3): o cilindro em que cada uma está encaixada e as marcas. */
  rulers: ReadonlyMap<string, RulerItem>;
  /** Conectores ligados sem linha por estarem no mesmo ponto (o M da régua e o do cilindro). */
  coupled: ReadonlySet<string>;
  /** Camadas de desenho em vigor na página (5.10). */
  layers: LayerTable;
  /** Objetos de camadas sem "exibir": não aparecem nem se editam. */
  hidden: ReadonlySet<string>;
  /** Objetos que não se selecionam: ocultos, de camadas sem "editar" ou fora da camada ativa (com "somente a camada ativa"). */
  frozen: ReadonlySet<string>;
}

/**
 * Como as camadas valem na página (5.10): a tabela herdada (opções, projeto,
 * pastas), sobre a qual valem as camadas da própria página; a camada ativa e
 * "somente a camada ativa".
 */
export interface LayerView {
  base: readonly LayerDef[];
  active: string;
  onlyActive: boolean;
  /** Filtro de seleção ligado "antes de selecionar": só estes tipos se selecionam. */
  types?: ReadonlySet<SelectKind> | undefined;
}

export const FACTORY_LAYER_VIEW: LayerView = { base: factoryLayers(), active: DEFAULT_LAYER, onlyActive: false };

/** Máximo de linhas numa derivação (5.3). */
export const JUNCTION_MAX = 4;

export const junctionEnd = (ident: string): string => `${ident}.1`;

/** Extremidade como vai para o arquivo: sem o "#n" das ocorrências repetidas (D89). */
export const endpointName = (key: string): string => key.replace(/#\d+$/, '');

/** Parâmetros do componente como texto, para os símbolos que dependem deles (cilindro, módulo lógico). */
function paramsOf(o: ComponentObject): Record<string, string> {
  const out: Record<string, string> = {};
  for (const p of o.parameters) out[p.ident] = p.value;
  for (const c of o.consts) out[c.ident] = c.value;
  return out;
}

const DOMAIN_TYPE: Partial<Record<Domain, ConnectorType>> = {
  pneumatic: 'pneumatic',
  hydraulic: 'hydraulic',
  electric: 'electric',
  digital: 'digital',
  mechanical: 'mechanical',
  grafcet: 'grafcet',
};

/** Símbolo do componente; classes sem desenho registrado recebem o provisório. */
export function symbolFor(symbols: SymbolRegistry, o: ComponentObject, pageSymbols?: ReadonlyMap<string, XmlElement>): SymbolDef {
  if (o.graphic) return xmlSymbol(o.graphic);
  const classId = o.objectRef;
  // Símbolo só gráfico da seção symbol-graphics (19.3: componente sem object-ref).
  const own = !classId && o.symbolRef ? pageSymbols?.get(o.symbolRef) : undefined;
  if (own) return xmlSymbol(own);
  const config = editorConfigOf(o);
  // Nome próprio de classe mascarada: o símbolo é registrado pelo id do catálogo (D129).
  const model = classId ? modelClassOf(classId) : undefined;
  const sym = model ? symbols.create({ classId: model.classId, params: paramsOf(o), ...(config === undefined ? {} : { config }), ...(model.variant ? { variant: model.variant } : {}) }) : undefined;
  if (sym) return sym;
  const cls = classId ? getClass(classId) : undefined;
  const type = DOMAIN_TYPE[cls?.domains[0] ?? 'other'] ?? 'electric';
  const names = cls ? cls.connectors.map((c) => c.ident) : o.connectors.map((c) => c.ident);
  return genericSymbol(classId ?? o.ident, names.map((name) => ({ name, type })));
}

/** Chaves únicas dos conectores: o nome, ou nome#n da segunda vez em diante (D89). */
export function connectorKeys(names: readonly string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((n) => {
    const k = (seen.get(n) ?? 0) + 1;
    seen.set(n, k);
    return k === 1 ? n : `${n}#${k}`;
  });
}

const VECTOR: Record<Direction, Point> = { n: { x: 0, y: -1 }, s: { x: 0, y: 1 }, e: { x: 1, y: 0 }, w: { x: -1, y: 0 } };

function turn(m: Matrix, d: Direction): Direction {
  const v = applyLinear(m, VECTOR[d]);
  if (Math.abs(v.x) >= Math.abs(v.y)) return v.x > 0 ? 'e' : 'w';
  return v.y > 0 ? 's' : 'n';
}

const add = (a: Point, b: Point): Point => ({ x: a.x + b.x, y: a.y + b.y });

export class SceneBuilder {
  readonly #symbols: SymbolRegistry;
  readonly #grid: number;
  readonly #measure: TextMeasure;
  readonly #cache = new WeakMap<CircuitObject, PlacedItem>();
  /** Objetos da página em construção (textos ligados leem os atributos deles). */
  #objects: readonly CircuitObject[] = [];
  /** Símbolos da seção symbol-graphics por ident. */
  #pageSymbols = new Map<string, XmlElement>();
  #symbolsSource?: readonly XmlElement[];
  /** Arquivo, projeto e lugar da página (marcadores e atributos herdados, 5.12). */
  #env: TextEnvironment = {};
  #scope: TextScope = EMPTY_SCOPE;
  #layers: LayerView = FACTORY_LAYER_VIEW;
  /** Tabela em vigor, refeita quando mudam a herdada ou as camadas da página. */
  #table?: { base: readonly LayerDef[]; page: CircuitPage['layers']; table: LayerTable };
  readonly #lines = new WeakMap<ConnectObject, { key: string; item: LineItem }>();

  constructor(symbols: SymbolRegistry, grid = M, measure: TextMeasure = roughMeasure) {
    this.#symbols = symbols;
    this.#grid = grid;
    this.#measure = measure;
  }

  setEnvironment(env: TextEnvironment): void {
    this.#env = env;
  }

  setLayers(view: LayerView): void {
    this.#layers = view;
  }

  get layers(): LayerView {
    return this.#layers;
  }

  get environment(): TextEnvironment {
    return this.#env;
  }

  /** Escopo dos textos ligados da última página construída. */
  get scope(): TextScope {
    return this.#scope;
  }

  build(page: CircuitPage): Scene {
    this.#objects = page.objects;
    this.#scope = textScope(page, this.#env);
    if (page.symbols !== this.#symbolsSource) {
      this.#symbolsSource = page.symbols;
      this.#pageSymbols = new Map(page.symbols.map((s) => [s.attrs.find(([k]) => k === 'ident')?.[1] ?? '', s]));
    }
    const placed: PlacedItem[] = [];
    const connects: ConnectObject[] = [];
    const junctions: JunctionObject[] = [];
    const instruments: InstrumentObject[] = [];
    const diagrams: DiagramObject[] = [];
    for (const o of page.objects) {
      if (o.kind === 'connect') connects.push(o);
      else if (o.kind === 'junction') junctions.push(o);
      else if (o.kind === 'instrument') instruments.push(o);
      else if (o.kind === 'diagram') diagrams.push(o);
      else {
        const item = this.item(o);
        if (item) placed.push(item);
      }
    }
    const components = new Map<string, ComponentItem>();
    for (const c of componentsOf(placed)) components.set(c.ident, c);
    const linked = new Map<string, string[]>();
    for (const t of placed) if (t.kind === 'text') for (const target of linkTargets(t.object)) linked.set(target, [...(linked.get(target) ?? []), t.ident]);
    const ends = new Map<string, EndPoint>();
    for (const c of components.values()) {
      for (const k of c.connectors) {
        if (k.wired) ends.set(`${c.ident}.${k.key}`, { key: `${c.ident}.${k.key}`, object: c.ident, at: k.at, dir: k.dir, type: k.type, junction: false, ...(k.termination ? { terminated: true } : {}) });
      }
    }
    for (const j of junctions) {
      const key = junctionEnd(j.ident);
      ends.set(key, { key, object: j.ident, at: { x: j.x1, y: j.y1 }, ...(j.domain ? { type: j.domain as ConnectorType } : {}), junction: true });
    }

    const lines: LineItem[] = [];
    const attached = new Map<string, string[]>();
    for (const c of connects) {
      const line = this.#line(c, ends, components);
      if (!line) continue;
      lines.push(line);
      for (const e of line.ends) attached.set(e, [...(attached.get(e) ?? []), line.ident]);
    }

    const junctionItems = junctions.map((j): JunctionItem => {
      const key = junctionEnd(j.ident);
      const at = { x: j.x1, y: j.y1 };
      const list = attached.get(key) ?? [];
      const type = (j.domain as ConnectorType | undefined) ?? lines.find((l) => l.ends.includes(key) && l.type)?.type;
      if (type) ends.set(key, { ...(ends.get(key) as EndPoint), type });
      return { kind: 'junction', ident: j.ident, object: j, at, bounds: { x: at.x, y: at.y, w: 0, h: 0 }, lines: list, ...(type ? { type } : {}) };
    });

    // Elementos no plano de fundo (5.11) ficam atrás das linhas e dos símbolos.
    const behind = (i: PlacedItem) => i.kind === 'component' && (i.object.zLocation ?? 0) < 0;
    const items: SceneItem[] = [
      ...placed.filter(behind),
      ...diagrams.map(diagramItem),
      ...lines,
      ...placed.filter((i) => !behind(i)),
      ...junctionItems,
      ...instruments.map((o) => instrumentItem(o, ends)),
    ];
    const byIdent = new Map<string, SceneItem>();
    let bounds: Rect | undefined;
    for (const item of items) {
      byIdent.set(item.ident, item);
      bounds = union(bounds, item.bounds);
    }
    const rulers = rulerItems(components);
    const coupled = new Set<string>();
    for (const [ruler, r] of rulers) if (r.cylinder) coupled.add(`${ruler}.M`).add(`${r.cylinder}.M`);
    const layers = this.#tableFor(page);
    const { hidden, frozen } = this.#layerSets(items, layers);
    return { items, byIdent, ...(bounds ? { bounds } : {}), ends, attached, components, linked, rulers, coupled, layers, hidden, frozen };
  }

  #tableFor(page: CircuitPage): LayerTable {
    const base = this.#layers.base;
    const t = this.#table;
    if (t && t.base === base && t.page === page.layers) return t.table;
    const table = tableOf(applyLayers(base, page.layers));
    this.#table = { base, page: page.layers, table };
    return table;
  }

  /**
   * Objetos ocultos e não selecionáveis pelas camadas e pelo filtro de
   * seleção; os de dentro de um grupo seguem o grupo. A derivação não tem
   * camada: segue as linhas dela quando todas estão ocultas ou travadas.
   */
  #layerSets(items: readonly SceneItem[], table: LayerTable): { hidden: Set<string>; frozen: Set<string> } {
    const { active, onlyActive, types } = this.#layers;
    const hidden = new Set<string>();
    const locked = new Set<string>();
    const frozen = new Set<string>();
    for (const item of items) {
      if (item.kind === 'junction') continue;
      const layer = layerOf(item.object as { layerRef?: string });
      const def = table.get(layer);
      const idents = [item.ident, ...(item.kind === 'group' ? [...componentsOf([item])].map((c) => c.ident) : [])];
      if (def && !def.visible) for (const id of idents) hidden.add(id);
      if ((def && (!def.visible || !def.editable)) || (onlyActive && layer !== active)) for (const id of idents) locked.add(id);
      if (locked.has(item.ident) || (types && !types.has(selectKindOf(item)))) for (const id of idents) frozen.add(id);
    }
    for (const item of items) {
      if (item.kind !== 'junction') continue;
      const lines = item.lines.length > 0;
      if (lines && item.lines.every((l) => hidden.has(l))) hidden.add(item.ident);
      if ((lines && item.lines.every((l) => locked.has(l))) || (types && !types.has('junction'))) frozen.add(item.ident);
    }
    return { hidden, frozen };
  }

  /** Item de um componente, grupo ou caixa de texto. */
  item(o: CircuitObject): PlacedItem | undefined {
    if (o.kind === 'text-box') return this.#text(o);
    if (o.kind !== 'component' && o.kind !== 'group') return undefined;
    const cached = this.#cache.get(o);
    // O grupo guardado vale enquanto os filhos não mudam: textos ligados de dentro dele seguem o ambiente (referências cruzadas, 6.4).
    if (cached && (cached.kind !== 'group' || o.kind !== 'group' || this.#sameChildren(o, cached))) return cached;
    const made = o.kind === 'component' ? this.#component(o) : this.#group(o);
    this.#cache.set(o, made);
    return made;
  }

  #text(o: TextBoxObject): TextItem {
    const linked = o.isLink ? displayedText(o, this.#objects, this.#scope) : undefined;
    const read = readText(o);
    const shown = translated(linked ?? read.text, this.#scope.translations);
    const cached = this.#cache.get(o);
    if (cached?.kind === 'text' && cached.text === shown) return cached;
    const fit = textSize(shown, read.style, this.#measure);
    const size = { width: read.style.autoWidth ? fit.width : Math.max(o.width, 1), height: fit.height };
    const matrix = placementMatrix(size, o);
    const item: TextItem = { kind: 'text', ident: o.ident, object: o, text: shown, style: read.style, size, matrix, bounds: transformRect(matrix, { x: 0, y: 0, w: size.width, h: size.height }) };
    this.#cache.set(o, item);
    return item;
  }

  #component(o: ComponentObject): ComponentItem {
    const symbol = symbolFor(this.#symbols, o, this.#pageSymbols);
    const matrix = placementMatrix(symbol, o);
    const keys = connectorKeys(symbol.connectors.map((c) => c.name));
    const connectors = symbol.connectors.map((c, i): PlacedConnector => {
      const key = keys[i] as string;
      const at = apply(matrix, connectorPoint(symbol, c));
      const dir = turn(matrix, c.dir);
      const binding = o.connectors[bindingIndex(o.connectors, key)];
      const termination = binding?.termination ? this.#termination(binding.termination, c.type, at, binding.terminationAngle ?? DIR_ANGLE[dir]) : undefined;
      return {
        name: c.name,
        key,
        type: c.type,
        at,
        dir,
        wired: WIRED.has(c.type),
        ...(binding?.designation ? { label: { text: binding.designation, shown: !!binding.showDesignation } } : {}),
        ...(termination ? { termination } : {}),
        ...(binding?.label?.trim() && LABEL_TYPES.has(c.type) && o.objectRef !== DISTANCE_RULE ? { link: this.#link(binding.label.trim(), at, dir, binding) } : {}),
      };
    });
    const bounds = transformRect(matrix, { x: 0, y: 0, w: symbol.width, h: symbol.height });
    const graphic = graphicShape(o);
    return { kind: 'component', ident: o.ident, object: o, symbol, matrix, bounds, connectors, ...(graphic ? { graphic } : {}) };
  }

  /** Texto do rótulo de ligação: do lado de fora do conector, afastado 2 unidades, mais o deslocamento gravado. */
  #link(text: string, at: Point, dir: Direction, b: { labelDx?: number; labelDy?: number; labelFrame?: boolean }): LinkLabel {
    const size = textSize(text, { height: LINK_TEXT, font: 'Arial', halign: 'left', valign: 'top', frame: false, autoWidth: true }, this.#measure);
    const out = { n: [0, -2], s: [0, 2], e: [2, 0], w: [-2, 0] }[dir];
    const p = { x: at.x + (out[0] as number) + (b.labelDx ?? 0), y: at.y + (out[1] as number) + (b.labelDy ?? 0) };
    const align = dir === 'e' ? 'left' : dir === 'w' ? 'right' : 'center';
    const baseline = dir === 'n' ? 'bottom' : dir === 's' ? 'top' : 'middle';
    const x = align === 'left' ? p.x : align === 'right' ? p.x - size.width : p.x - size.width / 2;
    const y = baseline === 'top' ? p.y : baseline === 'bottom' ? p.y - size.height : p.y - size.height / 2;
    return { text, at: p, align, baseline, ...(b.labelFrame !== undefined ? { frame: b.labelFrame } : {}), bounds: { x, y, w: size.width, h: size.height } };
  }

  /** Desenho da terminação: o conector do símbolo dela no ponto, o corpo no sentido `angle`. */
  #termination(kind: ConnectorTermination, type: ConnectorType, at: Point, angle: number): Termination | undefined {
    const classId = terminationClass(type, kind);
    const symbol = classId ? this.#symbols.create({ classId, params: {} }) : undefined;
    const pin = symbol?.connectors[0];
    if (!symbol || !pin) return undefined;
    // O corpo fica do lado oposto à saída da linha do conector do símbolo.
    const body = DIR_ANGLE[pin.dir] + 180;
    const matrix = multiply(translate(at.x, at.y), multiply(rotate(angle - body), translate(-pin.x, -pin.y)));
    return { kind, angle, symbol, matrix };
  }

  #sameChildren(o: GroupObject, cached: GroupItem): boolean {
    const now = o.children.map((c) => this.item(c)).filter((c): c is PlacedItem => c !== undefined);
    return now.length === cached.children.length && now.every((c, i) => c === cached.children[i]);
  }

  #group(o: GroupObject): GroupItem {
    const children = o.children.map((c) => this.item(c)).filter((c): c is PlacedItem => c !== undefined);
    const bounds = children.reduce<Rect | undefined>((r, c) => union(r, c.bounds), undefined) ?? { x: o.x1, y: o.y1, w: o.width, h: o.height };
    return { kind: 'group', ident: o.ident, object: o, children, bounds };
  }

  /** Extremidades possíveis: todas as ocorrências do nome no componente, ou a chave exata. */
  #candidates(endpoint: string, ends: ReadonlyMap<string, EndPoint>, components: ReadonlyMap<string, ComponentItem>): EndPoint[] {
    const object = endpointObject(endpoint);
    const name = endpoint.slice(object.length + 1);
    const all = components.get(object)?.connectors.filter((k) => k.wired && k.name === name) ?? [];
    if (all.length > 1) return all.map((k) => ends.get(`${object}.${k.key}`) as EndPoint);
    const exact = ends.get(endpoint);
    return exact ? [exact] : [];
  }

  #line(c: ConnectObject, ends: ReadonlyMap<string, EndPoint>, components: ReadonlyMap<string, ComponentItem>): LineItem | undefined {
    const rel = c.points.length ? c.points : [{ x: 0, y: 0 }];
    const last = rel[rel.length - 1] as Point;
    const c1 = this.#candidates(c.con1, ends, components);
    const c2 = this.#candidates(c.con2, ends, components);
    let e1 = c1[0];
    let e2 = c2[0];
    if (c1.length > 1 || c2.length > 1) {
      let best = Infinity;
      for (const a of c1) {
        for (const b of c2) {
          const d = Math.hypot(a.at.x + last.x - b.at.x, a.at.y + last.y - b.at.y);
          if (d < best) [best, e1, e2] = [d, a, b];
        }
      }
    }
    if (!e1 && !e2) return undefined;
    const start = e1 ? e1.at : { x: (e2 as EndPoint).at.x - last.x, y: (e2 as EndPoint).at.y - last.y };
    const key = `${start.x},${start.y},${e2?.at.x},${e2?.at.y},${e1?.key},${e2?.key},${e1?.type ?? e2?.type}`;
    const cached = this.#lines.get(c);
    if (cached?.key === key) return cached.item;
    let points = rel.map((p) => add(start, p));
    if (!same(points[0] as Point, start)) points.unshift(start);
    if (c.look?.straight) {
      // Ligação reta (5.5): um segmento só, de ponta a ponta, sem roteamento.
      points = [start, e2 ? e2.at : (points[points.length - 1] as Point)];
    } else if (e2 && !same(points[points.length - 1] as Point, e2.at)) {
      points = points.length === 1 ? [start, { x: e2.at.x, y: start.y }, e2.at] : followEnd(points, e2.at, this.#grid);
    }
    const type = (e1 && !e1.junction ? e1.type : undefined) ?? (e2 && !e2.junction ? e2.type : undefined) ?? e1?.type ?? e2?.type;
    const item: LineItem = {
      kind: 'line',
      ident: identOf(c) as string,
      object: c,
      points,
      bounds: boundsOf(points) as Rect,
      ends: [e1?.key ?? c.con1, e2?.key ?? c.con2],
      ...(type ? { type } : {}),
    };
    this.#lines.set(c, { key, item });
    return item;
  }
}

function* componentsOf(items: readonly SceneItem[]): Generator<ComponentItem> {
  for (const i of items) {
    if (i.kind === 'component') yield i;
    else if (i.kind === 'group') yield* componentsOf(i.children);
  }
}

/** Todos os componentes da cena, também os de dentro de grupos. */
export function components(items: readonly SceneItem[]): Generator<ComponentItem> {
  return componentsOf(items);
}

/** Idents do objeto e, nos grupos, de tudo o que está dentro. */
export function withDescendants(item: SceneItem): string[] {
  return item.kind === 'group' ? [item.ident, ...item.children.flatMap(withDescendants)] : [item.ident];
}

/**
 * Os idents com o que acompanha ao mover, copiar e excluir: os textos
 * ligados a eles ou ao que têm dentro (5.12) e as réguas encaixadas nos
 * cilindros (10.3), com os textos delas.
 */
export function withLinkedTexts(scene: Scene, idents: Iterable<string>): string[] {
  const out = new Set(idents);
  const inside = new Set([...out].flatMap((id) => {
    const item = scene.byIdent.get(id);
    return item ? withDescendants(item) : [id];
  }));
  const rulers = [...scene.rulers].filter(([ruler, r]) => r.cylinder && inside.has(r.cylinder) && !inside.has(ruler)).map(([ruler]) => ruler);
  for (const x of [...inside, ...rulers]) for (const t of scene.linked.get(x) ?? []) out.add(t);
  for (const r of rulers) out.add(r);
  return [...out];
}

/** Ligações presas à extremidade. */
export function linesAt(scene: Scene, end: string): readonly string[] {
  return scene.attached.get(end) ?? [];
}

/** A extremidade aceita mais uma linha: conector livre ou derivação com menos de 4 (5.2, 5.3). */
export function acceptsLine(scene: Scene, end: EndPoint): boolean {
  return linesAt(scene, end.key).length < (end.junction ? JUNCTION_MAX : 1);
}
