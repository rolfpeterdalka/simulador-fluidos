/** Criação de componentes a partir do catálogo (Anexo A). */
import { fileIdOf, fluidContextOf, getClass, getVariants, type ClassInfo, type ParameterInfo } from '@sf/catalog';
import { fromSI, resolveUnit, type FluidContext } from '@sf/units';
import { formatNumber } from '../format/values.ts';
import { setDefined } from '../format/attrs.ts';
import type { ComponentObject } from './types.ts';

export interface NewComponentOptions {
  ident: string;
  x1?: number;
  y1?: number;
  width?: number;
  height?: number;
  symbolRef?: string;
  layerRef?: string;
  /** Variante do Anexo A (mesmo id, outros padrões); padrão 0. */
  variant?: number;
}

/** Valor e unidade com que um parâmetro é gravado no arquivo. */
export interface StoredValue {
  value: string;
  /** Presente para reais com unidade (`<const>`); ausente para `<parameter>`. */
  unit?: string;
}

/** Arredonda ruído de ponto flutuante das conversões (12 algarismos significativos). */
export function cleanNumber(v: number): string {
  return formatNumber(Number(v.toPrecision(12)));
}

/**
 * Padrão de um parâmetro como é gravado: reais com unidade vão na unidade do
 * modelo (4.9); se a unidade do modelo não for da mesma grandeza que a de
 * tela (caso "% / V" dos amplificadores operacionais), grava na de tela.
 */
export function defaultStoredValue(p: ParameterInfo, context: FluidContext): StoredValue {
  if (p.type !== 'Real' || !p.unit) return { value: p.default };
  const q = p.si?.quantity;
  const model = p.modelUnit;
  if (q && model && p.si?.default !== undefined && resolveUnit(model, context, q)) {
    return { value: cleanNumber(fromSI(p.si.default, model, context, q)), unit: model };
  }
  return { value: p.default, unit: p.unit };
}

function entryOf(classId: string, variant: number): ClassInfo {
  if (!getClass(classId)) throw new Error(`classe desconhecida: ${classId}`);
  const v = getVariants(classId)[variant];
  if (!v) throw new Error(`variante ${variant} inexistente em ${classId}`);
  return v;
}

/**
 * Componente novo com todos os parâmetros da classe gravados (docs/decisoes.md)
 * e os conectores ligados à camada estática do símbolo.
 */
export function createComponent(classId: string, o: NewComponentOptions): ComponentObject {
  const cls = entryOf(classId, o.variant ?? 0);
  const context = fluidContextOf(cls.domains);
  const c: ComponentObject = {
    kind: 'component',
    ident: o.ident,
    x1: o.x1 ?? 0,
    y1: o.y1 ?? 0,
    width: o.width ?? 0,
    height: o.height ?? 0,
    objectRef: fileIdOf(cls),
    parameters: [],
    consts: [],
    outputs: [],
    connectors: cls.connectors.map((k) => ({ ident: k.ident, conRef: `StaticLayer.${k.label}` })),
    states: [],
    userData: [],
    extraChildren: [],
    extra: [],
  };
  setDefined(c, 'symbolRef', o.symbolRef);
  setDefined(c, 'layerRef', o.layerRef);
  for (const p of cls.parameters) {
    const v = defaultStoredValue(p, context);
    if (v.unit !== undefined) c.consts.push({ ident: p.ident, value: v.value, unit: v.unit });
    else c.parameters.push({ ident: p.ident, value: v.value });
  }
  return c;
}
