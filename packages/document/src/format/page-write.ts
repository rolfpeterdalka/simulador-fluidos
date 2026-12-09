/** Gravação de uma página de circuito (19.2) no formato próprio. */
import type { CircuitPage, ComponentFailure, DrawingLayer, FailureConfiguration, FailureSettings } from '../model/types.ts';
import { el, type XmlAttrs, type XmlElement } from '../xml/tree.ts';
import { AttrWriter } from './attrs.ts';
import { FORMAT } from './names.ts';
import { writeConst, writeObjects } from './objects-write.ts';

function section(type: string, attrs: XmlAttrs, children: XmlElement[]): XmlElement {
  return el('section', [['type', type], ...attrs], children);
}

/** Monta a raiz de página do formato próprio. */
export function writePageElement(page: CircuitPage, rootName: string = FORMAT.roots.page): XmlElement {
  const root = new AttrWriter()
    .str('creator', FORMAT.creator)
    .str('version', FORMAT.version)
    .str('file-id', page.fileId)
    .num('format', FORMAT.generation)
    .extra(page.rootExtra);
  const extra = (type: string) => page.sectionExtra[type] ?? { attrs: [], children: [] };
  const sections: XmlElement[] = [];
  if (page.previewImages) sections.push(page.previewImages);
  sections.push(section('properties', page.properties.attrs, page.properties.groups));
  sections.push(section('symbol-graphics', extra('symbol-graphics').attrs, [...page.symbols, ...extra('symbol-graphics').children]));
  sections.push(
    section('failure-models', [...failureSettingsAttrs(page.failureSettings), ...extra('failure-models').attrs], [
      ...page.failureConfigurations.map(writeFailureConfiguration),
      ...extra('failure-models').children,
    ]),
  );
  sections.push(
    section('drawing-layers', extra('drawing-layers').attrs, [...page.layers.map(writeLayer), ...extra('drawing-layers').children]),
  );
  sections.push(section('circuit-objects', extra('circuit-objects').attrs, writeObjects(page.objects)));
  return el(rootName, root.attrs, [...sections, ...page.extraSections]);
}

export function writeLayer(l: DrawingLayer): XmlElement {
  const w = new AttrWriter().str('ident', l.ident).str('name', l.name).bool('editable', l.editable).bool('visible', l.visible).str('color', l.color).str('style', l.dash).num('pen-width', l.width).extra(l.extra);
  return el('drawing-layer', w.attrs, l.extraChildren ?? []);
}

function failureSettingsAttrs(s: FailureSettings | undefined): XmlAttrs {
  if (!s) return [];
  return new AttrWriter()
    .bool('locked', s.locked)
    .bool('allow-intact', s.allowIntact)
    .str('default-configuration', s.defaultConfiguration)
    .str('password-hash', s.passwordHash)
    .bool('show-list', s.showList).attrs;
}

function writeFailureConfiguration(f: FailureConfiguration): XmlElement {
  const w = new AttrWriter()
    .str('title', f.title)
    .str('description', f.description)
    .str('comment', f.comment)
    .str('intact-col', f.intactColor)
    .str('defect-col', f.defectColor)
    .str('repair-mode', f.repairMode)
    .num('display-false-diag-duration', f.displayFalseDiagDuration)
    .bool('suppress-line-animation', f.suppressLineAnimation)
    .bool('list-unnamed', f.listUnnamed)
    .extra(f.extra);
  return el('failure-configuration', w.attrs, [...f.components.map(writeComponentFailure), ...f.extraChildren]);
}

function writeComponentFailure(c: ComponentFailure): XmlElement {
  const w = new AttrWriter().str('ident', c.ident).num('failure-case', c.failureCase).extra(c.extra);
  return el('component-failure', w.attrs, [...c.consts.map(writeConst), ...c.extraChildren]);
}
