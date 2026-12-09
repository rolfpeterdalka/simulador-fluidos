/** Gravação de `circuit-objects` (19.3), espelho de objects-read.ts. */
import type {
  CircuitObject,
  ComponentObject,
  ConnectObject,
  ConstValue,
  DiagramObject,
  GroupObject,
  InstrumentObject,
  JunctionObject,
  LineObject,
  ModelData,
  ParamValue,
  TextBoxObject,
} from '../model/types.ts';
import { el, type XmlElement, type XmlNode } from '../xml/tree.ts';
import { AttrWriter } from './attrs.ts';
import { formatPoints } from './values.ts';

export function writeObjects(objects: readonly CircuitObject[]): XmlElement[] {
  return objects.map(writeObject);
}

export function writeObject(o: CircuitObject): XmlElement {
  switch (o.kind) {
    case 'component':
      return writeComponent(o);
    case 'group':
      return writeGroup(o);
    case 'text-box':
      return writeTextBox(o);
    case 'line':
      return writeLine(o);
    case 'connect':
      return writeConnect(o);
    case 'junction':
      return writeJunction(o);
    case 'instrument':
      return writeInstrument(o);
    case 'diagram':
      return writeDiagram(o);
    case 'raw':
      return o.element;
  }
}

type Placed = Pick<ComponentObject, 'layerRef' | 'rotation' | 'scaleX' | 'scaleY' | 'zLocation' | 'style'>;

function placement(w: AttrWriter, o: Placed): void {
  w.str('layer-ref', o.layerRef)
    .num('rotation', o.rotation)
    .num('scale-x', o.scaleX)
    .num('scale-y', o.scaleY)
    .num('z-location', o.zLocation)
    .str('style', o.style);
}

function writeComponent(c: ComponentObject): XmlElement {
  const w = new AttrWriter()
    .str('ident', c.ident)
    .num('x1', c.x1)
    .num('y1', c.y1)
    .num('width', c.width)
    .num('height', c.height)
    .str('object-ref', c.objectRef)
    .str('symbol-ref', c.symbolRef);
  placement(w, c);
  w.bool('parts-list', c.partsList).str('fs4-name', c.fs4Name).str('logo-box-ref', c.logoBoxRef).extra(c.extra);
  return el('component', w.attrs, [...(c.graphic ? [c.graphic] : []), ...writeModelData(c)]);
}

function writeGroup(g: GroupObject): XmlElement {
  const w = new AttrWriter().str('ident', g.ident).num('x1', g.x1).num('y1', g.y1).num('width', g.width).num('height', g.height);
  placement(w, g);
  w.bool('macro', g.macro || undefined).bool('parts-list', g.macro ? g.partsList : undefined);
  w.extra(g.extra);
  const docs = g.macro
    ? writeModelData({
        parameters: [],
        consts: [],
        outputs: [],
        connectors: [],
        states: [],
        userData: g.userData ?? [],
        extraChildren: [],
        ...(g.dki ? { dki: g.dki } : {}),
        ...(g.classificationType !== undefined ? { classificationType: g.classificationType } : {}),
        ...(g.userDataExtra ? { userDataExtra: g.userDataExtra } : {}),
      })
    : [];
  const xref = g.crossRef ? [el('cross-reference', [['label', g.crossRef.label], ...(g.crossRef.target ? [['target', g.crossRef.target] as [string, string]] : [])])] : [];
  return el('group', w.attrs, [...docs, ...xref, ...writeObjects(g.children)]);
}

function writeTextBox(t: TextBoxObject): XmlElement {
  const w = new AttrWriter().str('ident', t.ident).num('x1', t.x1).num('y1', t.y1).num('width', t.width).num('height', t.height);
  placement(w, t);
  w.str('value', t.value)
    .bool('is-link', t.isLink)
    .str('link-refs', t.linkRefs)
    .str('multi-link-refs', t.multiLinkRefs)
    .bool('visible', t.visible)
    .extra(t.extra);
  return el('text-box', w.attrs, [...t.content] as XmlNode[]);
}

function writeLine(l: LineObject): XmlElement {
  const w = new AttrWriter().str('ident', l.ident).str('object-ref', l.objectRef).extra(l.extra);
  return el('line', w.attrs, writeModelData(l));
}

function writeConnect(c: ConnectObject): XmlElement {
  const w = new AttrWriter()
    .str('ident', c.ident)
    .str('con1', c.con1)
    .str('con2', c.con2)
    .str('line-ref', c.lineRef)
    .str('points', c.points.length ? formatPoints(c.points) : undefined)
    .bool('tube-list', c.tubeList)
    .str('color', c.look?.color)
    .num('pen-width', c.look?.width)
    .str('style', c.look?.dash)
    .str('start-cap', c.look?.startCap)
    .str('end-cap', c.look?.endCap)
    .bool('straight', c.look?.straight || undefined)
    .str('layer-ref', c.layerRef)
    .str('bridge', c.bridge?.kind)
    .num('bridge-level', c.bridge?.level)
    .extra(c.extra);
  return el('connect', w.attrs, c.extraChildren ?? []);
}

function writeJunction(j: JunctionObject): XmlElement {
  const w = new AttrWriter().str('ident', j.ident).num('x1', j.x1).num('y1', j.y1).str('domain', j.domain).extra(j.extra);
  return el('junction', w.attrs, j.extraChildren ?? []);
}

function writeInstrument(i: InstrumentObject): XmlElement {
  const w = new AttrWriter()
    .str('ident', i.ident)
    .num('x1', i.x1)
    .num('y1', i.y1)
    .str('quantity', i.quantity)
    .str('red', i.red)
    .str('black', i.black)
    .str('description', i.description)
    .bool('show-description', i.showDescription)
    .bool('show-symbol', i.showSymbol)
    .bool('show-unit', i.showUnit)
    .str('layer-ref', i.layerRef)
    .extra(i.extra);
  return el('virtual-instrument', w.attrs, i.extraChildren ?? []);
}

function writeDiagram(d: DiagramObject): XmlElement {
  const w = new AttrWriter()
    .str('ident', d.ident)
    .num('x1', d.x1)
    .num('y1', d.y1)
    .num('width', d.width)
    .num('height', d.height)
    .num('start', d.start)
    .num('end', d.end)
    .bool('auto-fit', d.autoFit)
    .bool('auto-scroll', d.autoScroll)
    .num('window', d.window)
    .str('columns', d.columns)
    .str('log-file', d.logFile)
    .num('log-step', d.logStep)
    .str('color', d.color)
    .str('fill', d.fill)
    .str('layer-ref', d.layerRef)
    .extra(d.extra);
  const traces = d.traces.map((t) =>
    el(
      'trace',
      new AttrWriter()
        .str('object', t.object)
        .str('output', t.output)
        .str('color', t.color)
        .str('style', t.style)
        .num('width', t.width)
        .bool('hidden', t.hidden || undefined)
        .extra(t.extra).attrs,
    ),
  );
  return el('state-diagram', w.attrs, [...traces, ...(d.extraChildren ?? [])]);
}

export function writeParam(name: string, p: ParamValue): XmlElement {
  return el(name, new AttrWriter().str('ident', p.ident).str('value', p.value).extra(p.extra).attrs);
}

export function writeConst(c: ConstValue): XmlElement {
  return el('const', new AttrWriter().str('ident', c.ident).str('value', c.value).str('unit', c.unit).extra(c.extra).attrs);
}

export function writeModelData(m: ModelData): XmlElement[] {
  const out: XmlElement[] = [];
  for (const p of m.parameters) out.push(writeParam('parameter', p));
  for (const c of m.consts) out.push(writeConst(c));
  for (const o of m.outputs) out.push(el('output', new AttrWriter().str('ident', o.ident).str('unit', o.unit).extra(o.extra).attrs));
  if (m.dki) {
    const d = m.dki;
    const kids: XmlElement[] = [];
    if (d.designation) {
      const w = new AttrWriter()
        .str('value', d.designation.value)
        .str('display-ref', d.designation.displayRef)
        .bool('auto-designation', d.designation.auto)
        .extra(d.designation.extra);
      kids.push(el('designation', w.attrs));
    }
    if (d.description !== undefined) {
      kids.push(el('description', new AttrWriter().str('value', d.description).extra(d.descriptionExtra).attrs));
    }
    kids.push(...(d.extraChildren ?? []));
    out.push(el('dki-data', d.extraAttrs ?? [], kids));
  }
  if (m.classificationType !== undefined) {
    out.push(el('classification-data', [], [el('type', [['value', m.classificationType]])]));
  }
  if (m.userData.length || m.userDataExtra) {
    const kids: XmlElement[] = m.userData.map((u) =>
      el('attribute', new AttrWriter().str('user-ident', u.userIdent).str('name', u.name).str('value', u.value).extra(u.extra).attrs),
    );
    kids.push(...(m.userDataExtra?.children ?? []));
    out.push(el('user-data', m.userDataExtra?.attrs ?? [], kids));
  }
  for (const c of m.connectors) {
    out.push(
      el(
        'connector',
        new AttrWriter()
          .str('ident', c.ident)
          .str('con-ref', c.conRef)
          .str('designation', c.designation)
          .bool('show-designation', c.showDesignation)
          .str('termination', c.termination)
          .num('termination-angle', c.terminationAngle)
          .str('show-values', c.showValues?.length ? c.showValues.join(' ') : undefined)
          .str('label', c.label)
          .num('label-dx', c.labelDx)
          .num('label-dy', c.labelDy)
          .bool('label-frame', c.labelFrame)
          .str('label-link', c.labelLink)
          .extra(c.extra).attrs,
      ),
    );
  }
  for (const s of m.states) out.push(writeParam('state', s));
  out.push(...m.extraChildren);
  return out;
}
