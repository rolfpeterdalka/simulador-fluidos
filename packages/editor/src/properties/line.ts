/**
 * Propriedades de uma ligação (5.5), que valem para o trecho entre dois
 * conectores ou derivações: identificação, descrição, camada, dados de
 * catálogo e atributos (como componentes), aparência (cor, estilo,
 * espessura, pontas, ligação reta) e, nas linhas fluídicas, o modelo físico
 * (14.9, 15.10). Identificação, documentação e modelo ficam num objeto
 * `<line>` criado quando preciso e tirado quando fica vazio (D100).
 */
import { getClass } from '@sf/catalog';
import { type CircuitObject, type CircuitPage, commands, DEFAULT_LAYER, findObject, type LineLook, type LineObject, type TerminalBridge } from '@sf/document';
import type { Draft } from 'immer';
import type { LineItem } from '../scene.ts';
import { type Attribute, type ComponentFields, isCatalogAttribute, PART_NUMBER_ATTR, SUPPLIER_ATTR, writeComponentChanges } from './component.ts';
import { type ModelHolder, writeParameter } from './params.ts';

/** Parâmetro do modelo escolhido (14.9, 15.10). */
export const MODEL_TYPE = 'model-type';

/** Modelo de linha que o diálogo oferece. */
export interface LineModel {
  id: string;
  label: string;
  /** Sem classe: linha ideal (sem objeto de modelo). */
  classId?: string;
  /** `model-type` gravado com a classe. */
  modelType?: string;
  /** Parâmetros mostrados, na ordem. */
  params: readonly string[];
}

export const IDEAL_LINE: LineModel = { id: 'ideal', label: 'Ideal (sem perdas)', params: [] };

/** Modelos de linha por domínio (5.5): pneumáticas 14.9, hidráulicas 15.10. */
export const LINE_MODELS: Readonly<Record<string, readonly LineModel[]>> = {
  pneumatic: [
    IDEAL_LINE,
    { id: 'long-resistance', label: 'Linha longa: resistência simples', classId: 'Pneu.Supply.LongLine', modelType: '1', params: ['qNN'] },
    { id: 'long', label: 'Linha longa: comprimento e diâmetro', classId: 'Pneu.Supply.LongLine', modelType: '2', params: ['L', 'd'] },
    // Separador de sistemas (D124): a linha não liga as pontas.
    { id: 'separator', label: 'Separador de sistemas (sem passagem)', classId: 'Pneu.Supply.SystemSeparator', params: [] },
  ],
  hydraulic: [
    IDEAL_LINE,
    { id: 'pipe', label: 'Tubo: comprimento, diâmetro e rugosidade', classId: 'Hyd.Supply.StraightPipe', modelType: '2', params: ['L', 'd', 'K'] },
    { id: 'pipe-simple', label: 'Tubo: resistência simples', classId: 'Hyd.Supply.StraightPipeSimple', modelType: '1', params: ['rT'] },
    { id: 'hose', label: 'Mangueira', classId: 'Hyd.Supply.HoseLine', params: ['rT'] },
  ],
};

export interface LineFields {
  /** Domínio pelo tipo dos conectores das pontas. */
  domain?: string;
  /** Mesmos campos dos componentes (Geral, Dados de catálogo, Atributos). */
  doc: ComponentFields;
  look: LineLook;
  /** Modelos possíveis (vazio fora das linhas fluídicas) e o atual. */
  models: readonly LineModel[];
  model: LineModel;
  /** Objeto do modelo atual, para os valores dos parâmetros. */
  holder?: ModelHolder;
}

export function lineObjectOf(page: CircuitPage, item: LineItem): LineObject | undefined {
  const ref = item.object.lineRef;
  const o = ref ? findObject(page.objects, ref) : undefined;
  return o?.kind === 'line' ? o : undefined;
}

/** O modelo que corresponde à classe e ao `model-type` gravados; outro fica como "do arquivo". */
function currentModel(line: LineObject | undefined, models: readonly LineModel[]): LineModel {
  const ref = line?.objectRef;
  if (!ref) return IDEAL_LINE;
  const cls = getClass(ref);
  const type = line.parameters.find((p) => p.ident === MODEL_TYPE)?.value ?? cls?.parameters.find((p) => p.ident === MODEL_TYPE)?.default;
  const known = models.find((m) => m.classId === ref && (m.modelType === undefined || m.modelType === type));
  if (known) return known;
  const params = (cls?.parameters ?? []).filter((p) => !p.editOnly && p.ident !== MODEL_TYPE).map((p) => p.ident);
  return { id: 'file', label: `${cls?.title ?? ref} (do arquivo)`, classId: ref, params };
}

export function lineFields(page: CircuitPage, item: LineItem): LineFields {
  const c = item.object;
  const line = lineObjectOf(page, item);
  const attr = (name: string) => line?.userData.find((a) => a.name === name)?.value ?? '';
  const doc: ComponentFields = {
    count: 1,
    designation: line?.dki?.designation?.value ?? '',
    description: line?.dki?.description ?? '',
    layer: c.layerRef ?? DEFAULT_LAYER,
    partNumber: attr(PART_NUMBER_ATTR),
    type: line?.classificationType ?? '',
    supplier: attr(SUPPLIER_ATTR),
    attributes: (line?.userData ?? []).filter((a) => !isCatalogAttribute(a.name)).map((a) => ({ name: a.name, value: a.value })),
  };
  const domain = item.type;
  const base = (domain && LINE_MODELS[domain]) || [];
  const model = currentModel(line, base);
  const models = model.id === 'file' ? [...(base.length ? base : [IDEAL_LINE]), model] : base;
  return { ...(domain ? { domain } : {}), doc, look: { ...c.look }, models, model, ...(line?.objectRef ? { holder: line } : {}) };
}

/** Objeto com os parâmetros a mostrar para um modelo: o atual, ou um novo com os padrões. */
export function holderFor(fields: LineFields, model: LineModel): ModelHolder | undefined {
  if (!model.classId) return undefined;
  if (fields.holder?.objectRef === model.classId) return fields.holder;
  return { objectRef: model.classId, consts: [], parameters: [] };
}

/** O que o usuário mudou no diálogo da linha. */
export interface LineChanges {
  designation?: string;
  description?: string;
  layer?: string;
  partNumber?: string;
  type?: string;
  supplier?: string;
  attributes?: readonly Attribute[];
  /** Aparência inteira nova. */
  look?: LineLook;
  /** Ponte entre bornes (6.6); null tira. */
  bridge?: TerminalBridge | null;
  /** Modelo escolhido (trocar apaga os parâmetros do anterior). */
  model?: LineModel;
  /** Parâmetros já validados (`parseField`), por ident. */
  params?: ReadonlyMap<string, { value: string; unit?: string }>;
}

export const hasLineChanges = (c: LineChanges): boolean => Object.values(c).some((v) => v !== undefined && !(v instanceof Map && v.size === 0));

/**
 * Grava as mudanças na ligação `ident` (receita de edição). O objeto
 * `<line>` novo, se preciso, recebe `lineIdent`; vazio, sai.
 */
export function writeLineChanges(page: Draft<CircuitPage>, ident: string, c: LineChanges, lineIdent: string): void {
  if (c.look) commands.setConnectLook(page, ident, c.look);
  if (c.layer !== undefined) commands.setConnectLayer(page, ident, c.layer === DEFAULT_LAYER ? undefined : c.layer);
  if (c.bridge !== undefined) commands.setConnectBridge(page, ident, c.bridge ?? undefined);
  const { designation, description, partNumber, type, supplier, attributes } = c;
  const doc = { description, partNumber, type, supplier, attributes };
  if (designation === undefined && Object.values(doc).every((v) => v === undefined) && !c.model && !c.params?.size) return;
  const line = commands.ensureLineObject(page, ident, lineIdent);
  if (designation) commands.setDesignation(page, line, designation, designation.startsWith('?'));
  else if (designation !== undefined) {
    const o = findObject(page.objects as CircuitObject[], line) as Draft<LineObject>;
    if (o.dki) delete o.dki.designation;
  }
  writeComponentChanges(page, [line], Object.fromEntries(Object.entries(doc).filter(([, v]) => v !== undefined)));
  if (c.model) {
    commands.setLineModel(page, line, c.model.classId);
    if (c.model.classId && c.model.modelType) commands.setParameter(page, line, MODEL_TYPE, c.model.modelType);
  }
  for (const [p, parsed] of c.params ?? []) writeParameter(page, [line], p, parsed);
  commands.pruneLineObjects(page, [], [ident]);
}
