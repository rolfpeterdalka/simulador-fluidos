/**
 * Acrescenta aos parâmetros e aos parâmetros de falha os valores em SI
 * (padrão, mínimo e máximo), usados pelo núcleo e pelos testes sem precisar
 * de tabela de unidades.
 */
import { resolveUnit } from '@sf/units';
import { fluidContextOf } from '@sf/catalog/context';
import type { ClassInfo, SiValues } from '@sf/catalog/types';

type Context = ReturnType<typeof fluidContextOf>;

export interface SiReport {
  /** Unidade desconhecida -> número de parâmetros. */
  unknownUnits: Map<string, number>;
  /** "classe.parâmetro: tela / modelo" quando as duas unidades não são da mesma grandeza. */
  incompatible: string[];
}

const NUMERIC = new Set(['Real', 'Integer']);

export function addSiValues(cls: ClassInfo, report: SiReport): void {
  const context = fluidContextOf(cls.domains);
  for (const p of cls.parameters) {
    if (!p.unit || !NUMERIC.has(p.type)) continue;
    const si = siValues(p.unit, p, context, report);
    if (!si) continue;
    if (p.modelUnit && !resolveUnit(p.modelUnit, context, si.quantity)) {
      report.incompatible.push(`${cls.id}.${p.ident}: ${p.unit} / ${p.modelUnit}`);
    }
    p.si = si;
  }
  for (const p of cls.failureParameters) {
    if (!p.unit) continue;
    const si = siValues(p.unit, p, context, report);
    if (si) p.si = si;
  }
}

function siValues(unit: string, p: { default: string; min?: string; max?: string }, context: Context, report: SiReport): SiValues | undefined {
  const def = resolveUnit(unit, context);
  if (!def) {
    report.unknownUnits.set(unit, (report.unknownUnits.get(unit) ?? 0) + 1);
    return undefined;
  }
  const conv = (s: string | undefined): number | undefined => {
    if (s === undefined || s.trim() === '') return undefined;
    const v = Number(s);
    return Number.isFinite(v) ? def.factor * v + def.offset : undefined;
  };
  const si: SiValues = { quantity: def.quantity };
  const d = conv(p.default);
  const lo = conv(p.min);
  const hi = conv(p.max);
  if (d !== undefined) si.default = d;
  if (lo !== undefined) si.min = lo;
  if (hi !== undefined) si.max = hi;
  return si;
}
