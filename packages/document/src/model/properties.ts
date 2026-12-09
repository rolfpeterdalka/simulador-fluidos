/**
 * Propriedades da página (19.2). Os grupos ficam como XML (PageProperties) e
 * são lidos aqui por acessores tipados que aceitam o valor como atributo do
 * grupo ou como filho `<parameter ident value unit/>`.
 *
 * Para acrescentar uma propriedade: uma linha em PROPERTY_SPECS e, se for
 * usada pela simulação, um campo no acessor tipado do grupo.
 */
import { quantityOf, toSI } from '@sf/units';
import { attr, el, elements, isElement, setAttr, type XmlElement } from '../xml/tree.ts';
import { formatNumber, parseBool, parseNumber } from '../format/values.ts';
import type { LoadWarning, PageProperties } from './types.ts';

export interface PropertySpec {
  group: string;
  ident: string;
  /** Valor padrão, como texto do arquivo. */
  value: string;
  /** Unidade do valor padrão; também vale para valores gravados sem unidade. */
  unit?: string;
  /** Grandeza física (tabela de unidades), para converter para SI. */
  quantity?: string;
  /** Gravado como filho `<parameter>` (valores com unidade), não como atributo. */
  asParameter?: boolean;
}

const spec = (group: string, ident: string, value: string, extra: Partial<PropertySpec> = {}): PropertySpec => ({
  group,
  ident,
  value,
  ...extra,
});
const param = (group: string, ident: string, value: string, unit: string, quantity: string): PropertySpec =>
  spec(group, ident, value, { unit, quantity, asParameter: true });

/** Padrões de 19.2 (coincidem com as opções globais de fábrica). */
export const PROPERTY_SPECS: readonly PropertySpec[] = [
  spec('drawing-size', 'width', '210'),
  spec('drawing-size', 'height', '297'),
  spec('drawing-size', 'unit', 'mm'),
  spec('basic-length', 'M', '1.5'),
  spec('basic-length', 'unit', 'mm'),
  spec('simulation-properties', 'inherit', 'true'),
  spec('simulation-properties', 'auto-step', 'true'),
  spec('simulation-properties', 'output-interval', '0.001', { unit: 's', quantity: 'time' }),
  spec('simulation-properties', 'slow-motion-factor', '1'),
  spec('simulation-properties', 'sync-screen', 'true'),
  spec('simulation-properties', 'line-color-digi-hi', '#FF00FF00'),
  spec('simulation-properties', 'ideal-lines', 'false'),
  spec('grafcet-properties', 'inherit', 'true'),
  spec('grafcet-properties', 'grafcet-mode', '1'),
  spec('grafcet-properties', 'grafcet-enable-monitoring', 'true'),
  spec('grafcet-properties', 'grafcet-pause-on-action-failed', 'true'),
  spec('grafcet-properties', 'grafcet-sound_on-action-failed', 'false'),
  // `inherit` dos grupos físicos: Modelo proposto (D110); sem o atributo, os valores são da página.
  spec('physical-env-properties', 'inherit', 'true'),
  param('physical-env-properties', 'env_temp', '20', '°C', 'temperature'),
  param('physical-env-properties', 'atmos_press', '1000', 'hPa', 'pressure'),
  spec('physical-fluid-properties', 'inherit', 'true'),
  param('physical-fluid-properties', 'init_temp', '20', '°C', 'temperature'),
  param('physical-fluid-properties', 'density40', '865', 'kg/m3', 'density'),
  param('physical-fluid-properties', 'density100', '865', 'kg/m3', 'density'),
  param('physical-fluid-properties', 'kin_visco40', '22', 'mm2/s', 'kinematicViscosity'),
  param('physical-fluid-properties', 'kin_visco100', '4.4', 'mm2/s', 'kinematicViscosity'),
  param('physical-fluid-properties', 'bulk_mod_sim', '18000000', 'hPa', 'pressure'),
  // Valor físico correto; os arquivos da referência gravam 2100000 (ver correctReferenceProperties).
  param('physical-fluid-properties', 'spec_heat', '2.1', 'kJ/(kg.K)', 'specificHeat'),
  spec('page-division', 'row-tab-stops', '0 198 396 594 792 990 1188'),
  spec('page-division', 'col-tab-stops', '0 210 420 630 840'),
  spec('designation-format-strings', 'fluidic', '[%IN%-][%CT%][%CM%][:%CN%]'),
  spec('designation-format-strings', 'electric', '[=%IN%][+%LC%][-%CM%][:%CN%]'),
  spec('designation-format-strings', 'user-defined', '[%CM%]'),
  spec('designation-format-strings', 'frame-fluidic', 'true'),
  spec('designation-format-strings', 'frame-free-input', 'false'),
  spec('designation-format-strings', 'inherit', 'false'),
  spec('detailed-designation', 'circuit-id', ''),
  spec('cross-reference', 'format-string', '[/%PN%][.%CL%]'),
];

const PAGE_DIVISION_TEXT: Record<string, string> = {
  'row-descriptions': 'A\nB\nC\nD\nE\nF',
  'col-descriptions': '1\n2\n3\n4',
};

function specOf(group: string, ident: string): PropertySpec | undefined {
  return PROPERTY_SPECS.find((s) => s.group === group && s.ident === ident);
}

/** Propriedades de uma página nova, com os padrões de 19.2. */
export function defaultPageProperties(pageNumber = '1'): PageProperties {
  const groups: XmlElement[] = [];
  for (const s of PROPERTY_SPECS) {
    let g = groups.find((x) => x.name === s.group);
    if (!g) {
      g = el(s.group);
      groups.push(g);
    }
    if (s.asParameter) g.children.push(el('parameter', [['ident', s.ident], ['value', s.value], ['unit', s.unit ?? '']]));
    else g.attrs.push([s.ident, s.value]);
  }
  const division = groups.find((g) => g.name === 'page-division');
  for (const [name, text] of Object.entries(PAGE_DIVISION_TEXT)) division?.children.push(el(name, [], [{ text }]));
  return { attrs: [['page-number', pageNumber]], groups };
}

export function findGroup(props: PageProperties, name: string): XmlElement | undefined {
  return props.groups.find((g) => g.name === name);
}

export interface PropertyValue {
  value: string;
  unit?: string;
}

/** Valor de uma propriedade: atributo do grupo ou filho `<parameter>`. */
export function getProperty(group: XmlElement | undefined, ident: string): PropertyValue | undefined {
  if (!group) return undefined;
  const a = attr(group, ident);
  if (a !== undefined) return { value: a };
  const p = parameterElement(group, ident);
  if (!p) return undefined;
  const unit = attr(p, 'unit');
  return unit === undefined ? { value: attr(p, 'value') ?? '' } : { value: attr(p, 'value') ?? '', unit };
}

function parameterElement(group: XmlElement, ident: string): XmlElement | undefined {
  return group.children.find((c): c is XmlElement => isElement(c) && c.name === 'parameter' && attr(c, 'ident') === ident);
}

/**
 * Altera uma propriedade mantendo a forma em que ela está gravada (atributo
 * ou `<parameter>`). O grupo é criado se faltar. Use dentro de uma edição
 * (EditHistory) ou num objeto ainda não congelado.
 */
export function setProperty(props: PageProperties, groupName: string, ident: string, value: string, unit?: string): void {
  let group = findGroup(props, groupName);
  if (!group) {
    group = el(groupName);
    props.groups.push(group);
  }
  if (attr(group, ident) !== undefined) {
    setAttr(group, ident, value);
    return;
  }
  const p = parameterElement(group, ident);
  const s = specOf(groupName, ident);
  if (p) {
    setAttr(p, 'value', value);
    if (unit !== undefined) setAttr(p, 'unit', unit);
  } else if (unit !== undefined || s?.asParameter) {
    group.children.push(el('parameter', [['ident', ident], ['value', value], ['unit', unit ?? s?.unit ?? '']]));
  } else {
    setAttr(group, ident, value);
  }
}

function rawOrDefault(props: PageProperties, group: string, ident: string): PropertyValue {
  const v = getProperty(findGroup(props, group), ident);
  if (v) return v;
  const s = specOf(group, ident);
  return s?.unit === undefined ? { value: s?.value ?? '' } : { value: s.value, unit: s.unit };
}

function bool(props: PageProperties, group: string, ident: string): boolean {
  return parseBool(rawOrDefault(props, group, ident).value) ?? parseBool(specOf(group, ident)?.value) ?? false;
}

function num(props: PageProperties, group: string, ident: string): number {
  return parseNumber(rawOrDefault(props, group, ident).value) ?? parseNumber(specOf(group, ident)?.value) ?? 0;
}

/** Valor em SI; unidade ausente vale a unidade padrão; unidade desconhecida usa o padrão. */
function si(props: PageProperties, group: string, ident: string): number {
  const s = specOf(group, ident);
  if (!s?.quantity) return num(props, group, ident);
  const fallback = toSI(Number(s.value), s.unit ?? '', 'hydraulic', s.quantity);
  const raw = rawOrDefault(props, group, ident);
  const v = parseNumber(raw.value);
  if (v === undefined) return fallback;
  try {
    return toSI(v, raw.unit ?? s.unit ?? '', 'hydraulic', s.quantity);
  } catch {
    return fallback;
  }
}

function str(props: PageProperties, group: string, ident: string): string {
  return rawOrDefault(props, group, ident).value;
}

/** Milímetros por unidade de comprimento aceita no tamanho da folha. */
const LENGTH_MM: Record<string, number> = { mm: 1, cm: 10, m: 1000, in: 25.4 };

export interface DrawingSize {
  /** Em unidades de 0,25 mm (19.2). */
  width: number;
  height: number;
}

/** Tamanho da folha (19.2); unidade desconhecida vale como milímetro. */
export function drawingSize(props: PageProperties): DrawingSize {
  const g = 'drawing-size';
  const k = 4 * (LENGTH_MM[str(props, g, 'unit')] ?? 1);
  return { width: num(props, g, 'width') * k, height: num(props, g, 'height') * k };
}

export interface SimulationProperties {
  inherit: boolean;
  autoStep: boolean;
  /** s */
  outputInterval: number;
  slowMotionFactor: number;
  syncScreen: boolean;
  /** ARGB "#AARRGGBB" */
  lineColorDigitalHigh: string;
  idealLines: boolean;
}

export function simulationProperties(props: PageProperties): SimulationProperties {
  const g = 'simulation-properties';
  return {
    inherit: bool(props, g, 'inherit'),
    autoStep: bool(props, g, 'auto-step'),
    outputInterval: si(props, g, 'output-interval'),
    slowMotionFactor: num(props, g, 'slow-motion-factor'),
    syncScreen: bool(props, g, 'sync-screen'),
    lineColorDigitalHigh: str(props, g, 'line-color-digi-hi'),
    idealLines: bool(props, g, 'ideal-lines'),
  };
}

export interface GrafcetProperties {
  inherit: boolean;
  /** 0 desenho, 1 observação, 2 controle (12.1). */
  mode: number;
  enableMonitoring: boolean;
  pauseOnActionFailed: boolean;
  soundOnActionFailed: boolean;
}

export function grafcetProperties(props: PageProperties): GrafcetProperties {
  const g = 'grafcet-properties';
  return {
    inherit: bool(props, g, 'inherit'),
    mode: num(props, g, 'grafcet-mode'),
    enableMonitoring: bool(props, g, 'grafcet-enable-monitoring'),
    pauseOnActionFailed: bool(props, g, 'grafcet-pause-on-action-failed'),
    soundOnActionFailed: bool(props, g, 'grafcet-sound_on-action-failed'),
  };
}

/** Ambiente físico, em SI. */
export interface EnvironmentProperties {
  /** K */
  temperature: number;
  /** Pa (absoluta) */
  atmosphericPressure: number;
}

export function environmentProperties(props: PageProperties): EnvironmentProperties {
  const g = 'physical-env-properties';
  return { temperature: si(props, g, 'env_temp'), atmosphericPressure: si(props, g, 'atmos_press') };
}

/** Fluido hidráulico, em SI. */
export interface FluidProperties {
  /** K */
  initialTemperature: number;
  /** kg/m3 */
  density40: number;
  density100: number;
  /** m2/s */
  kinematicViscosity40: number;
  kinematicViscosity100: number;
  /** Pa */
  bulkModulus: number;
  /** J/(kg.K) */
  specificHeat: number;
}

export function fluidProperties(props: PageProperties): FluidProperties {
  const g = 'physical-fluid-properties';
  return {
    initialTemperature: si(props, g, 'init_temp'),
    density40: si(props, g, 'density40'),
    density100: si(props, g, 'density100'),
    kinematicViscosity40: si(props, g, 'kin_visco40'),
    kinematicViscosity100: si(props, g, 'kin_visco100'),
    bulkModulus: si(props, g, 'bulk_mod_sim'),
    specificHeat: si(props, g, 'spec_heat'),
  };
}

/** Grupos que a página e as pastas podem herdar do nó pai ou das opções globais (6.1, 19.2). */
export const INHERITABLE_GROUPS = ['simulation-properties', 'grafcet-properties', 'physical-env-properties', 'physical-fluid-properties'] as const;
export type InheritableGroup = (typeof INHERITABLE_GROUPS)[number];

/** Grupos que os arquivos da referência gravam sem `inherit`: sem o atributo, os valores são próprios. */
const OWN_WITHOUT_FLAG: ReadonlySet<string> = new Set(['physical-env-properties', 'physical-fluid-properties']);

/** O grupo herda? Ausente, herda; sem o atributo, o padrão do grupo. */
export function groupInherits(group: XmlElement | undefined, name: string): boolean {
  if (!group) return true;
  const v = attr(group, 'inherit');
  if (v !== undefined) return parseBool(v) ?? false;
  return !OWN_WITHOUT_FLAG.has(name);
}

/**
 * Propriedades efetivas da página (4.4, 6.1): cada grupo herdável que herda
 * vem do primeiro nível acima que o tenha próprio (`levels`: as propriedades
 * das pastas, da mais próxima ao nó do projeto); sem nenhum, das opções
 * globais (`global`). Os demais grupos ficam como estão.
 */
export function resolveProperties(
  props: PageProperties,
  levels: readonly (readonly XmlElement[])[],
  global: (group: InheritableGroup) => XmlElement | undefined = () => undefined,
): PageProperties {
  const groups = [...props.groups];
  for (const name of INHERITABLE_GROUPS) {
    if (!groupInherits(findGroup(props, name), name)) continue;
    let source: XmlElement | undefined;
    for (const level of levels) {
      const g = level.find((e) => e.name === name);
      if (g && !groupInherits(g, name)) {
        source = g;
        break;
      }
    }
    source ??= global(name);
    if (source?.name !== name) continue;
    const i = groups.findIndex((g) => g.name === name);
    if (i >= 0) groups[i] = source;
    else groups.push(source);
  }
  return { attrs: props.attrs, groups };
}

/** Valores de um grupo, com os padrões de 19.2 no que faltar (diálogos de opções e propriedades). */
export function groupValues(name: string, group: XmlElement | undefined): Record<string, PropertyValue> {
  const out: Record<string, PropertyValue> = {};
  for (const s of PROPERTY_SPECS) {
    if (s.group !== name || s.ident === 'inherit') continue;
    const v = getProperty(group, s.ident);
    out[s.ident] = v ?? (s.unit === undefined ? { value: s.value } : { value: s.value, unit: s.unit });
  }
  return out;
}

/** Grupo com os valores dados, na forma de 19.2 (atributo ou `<parameter>`). */
export function propertyGroup(name: string, values: Readonly<Record<string, PropertyValue>>, inherit?: boolean): XmlElement {
  const props: PageProperties = { attrs: [], groups: [el(name)] };
  if (inherit !== undefined) setProperty(props, name, 'inherit', String(inherit));
  // Só os de 19.2 gravados como `<parameter>` levam unidade; os atributos ficam na unidade padrão.
  for (const [ident, v] of Object.entries(values)) setProperty(props, name, ident, v.value, specOf(name, ident)?.asParameter ? v.unit : undefined);
  return props.groups[0] as XmlElement;
}

/**
 * Troca um grupo herdável da página ou da pasta: `values` ausente herda
 * (`inherit="true"`, valores mantidos para quando deixar de herdar).
 * Use dentro de uma edição.
 */
export function setInheritableGroup(groups: XmlElement[], name: InheritableGroup, values: Readonly<Record<string, PropertyValue>> | undefined): void {
  const i = groups.findIndex((g) => g.name === name);
  // Sem grupo, já herda.
  if (i < 0 && values === undefined) return;
  const old = i >= 0 ? groups[i] : undefined;
  const next = propertyGroup(name, values ?? groupValues(name, old), values === undefined);
  if (i >= 0) groups[i] = next;
  else groups.push(next);
}

/** Mudanças dos grupos herdáveis: valores próprios, ou null para herdar (diálogos de propriedades, 6.1). */
export type GroupChanges = Partial<Record<InheritableGroup, Readonly<Record<string, PropertyValue>> | null>>;

/** Grava as mudanças nos grupos da página ou da pasta (use dentro de uma edição). */
export function applyGroupChanges(groups: XmlElement[], changes: GroupChanges): void {
  for (const name of INHERITABLE_GROUPS) {
    const v = changes[name];
    if (v !== undefined) setInheritableGroup(groups, name, v ?? undefined);
  }
}

/**
 * Correções de leitura dos arquivos da referência (19.2): o calor específico
 * vem gravado em mJ/(kg.K) com o texto "kJ/(kg.K)"; divide por 10^6 para que
 * o valor fique certo na unidade escrita.
 */
export function correctReferenceProperties(props: PageProperties): void {
  const g = findGroup(props, 'physical-fluid-properties');
  const v = getProperty(g, 'spec_heat');
  const n = parseNumber(v?.value);
  if (!g || n === undefined) return;
  setProperty(props, 'physical-fluid-properties', 'spec_heat', formatNumber(Number((n / 1e6).toPrecision(12))));
}

/** Avisos de unidades desconhecidas nas propriedades (19.2). */
export function propertyWarnings(props: PageProperties): LoadWarning[] {
  const out: LoadWarning[] = [];
  for (const g of props.groups) {
    for (const p of elements(g, 'parameter')) {
      const unit = attr(p, 'unit');
      if (unit && quantityOf(unit, 'hydraulic') === undefined) {
        out.push({ kind: 'unknown-unit', message: `unidade desconhecida "${unit}" em ${g.name}/${attr(p, 'ident') ?? '?'}` });
      }
    }
  }
  return out;
}
