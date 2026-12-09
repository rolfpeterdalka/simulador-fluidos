/** Avisos de leitura que dependem do catálogo e da tabela de unidades (19.2, 19.7). */
import { fluidContextOf, getClass } from '@sf/catalog';
import { quantityOf, type FluidContext } from '@sf/units';
import { walkObjects } from '../model/objects.ts';
import { propertyWarnings } from '../model/properties.ts';
import type { CircuitPage, ConstValue, LoadWarning } from '../model/types.ts';

function contextOf(classId: string | undefined): FluidContext {
  const cls = classId ? getClass(classId) : undefined;
  return cls ? fluidContextOf(cls.domains) : 'none';
}

function checkConsts(consts: readonly ConstValue[], context: FluidContext, ident: string, out: LoadWarning[]): void {
  for (const c of consts) {
    if (c.unit && quantityOf(c.unit, context) === undefined) {
      out.push({ kind: 'unknown-unit', objectIdent: ident, message: `unidade desconhecida "${c.unit}" em ${ident}.${c.ident}; o texto é preservado` });
    }
  }
}

/** Unidades desconhecidas em componentes, linhas, falhas e propriedades. */
export function unitWarnings(page: CircuitPage): LoadWarning[] {
  const out = propertyWarnings(page.properties);
  const contexts = new Map<string, FluidContext>();
  for (const o of walkObjects(page.objects)) {
    if (o.kind !== 'component' && o.kind !== 'line') continue;
    const context = contextOf(o.objectRef);
    contexts.set(o.ident, context);
    checkConsts(o.consts, context, o.ident, out);
  }
  for (const f of page.failureConfigurations) {
    for (const cf of f.components) checkConsts(cf.consts, contexts.get(cf.ident) ?? 'none', cf.ident, out);
  }
  return out;
}
