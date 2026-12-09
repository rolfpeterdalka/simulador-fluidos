/**
 * Tabela padrão das 256 camadas nas opções (4.8 Camadas, 5.10): cada camada
 * com todos os campos, para que a gravação das opções a mantenha inteira;
 * cor e estilo vazios valem "sem cor nem estilo da camada". É copiada para
 * cada projeto novo e vale para as páginas avulsas.
 */
import { factoryLayers, type LayerDef } from '@sf/editor';

export interface LayerSetting {
  name: string;
  visible: boolean;
  editable: boolean;
  /** Cor CSS; vazia: cada objeto com a sua. */
  color: string;
  /** dash, dot, dashdot; vazio: traço contínuo. */
  dash: string;
  /** Espessura em unidades de 0,25 mm; 0: a do objeto. */
  width: number;
}

export interface LayerSettings {
  table: Record<string, LayerSetting>;
  /** Colar mantém a camada original dos objetos; desligado, vão para a camada ativa. */
  keepOnPaste: boolean;
}

const settingOf = (l: LayerDef): LayerSetting => ({ name: l.name, visible: l.visible, editable: l.editable, color: l.color ?? '', dash: l.dash ?? '', width: l.width ?? 0 });

export function layerSettings(list: readonly LayerDef[]): Record<string, LayerSetting> {
  return Object.fromEntries(list.map((l) => [l.ident, settingOf(l)]));
}

export const defaultLayerSettings = (): LayerSettings => ({ table: layerSettings(factoryLayers()), keepOnPaste: true });

/** A tabela das opções como camadas (as que faltarem, de fábrica). */
export function layersOf(s: LayerSettings): LayerDef[] {
  return factoryLayers().map((f) => {
    const v = s.table[f.ident];
    if (!v) return f;
    const dash = v.dash === 'dash' || v.dash === 'dot' || v.dash === 'dashdot' ? v.dash : undefined;
    return { ident: f.ident, name: v.name, visible: v.visible, editable: v.editable, ...(v.color ? { color: v.color } : {}), ...(dash ? { dash } : {}), ...(v.width > 0 ? { width: v.width } : {}) };
  });
}
