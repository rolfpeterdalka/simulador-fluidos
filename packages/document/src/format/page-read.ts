/** Leitura de uma página de circuito (19.2) a partir da árvore XML. */
import { correctReferenceProperties } from '../model/properties.ts';
import type {
  CircuitPage,
  ComponentFailure,
  DrawingLayer,
  ElementExtra,
  FailureConfiguration,
  FailureSettings,
  SourceFormat,
} from '../model/types.ts';
import { attr, elements, isElement, type XmlElement } from '../xml/tree.ts';
import { AttrReader, setDefined } from './attrs.ts';
import { FORMAT, looksLikeReferenceRoot } from './names.ts';
import { readConst, readObjects, type ReadContext } from './objects-read.ts';

export const PAGE_ROOT_ATTRS = ['creator', 'version', 'file-id', 'format'] as const;

/** Seções conhecidas, na ordem de gravação (19.2). */
export const PAGE_SECTIONS = [
  'preview-images',
  'properties',
  'symbol-graphics',
  'failure-models',
  'drawing-layers',
  'circuit-objects',
] as const;

export class FormatError extends Error {}

/** Formato de origem pela raiz; undefined se não for raiz de página. */
export function pageOrigin(root: XmlElement): SourceFormat | undefined {
  if (root.name === FORMAT.roots.page || root.name === FORMAT.roots.frame) return 'own';
  if (looksLikeReferenceRoot(root.name) && !elements(root, 'section').some((s) => attr(s, 'type') === 'circuits')) {
    return 'reference';
  }
  return undefined;
}

export function readPageElement(root: XmlElement, ctx: ReadContext): CircuitPage {
  const origin = pageOrigin(root);
  if (!origin) throw new FormatError(`a raiz <${root.name}> não é de uma página de circuito`);

  const known = origin === 'own' ? PAGE_ROOT_ATTRS : PAGE_ROOT_ATTRS.filter((a) => a !== 'format');
  const a = new AttrReader(root, known);
  if (origin === 'own') {
    const generation = a.optNum('format');
    if (generation !== undefined && generation > FORMAT.generation) {
      ctx.warnings.push({
        kind: 'format',
        message: `arquivo de uma geração mais nova do formato (${generation}); dados desconhecidos serão preservados`,
      });
    }
  }
  const page: CircuitPage = {
    fileId: a.str('file-id') ?? '',
    rootExtra: [],
    properties: { attrs: [], groups: [] },
    symbols: [],
    failureConfigurations: [],
    layers: [],
    objects: [],
    sectionExtra: {},
    extraSections: [],
    origin,
  };
  setDefined(page, 'creator', a.str('creator'));
  setDefined(page, 'version', a.str('version'));
  page.rootExtra = a.extra();

  const seen = new Set<string>();
  for (const child of root.children) {
    if (!isElement(child)) continue;
    const type = child.name === 'section' ? attr(child, 'type') : undefined;
    if (type === undefined || !(PAGE_SECTIONS as readonly string[]).includes(type) || seen.has(type)) {
      page.extraSections.push(child);
      continue;
    }
    seen.add(type);
    readSection(page, type, child, ctx);
  }
  if (origin === 'reference') correctReferenceProperties(page.properties);
  return page;
}

function readSection(page: CircuitPage, type: string, s: XmlElement, ctx: ReadContext): void {
  let attrs = s.attrs.filter(([k]) => k !== 'type');
  const rest: XmlElement[] = [];
  switch (type) {
    case 'preview-images':
      page.previewImages = s;
      return;
    case 'properties':
      page.properties = { attrs, groups: elements(s) };
      return;
    case 'symbol-graphics':
      for (const c of elements(s)) (c.name === 'symbol' ? page.symbols : rest).push(c);
      break;
    case 'failure-models': {
      const a = new AttrReader({ name: 'section', attrs, children: [] }, FAILURE_SETTINGS_ATTRS);
      const settings: FailureSettings = {};
      setDefined(settings, 'locked', a.optBool('locked'));
      setDefined(settings, 'allowIntact', a.optBool('allow-intact'));
      setDefined(settings, 'defaultConfiguration', a.str('default-configuration'));
      setDefined(settings, 'passwordHash', a.str('password-hash'));
      setDefined(settings, 'showList', a.optBool('show-list'));
      if (Object.keys(settings).length) page.failureSettings = settings;
      attrs = a.extra();
      for (const c of elements(s)) {
        if (c.name === 'failure-configuration') page.failureConfigurations.push(readFailureConfiguration(c));
        else rest.push(c);
      }
      break;
    }
    case 'drawing-layers':
      for (const c of elements(s)) {
        if (c.name === 'drawing-layer') page.layers.push(readLayer(c));
        else rest.push(c);
      }
      break;
    case 'circuit-objects':
      page.objects = readObjects(s, ctx);
      break;
  }
  const extra: ElementExtra = { attrs, children: rest };
  if (attrs.length || rest.length) page.sectionExtra[type] = extra;
}

export function readLayer(e: XmlElement): DrawingLayer {
  const a = new AttrReader(e, ['ident', 'name', 'editable', 'visible', 'color', 'style', 'pen-width']);
  const l: DrawingLayer = { ident: a.str('ident') ?? '', extra: [] };
  setDefined(l, 'name', a.str('name'));
  setDefined(l, 'editable', a.optBool('editable'));
  setDefined(l, 'visible', a.optBool('visible'));
  setDefined(l, 'color', a.str('color'));
  const dash = a.str('style');
  if (dash === 'dash' || dash === 'dot' || dash === 'dashdot') l.dash = dash;
  setDefined(l, 'width', a.optNum('pen-width'));
  l.extra = a.extra();
  const kids = elements(e);
  if (kids.length) l.extraChildren = kids;
  return l;
}

/** Atributos do formato próprio na seção `failure-models` (11.2). */
const FAILURE_SETTINGS_ATTRS = ['locked', 'allow-intact', 'default-configuration', 'password-hash', 'show-list'];
const FAILURE_CONFIG_ATTRS = ['title', 'description', 'comment', 'intact-col', 'defect-col', 'repair-mode', 'display-false-diag-duration', 'suppress-line-animation', 'list-unnamed'];

function readFailureConfiguration(e: XmlElement): FailureConfiguration {
  const a = new AttrReader(e, FAILURE_CONFIG_ATTRS);
  const f: FailureConfiguration = { title: a.str('title') ?? '', components: [], extra: [], extraChildren: [] };
  setDefined(f, 'description', a.str('description'));
  setDefined(f, 'comment', a.str('comment'));
  setDefined(f, 'intactColor', a.str('intact-col'));
  setDefined(f, 'defectColor', a.str('defect-col'));
  setDefined(f, 'repairMode', a.str('repair-mode'));
  setDefined(f, 'displayFalseDiagDuration', a.optNum('display-false-diag-duration'));
  setDefined(f, 'suppressLineAnimation', a.optBool('suppress-line-animation'));
  setDefined(f, 'listUnnamed', a.optBool('list-unnamed'));
  f.extra = a.extra();
  for (const c of elements(e)) {
    if (c.name === 'component-failure') f.components.push(readComponentFailure(c));
    else f.extraChildren.push(c);
  }
  return f;
}

function readComponentFailure(e: XmlElement): ComponentFailure {
  const a = new AttrReader(e, ['ident', 'failure-case']);
  const cf: ComponentFailure = {
    ident: a.str('ident') ?? '',
    failureCase: a.num('failure-case'),
    consts: [],
    extra: a.extra(),
    extraChildren: [],
  };
  for (const c of elements(e)) {
    if (c.name === 'const') cf.consts.push(readConst(c));
    else cf.extraChildren.push(c);
  }
  return cf;
}
