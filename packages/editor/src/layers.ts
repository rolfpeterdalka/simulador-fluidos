/**
 * Camadas de desenho (5.10, D137): 256 camadas com número, descrição, cor,
 * estilo, espessura, "exibir" e "editar". A tabela de fábrica fica nas
 * opções do usuário; o projeto, as pastas e a página guardam só as camadas
 * que mudam o que vem de cima (`<drawing-layer>` de 19.2, com os atributos
 * do formato próprio). A camada 0 é a do quadro de desenho (não editável);
 * a 1 é a padrão dos objetos sem `layer-ref`.
 */
import { DEFAULT_LAYER, type DrawingLayer, readLayer, writeLayer, type XmlElement } from '@sf/document';
import { argbToCss, cssToArgb, type Dash } from '@sf/symbols';

export const LAYER_COUNT = 256;
export { DEFAULT_LAYER, FRAME_LAYER } from '@sf/document';

export interface LayerDef {
  /** Número da camada, como texto (0 a 255). */
  ident: string;
  name: string;
  /** Exibir: desligada, os objetos ficam invisíveis e não editáveis. */
  visible: boolean;
  /** Editar: desligada, os objetos ficam visíveis mas não selecionáveis. */
  editable: boolean;
  /** Cor (CSS) dos objetos da camada sem cor própria. */
  color?: string;
  /** Estilo e espessura das linhas de desenho sem atributo próprio. */
  dash?: Dash;
  width?: number;
}

export type LayerTable = ReadonlyMap<string, LayerDef>;

/** Tabela de fábrica: quadro (0), padrão (1) e as demais numeradas. */
export function factoryLayers(): LayerDef[] {
  return Array.from({ length: LAYER_COUNT }, (_, n) => ({
    ident: String(n),
    name: n === 0 ? 'Quadro de desenho' : n === 1 ? 'Padrão' : `Camada ${n}`,
    visible: true,
    editable: n !== 0,
  }));
}

/** Aplica as camadas de um nível (projeto, pasta, página) sobre a tabela de cima. */
export function applyLayers(base: readonly LayerDef[], over: readonly DrawingLayer[]): LayerDef[] {
  if (!over.length) return [...base];
  const byIdent = new Map(over.map((l) => [l.ident.trim(), l]));
  return base.map((b) => {
    const o = byIdent.get(b.ident);
    if (!o) return b;
    const next: LayerDef = { ...b };
    if (o.name !== undefined) next.name = o.name;
    if (o.visible !== undefined) next.visible = o.visible;
    if (o.editable !== undefined) next.editable = o.editable;
    if (o.color !== undefined) {
      if (o.color) next.color = argbToCss(o.color);
      else delete next.color;
    }
    if (o.dash !== undefined) next.dash = o.dash;
    if (o.width !== undefined) next.width = o.width;
    return next;
  });
}

/** Entrada de um nível para a camada `def`, só com o que difere de `base`; nada se igual. */
export function layerEntry(def: LayerDef, base: LayerDef): DrawingLayer | undefined {
  const e: DrawingLayer = { ident: def.ident, extra: [] };
  let changed = false;
  if (def.name !== base.name) ((e.name = def.name), (changed = true));
  if (def.visible !== base.visible) ((e.visible = def.visible), (changed = true));
  if (def.editable !== base.editable) ((e.editable = def.editable), (changed = true));
  if (def.color !== base.color) ((e.color = def.color ? cssToArgb(def.color) : ''), (changed = true));
  if (def.dash !== base.dash && def.dash) ((e.dash = def.dash), (changed = true));
  if (def.width !== base.width && def.width !== undefined) ((e.width = def.width), (changed = true));
  return changed ? e : undefined;
}

/** As entradas de um nível para que a tabela dele seja `table`, sobre `base`. */
export function layerEntries(table: readonly LayerDef[], base: readonly LayerDef[]): DrawingLayer[] {
  const out: DrawingLayer[] = [];
  table.forEach((def, i) => {
    const e = layerEntry(def, base[i] ?? def);
    if (e) out.push(e);
  });
  return out;
}

export const tableOf = (list: readonly LayerDef[]): LayerTable => new Map(list.map((l) => [l.ident, l]));

/** Camada de um objeto: `layer-ref`, ou a padrão. */
export const layerOf = (o: { layerRef?: string | undefined }): string => o.layerRef?.trim() || DEFAULT_LAYER;

/** Camadas de um nó do projeto: o elemento `<drawing-layers>` nas propriedades dele. */
export function nodeLayers(properties: readonly XmlElement[]): DrawingLayer[] {
  const section = properties.find((e) => e.name === 'drawing-layers');
  if (!section) return [];
  return section.children.filter((c): c is XmlElement => typeof c === 'object' && 'name' in c && c.name === 'drawing-layer').map(readLayer);
}

/** Propriedades do nó com as camadas trocadas (sem o elemento quando não há nenhuma). */
export function withNodeLayers(properties: readonly XmlElement[], layers: readonly DrawingLayer[]): XmlElement[] {
  const rest = properties.filter((e) => e.name !== 'drawing-layers');
  if (!layers.length) return rest;
  return [...rest, { name: 'drawing-layers', attrs: [], children: layers.map(writeLayer) }];
}
