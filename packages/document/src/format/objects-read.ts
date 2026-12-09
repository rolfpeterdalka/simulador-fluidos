/**
 * Leitura de `circuit-objects` (19.3). Cada tipo de objeto tem a sua função;
 * um elemento desconhecido vira RawObject e volta igual na gravação.
 */
import type {
  CircuitObject,
  ComponentObject,
  ConnectObject,
  ConstValue,
  DiagramObject,
  DiagramTrace,
  DocumentationData,
  GroupObject,
  InstrumentObject,
  InstrumentQuantity,
  JunctionObject,
  LineLook,
  LineObject,
  LoadWarning,
  ModelData,
  ParamValue,
  Placement,
  TextBoxObject,
  UserAttribute,
} from '../model/types.ts';
import { elements, isElement, type XmlElement } from '../xml/tree.ts';
import { AttrReader, setDefined } from './attrs.ts';
import { parsePoints } from './values.ts';

export interface ReadContext {
  warnings: LoadWarning[];
  /** Diz se uma classe (`object-ref`) existe no catálogo. */
  isKnownClass?: (classId: string) => boolean;
}

export const BOUNDS_ATTRS = ['ident', 'x1', 'y1', 'width', 'height'] as const;
export const PLACEMENT_ATTRS = ['layer-ref', 'rotation', 'scale-x', 'scale-y', 'z-location', 'style'] as const;
export const COMPONENT_ATTRS = [
  ...BOUNDS_ATTRS,
  'object-ref',
  'symbol-ref',
  ...PLACEMENT_ATTRS,
  'parts-list',
  'fs4-name',
  'logo-box-ref',
] as const;
export const TEXT_BOX_ATTRS = [
  ...BOUNDS_ATTRS,
  ...PLACEMENT_ATTRS,
  'value',
  'is-link',
  'link-refs',
  'multi-link-refs',
  'visible',
] as const;
export const CONNECT_ATTRS = ['ident', 'con1', 'con2', 'line-ref', 'points', 'tube-list', 'color', 'pen-width', 'style', 'start-cap', 'end-cap', 'straight', 'layer-ref', 'bridge', 'bridge-level'] as const;
export const JUNCTION_ATTRS = ['ident', 'x1', 'y1', 'domain'] as const;
export const INSTRUMENT_ATTRS = ['ident', 'x1', 'y1', 'quantity', 'red', 'black', 'description', 'show-description', 'show-symbol', 'show-unit', 'layer-ref'] as const;
const INSTRUMENT_QUANTITIES: readonly string[] = ['voltage', 'current', 'pressure', 'pressureDifference', 'flow'];
export const DIAGRAM_ATTRS = [...BOUNDS_ATTRS, 'start', 'end', 'auto-fit', 'auto-scroll', 'window', 'columns', 'log-file', 'log-step', 'color', 'fill', 'layer-ref'] as const;
export const TRACE_ATTRS = ['object', 'output', 'color', 'style', 'width', 'hidden'] as const;

export function readObjects(parent: XmlElement, ctx: ReadContext): CircuitObject[] {
  const out: CircuitObject[] = [];
  for (const child of parent.children) if (isElement(child)) out.push(readObject(child, ctx));
  return out;
}

export function readObject(e: XmlElement, ctx: ReadContext): CircuitObject {
  switch (e.name) {
    case 'component':
      return readComponent(e, ctx);
    case 'group':
      return readGroup(e, ctx);
    case 'text-box':
      return readTextBox(e);
    case 'line':
      return readLine(e, ctx);
    case 'connect':
      return readConnect(e);
    case 'junction':
      return readJunction(e);
    case 'virtual-instrument':
      return readInstrument(e);
    case 'state-diagram':
      return readDiagram(e);
    default:
      return { kind: 'raw', element: e };
  }
}

function readPlacement(a: AttrReader, t: Placement): void {
  setDefined(t, 'layerRef', a.str('layer-ref'));
  setDefined(t, 'rotation', a.optNum('rotation'));
  setDefined(t, 'scaleX', a.optNum('scale-x'));
  setDefined(t, 'scaleY', a.optNum('scale-y'));
  setDefined(t, 'zLocation', a.optNum('z-location'));
  setDefined(t, 'style', a.str('style'));
}

function readComponent(e: XmlElement, ctx: ReadContext): ComponentObject {
  const a = new AttrReader(e, COMPONENT_ATTRS);
  const c: ComponentObject = {
    kind: 'component',
    ident: a.str('ident') ?? '',
    x1: a.num('x1'),
    y1: a.num('y1'),
    width: a.num('width'),
    height: a.num('height'),
    ...readModelData(e),
    extra: [],
  };
  setDefined(c, 'objectRef', a.str('object-ref'));
  setDefined(c, 'symbolRef', a.str('symbol-ref'));
  readPlacement(a, c);
  setDefined(c, 'partsList', a.optBool('parts-list'));
  setDefined(c, 'fs4Name', a.str('fs4-name'));
  setDefined(c, 'logoBoxRef', a.str('logo-box-ref'));
  c.extra = a.extra();
  // Elemento gráfico (D98): o símbolo embutido de um componente sem classe.
  const graphic = c.objectRef ? undefined : c.extraChildren.find((x) => x.name === 'symbol');
  if (graphic) {
    c.graphic = graphic;
    c.extraChildren = c.extraChildren.filter((x) => x !== graphic);
  }
  if (c.objectRef && ctx.isKnownClass && !ctx.isKnownClass(c.objectRef)) {
    ctx.warnings.push({
      kind: 'unknown-class',
      objectIdent: c.ident,
      message: `classe desconhecida ${c.objectRef}: o símbolo fica sem modelo e os dados são preservados`,
    });
  }
  return c;
}

/** Elementos de documentação de um objeto macro (D97), lidos como os dos componentes. */
const MACRO_DOC = new Set(['dki-data', 'classification-data', 'user-data']);

function readGroup(e: XmlElement, ctx: ReadContext): GroupObject {
  const a = new AttrReader(e, [...BOUNDS_ATTRS, ...PLACEMENT_ATTRS, 'macro', 'parts-list']);
  const macro = a.optBool('macro') === true;
  const docs = macro ? elements(e).filter((c) => MACRO_DOC.has(c.name)) : [];
  // Referência cruzada (6.4, D143): elemento próprio, fora dos objetos do grupo.
  const xref = elements(e).find((c) => c.name === 'cross-reference');
  const g: GroupObject = {
    kind: 'group',
    ident: a.str('ident') ?? '',
    x1: a.num('x1'),
    y1: a.num('y1'),
    width: a.num('width'),
    height: a.num('height'),
    children: readObjects({ ...e, children: e.children.filter((c) => !docs.includes(c as XmlElement) && c !== xref) }, ctx),
    extra: [],
  };
  readPlacement(a, g);
  if (xref) {
    const x = new AttrReader(xref, ['label', 'target']);
    const target = x.str('target');
    g.crossRef = { label: x.str('label') ?? '', ...(target ? { target } : {}) };
  }
  if (macro) {
    g.macro = true;
    setDefined(g, 'partsList', a.optBool('parts-list'));
    const m = readModelData({ ...e, children: docs });
    setDefined(g, 'dki', m.dki);
    setDefined(g, 'classificationType', m.classificationType);
    g.userData = m.userData;
    setDefined(g, 'userDataExtra', m.userDataExtra);
  }
  g.extra = a.extra();
  return g;
}

function readTextBox(e: XmlElement): TextBoxObject {
  const a = new AttrReader(e, TEXT_BOX_ATTRS);
  const t: TextBoxObject = {
    kind: 'text-box',
    ident: a.str('ident') ?? '',
    x1: a.num('x1'),
    y1: a.num('y1'),
    width: a.num('width'),
    height: a.num('height'),
    content: e.children,
    extra: [],
  };
  readPlacement(a, t);
  setDefined(t, 'value', a.str('value'));
  setDefined(t, 'isLink', a.optBool('is-link'));
  setDefined(t, 'linkRefs', a.str('link-refs'));
  setDefined(t, 'multiLinkRefs', a.str('multi-link-refs'));
  setDefined(t, 'visible', a.optBool('visible'));
  t.extra = a.extra();
  return t;
}

function readLine(e: XmlElement, ctx: ReadContext): LineObject {
  const a = new AttrReader(e, ['ident', 'object-ref']);
  const l: LineObject = { kind: 'line', ident: a.str('ident') ?? '', ...readModelData(e), extra: a.extra() };
  setDefined(l, 'objectRef', a.str('object-ref'));
  if (l.objectRef && ctx.isKnownClass && !ctx.isKnownClass(l.objectRef)) {
    ctx.warnings.push({
      kind: 'unknown-class',
      objectIdent: l.ident,
      message: `modelo de linha desconhecido ${l.objectRef}: a linha é tratada como ideal`,
    });
  }
  return l;
}

function readConnect(e: XmlElement): ConnectObject {
  const a = new AttrReader(e, CONNECT_ATTRS);
  const c: ConnectObject = {
    kind: 'connect',
    con1: a.str('con1') ?? '',
    con2: a.str('con2') ?? '',
    points: parsePoints(a.str('points')),
    extra: [],
  };
  setDefined(c, 'ident', a.str('ident'));
  setDefined(c, 'lineRef', a.str('line-ref'));
  setDefined(c, 'layerRef', a.str('layer-ref'));
  setDefined(c, 'tubeList', a.optBool('tube-list'));
  const look: LineLook = {};
  setDefined(look, 'color', a.str('color'));
  setDefined(look, 'width', a.optNum('pen-width'));
  const dash = a.str('style');
  if (dash === 'dash' || dash === 'dot' || dash === 'dashdot') look.dash = dash;
  setDefined(look, 'startCap', a.str('start-cap'));
  setDefined(look, 'endCap', a.str('end-cap'));
  if (a.optBool('straight')) look.straight = true;
  if (Object.keys(look).length) c.look = look;
  const bridge = a.str('bridge');
  if (bridge === 'bridge' || bridge === 'plug' || bridge === 'wire') {
    c.bridge = { kind: bridge };
    setDefined(c.bridge, 'level', a.optNum('bridge-level'));
  }
  c.extra = a.extra();
  const kids = elements(e);
  if (kids.length) c.extraChildren = kids;
  return c;
}

function readJunction(e: XmlElement): JunctionObject {
  const a = new AttrReader(e, JUNCTION_ATTRS);
  const j: JunctionObject = { kind: 'junction', ident: a.str('ident') ?? '', x1: a.num('x1'), y1: a.num('y1'), extra: [] };
  setDefined(j, 'domain', a.str('domain'));
  j.extra = a.extra();
  const kids = elements(e);
  if (kids.length) j.extraChildren = kids;
  return j;
}

function readInstrument(e: XmlElement): CircuitObject {
  const a = new AttrReader(e, INSTRUMENT_ATTRS);
  const quantity = a.str('quantity');
  // Grandeza desconhecida (de uma versão mais nova): o elemento volta igual.
  if (quantity !== undefined && !INSTRUMENT_QUANTITIES.includes(quantity)) return { kind: 'raw', element: e };
  const i: InstrumentObject = { kind: 'instrument', ident: a.str('ident') ?? '', x1: a.num('x1'), y1: a.num('y1'), extra: [] };
  setDefined(i, 'quantity', quantity as InstrumentQuantity | undefined);
  setDefined(i, 'red', a.str('red'));
  setDefined(i, 'black', a.str('black'));
  setDefined(i, 'description', a.str('description'));
  setDefined(i, 'showDescription', a.optBool('show-description'));
  setDefined(i, 'showSymbol', a.optBool('show-symbol'));
  setDefined(i, 'showUnit', a.optBool('show-unit'));
  setDefined(i, 'layerRef', a.str('layer-ref'));
  i.extra = a.extra();
  const kids = elements(e);
  if (kids.length) i.extraChildren = kids;
  return i;
}

function readDiagram(e: XmlElement): DiagramObject {
  const a = new AttrReader(e, DIAGRAM_ATTRS);
  const d: DiagramObject = { kind: 'diagram', ident: a.str('ident') ?? '', x1: a.num('x1'), y1: a.num('y1'), width: a.num('width'), height: a.num('height'), traces: [], extra: [] };
  setDefined(d, 'start', a.optNum('start'));
  setDefined(d, 'end', a.optNum('end'));
  setDefined(d, 'autoFit', a.optBool('auto-fit'));
  setDefined(d, 'autoScroll', a.optBool('auto-scroll'));
  setDefined(d, 'window', a.optNum('window'));
  setDefined(d, 'columns', a.str('columns'));
  setDefined(d, 'logFile', a.str('log-file'));
  setDefined(d, 'logStep', a.optNum('log-step'));
  setDefined(d, 'color', a.str('color'));
  setDefined(d, 'fill', a.str('fill'));
  setDefined(d, 'layerRef', a.str('layer-ref'));
  d.extra = a.extra();
  const rest: XmlElement[] = [];
  for (const k of elements(e)) {
    if (k.name !== 'trace') {
      rest.push(k);
      continue;
    }
    const t = new AttrReader(k, TRACE_ATTRS);
    const style = t.str('style');
    const trace: DiagramTrace = { object: t.str('object') ?? '', output: t.str('output') ?? '' };
    setDefined(trace, 'color', t.str('color'));
    if (style === 'solid' || style === 'dash' || style === 'dot') trace.style = style;
    setDefined(trace, 'width', t.optNum('width'));
    if (t.optBool('hidden')) trace.hidden = true;
    const extra = t.extra();
    if (extra.length) trace.extra = extra;
    d.traces.push(trace);
  }
  if (rest.length) d.extraChildren = rest;
  return d;
}

export function readParam(e: XmlElement): ParamValue {
  const a = new AttrReader(e, ['ident', 'value']);
  const p: ParamValue = { ident: a.str('ident') ?? '', value: a.str('value') ?? '' };
  const extra = a.extra();
  if (extra.length) p.extra = extra;
  return p;
}

export function readConst(e: XmlElement): ConstValue {
  const a = new AttrReader(e, ['ident', 'value', 'unit']);
  const c: ConstValue = { ident: a.str('ident') ?? '', value: a.str('value') ?? '', unit: a.str('unit') ?? '' };
  const extra = a.extra();
  if (extra.length) c.extra = extra;
  return c;
}

/** Filhos comuns de `<component>` e `<line>`. */
export function readModelData(e: XmlElement): ModelData {
  const m: ModelData = {
    parameters: [],
    consts: [],
    outputs: [],
    connectors: [],
    states: [],
    userData: [],
    extraChildren: [],
  };
  for (const c of elements(e)) {
    switch (c.name) {
      case 'parameter':
        m.parameters.push(readParam(c));
        break;
      case 'const':
        m.consts.push(readConst(c));
        break;
      case 'state':
        m.states.push(readParam(c));
        break;
      case 'output': {
        const a = new AttrReader(c, ['ident', 'unit']);
        const extra = a.extra();
        m.outputs.push({ ident: a.str('ident') ?? '', unit: a.str('unit') ?? '', ...(extra.length ? { extra } : {}) });
        break;
      }
      case 'connector': {
        const a = new AttrReader(c, ['ident', 'con-ref', 'designation', 'show-designation', 'termination', 'termination-angle', 'show-values', 'label', 'label-dx', 'label-dy', 'label-frame', 'label-link']);
        const designation = a.str('designation');
        const show = a.optBool('show-designation');
        const term = a.str('termination');
        const termination = term === 'silencer' || term === 'plug' ? term : undefined;
        const angle = a.optNum('termination-angle');
        const values = a.str('show-values')?.split(/\s+/).filter(Boolean);
        const label = a.str('label');
        const dx = a.optNum('label-dx');
        const dy = a.optNum('label-dy');
        const frame = a.optBool('label-frame');
        const link = a.str('label-link');
        const extra = a.extra();
        if (term !== undefined && !termination) extra.push(['termination', term]);
        m.connectors.push({
          ident: a.str('ident') ?? '',
          conRef: a.str('con-ref') ?? '',
          ...(designation !== undefined ? { designation } : {}),
          ...(show !== undefined ? { showDesignation: show } : {}),
          ...(termination ? { termination } : {}),
          ...(angle !== undefined ? { terminationAngle: angle } : {}),
          ...(values?.length ? { showValues: values } : {}),
          ...(label ? { label } : {}),
          ...(dx !== undefined ? { labelDx: dx } : {}),
          ...(dy !== undefined ? { labelDy: dy } : {}),
          ...(frame !== undefined ? { labelFrame: frame } : {}),
          ...(link ? { labelLink: link } : {}),
          ...(extra.length ? { extra } : {}),
        });
        break;
      }
      case 'user-data':
        if (m.userData.length || m.userDataExtra) m.extraChildren.push(c);
        else readUserData(c, m);
        break;
      case 'dki-data':
        if (m.dki) m.extraChildren.push(c);
        else m.dki = readDki(c);
        break;
      case 'classification-data': {
        const type = simpleClassification(c);
        if (type !== undefined && m.classificationType === undefined) m.classificationType = type;
        else m.extraChildren.push(c);
        break;
      }
      default:
        m.extraChildren.push(c);
    }
  }
  return m;
}

function readUserData(e: XmlElement, m: ModelData): void {
  const children: XmlElement[] = [];
  for (const c of elements(e)) {
    if (c.name !== 'attribute') {
      children.push(c);
      continue;
    }
    const a = new AttrReader(c, ['user-ident', 'name', 'value']);
    const u: UserAttribute = { name: a.str('name') ?? '', value: a.str('value') ?? '' };
    setDefined(u, 'userIdent', a.str('user-ident'));
    const extra = a.extra();
    if (extra.length) u.extra = extra;
    m.userData.push(u);
  }
  if (e.attrs.length || children.length) m.userDataExtra = { attrs: e.attrs, children };
}

function readDki(e: XmlElement): DocumentationData {
  const d: DocumentationData = {};
  const extraChildren: XmlElement[] = [];
  for (const c of elements(e)) {
    if (c.name === 'designation' && !d.designation) {
      const a = new AttrReader(c, ['value', 'display-ref', 'auto-designation']);
      const des: NonNullable<DocumentationData['designation']> = { value: a.str('value') ?? '' };
      setDefined(des, 'displayRef', a.str('display-ref'));
      setDefined(des, 'auto', a.optBool('auto-designation'));
      const extra = a.extra();
      if (extra.length) des.extra = extra;
      d.designation = des;
    } else if (c.name === 'description' && d.description === undefined) {
      const a = new AttrReader(c, ['value']);
      d.description = a.str('value') ?? '';
      const extra = a.extra();
      if (extra.length) d.descriptionExtra = extra;
    } else {
      extraChildren.push(c);
    }
  }
  if (e.attrs.length) d.extraAttrs = e.attrs;
  if (extraChildren.length) d.extraChildren = extraChildren;
  return d;
}

function simpleClassification(e: XmlElement): string | undefined {
  if (e.attrs.length || e.children.length !== 1) return undefined;
  const t = e.children[0];
  if (!t || !isElement(t) || t.name !== 'type' || t.children.length) return undefined;
  if (t.attrs.length !== 1 || t.attrs[0]?.[0] !== 'value') return undefined;
  return t.attrs[0][1];
}
