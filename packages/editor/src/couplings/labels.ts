/**
 * Rótulos de ligação na página (3.5, 10.6): o texto sob o mouse, os rótulos
 * em uso por tipo de conector (sugestões dos diálogos) e os conectores que
 * podem ser o principal de um secundário (5.12).
 */
import { DISTANCE_RULE, LABEL_TYPES, normalizeLabel } from '@sf/circuit';
import { bindingIndex } from '@sf/document';
import { contains, type Point } from '../geometry.ts';
import { type ComponentItem, components, type PlacedConnector, type Scene } from '../scene.ts';
import { shortName } from '../check/names.ts';

/** Conector de um componente da página. */
export interface ConnectorRef {
  ident: string;
  key: string;
}

/** Rótulo de cima sob o ponto: o retângulo do texto, com margem. */
export function linkLabelAt(scene: Scene, p: Point, margin = 0): { item: ComponentItem; connector: PlacedConnector } | undefined {
  let found: { item: ComponentItem; connector: PlacedConnector } | undefined;
  for (const item of components(scene.items)) {
    if (scene.frozen.has(item.ident)) continue;
    for (const connector of item.connectors) if (connector.link && contains(connector.link.bounds, p, margin)) found = { item, connector };
  }
  return found;
}

/** Um conector lógico com o rótulo dele. */
export interface LabelUse extends ConnectorRef {
  type: string;
  /** Rótulo como gravado (vazio sem rótulo). */
  text: string;
  /** Identificação do componente, ou o ident. */
  owner: string;
  /** Vínculo ao principal (5.12), se houver. */
  link?: string;
}

/** Conectores lógicos da página (os de dentro de grupos também), com o rótulo de cada um. */
export function labelUses(scene: Scene): LabelUse[] {
  const out: LabelUse[] = [];
  for (const item of scene.components.values()) {
    if (item.graphic) continue;
    const o = item.object;
    for (const c of item.connectors) {
      if (!LABEL_TYPES.has(c.type)) continue;
      const b = o.connectors[bindingIndex(o.connectors, c.key)];
      const text = o.objectRef === DISTANCE_RULE ? rulerLabel(item, c.name) : (b?.label ?? '');
      out.push({ ident: item.ident, key: c.key, type: c.type, text: text.trim(), owner: shortName(o, item.ident), ...(b?.labelLink ? { link: b.labelLink } : {}) });
    }
  }
  return out;
}

/** Rótulo da marca S1..S6 de uma régua: o parâmetro label1..label6. */
function rulerLabel(item: ComponentItem, name: string): string {
  const k = /^S([1-6])$/.exec(name)?.[1];
  return (k && item.object.parameters.find((p) => p.ident === `label${k}`)?.value) || '';
}

/** Rótulos em uso para um tipo de conector, sem repetir, em ordem alfabética (sugestões). */
export function labelsInUse(scene: Scene, type: string): string[] {
  const seen = new Map<string, string>();
  for (const u of labelUses(scene)) if (u.type === type && u.text && !seen.has(normalizeLabel(u.text))) seen.set(normalizeLabel(u.text), u.text);
  return [...seen.values()].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));
}

/**
 * Conectores que podem ser o principal de um conector (5.12): os do mesmo
 * tipo em outros componentes, que não sejam eles mesmos secundários
 * vinculados nem marcas da régua.
 */
export function mainCandidates(scene: Scene, of: ConnectorRef): LabelUse[] {
  const type = scene.components.get(of.ident)?.connectors.find((c) => c.key === of.key)?.type;
  if (!type) return [];
  return labelUses(scene).filter((u) => u.type === type && u.ident !== of.ident && !u.link && scene.components.get(u.ident)?.object.objectRef !== DISTANCE_RULE);
}
