/**
 * Conjunto de parâmetros inválido (5.14 nº 24): configuração de válvula ou
 * de cilindro que os editores de 5.7 recusariam e valores gravados que não
 * se leem. Parâmetros corrigidos (nº 25): fora da faixa do Anexo A, a
 * simulação usa o limite (a menos que a faixa seja ignorada, 4.8).
 */
import { getClass } from '@sf/catalog';
import { modelValues } from '@sf/circuit';
import { findObject } from '@sf/document';
import { pinCount } from '@sf/symbols';
import { fromSI } from '@sf/units';
import { editorConfigOf } from '../editor-config.ts';
import { cylinderIssue, isConfigurableCylinder, readCylinder } from '../properties/cylinder.ts';
import { type DisplayUnits, formatValue, type ModelHolder, parameterFields } from '../properties/params.ts';
import { isConfigurableValve, readValve, valveDomain, valveIssues } from '../properties/valve.ts';
import { lineName, listing, objectName } from './names.ts';
import type { Check, CheckContext, CheckMessage } from './types.ts';

interface Holder {
  /** Ident do objeto com o modelo (componente ou `<line>`). */
  ident: string;
  holder: ModelHolder;
  name: string;
  /** O que selecionar: o componente, ou a linha do objeto `<line>`. */
  objects: string[];
}

function holders(ctx: CheckContext): Holder[] {
  const out: Holder[] = [];
  for (const c of ctx.scene.components.values()) {
    if (c.object.objectRef && !c.graphic) out.push({ ident: c.ident, holder: c.object, name: objectName(c.object, c.ident), objects: [c.ident] });
  }
  for (const item of ctx.scene.items) {
    const ref = item.kind === 'line' ? item.object.lineRef : undefined;
    const l = ref ? findObject(ctx.page.objects, ref) : undefined;
    if (item.kind === 'line' && l?.kind === 'line' && l.objectRef) out.push({ ident: l.ident, holder: l, name: lineName(ctx, item), objects: [item.ident] });
  }
  return out;
}

const paramLabel = (classId: string | undefined, param: string) => (classId ? getClass(classId)?.parameters.find((p) => p.ident === param)?.label : undefined) || param;

export const invalidParameterSets: Check = (ctx) => {
  const out: CheckMessage[] = [];
  for (const h of holders(ctx)) {
    const cls = h.holder.objectRef;
    const issues: string[] = [];
    const o = ctx.scene.components.get(h.ident)?.object;
    if (o && cls && isConfigurableValve(cls)) {
      const error = valveIssues(valveDomain(cls), pinCount(cls), readValve(cls, editorConfigOf(o))).error;
      if (error) issues.push(error);
    }
    if (o && cls && isConfigurableCylinder(cls)) {
      const error = cylinderIssue(readCylinder(o));
      if (error) issues.push(error);
    }
    const unreadable = modelValues(h.ident, h.holder, true).invalid.map((id) => paramLabel(cls, id.slice(h.ident.length + 1)));
    if (unreadable.length) issues.push(`valor ilegível em ${listing(unreadable)}.`);
    for (const text of issues) out.push({ code: 'invalid-parameter-set', text: `${h.name}: ${text}`, objects: h.objects });
  }
  return out;
};

/** Valor em SI na unidade de exibição do parâmetro: "3 bar". */
function shown(holder: ModelHolder, param: string, si: number, units: DisplayUnits | undefined): string {
  const f = parameterFields([holder], units).find((x) => x.ident === param);
  if (!f?.unit || !f.quantity) return formatValue(si);
  return `${formatValue(fromSI(si, f.unit, f.context, f.quantity))} ${f.unit}`;
}

export const correctedParameters: Check = (ctx) => {
  if (ctx.ignoreRange) return [];
  const out: CheckMessage[] = [];
  for (const h of holders(ctx)) {
    for (const k of modelValues(h.ident, h.holder).corrections) {
      out.push({
        code: 'corrected-parameters',
        text: `${h.name}: ${k.label} ${shown(h.holder, k.param, k.value, ctx.units)} está fora da faixa; a simulação usa ${shown(h.holder, k.param, k.corrected, ctx.units)}.`,
        objects: h.objects,
      });
    }
  }
  return out;
};
