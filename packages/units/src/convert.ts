import { quantity, resolveUnit, type FluidContext, type UnitDef } from './table.ts';

export class UnknownUnitError extends Error {
  readonly unit: string;
  constructor(unit: string, detail = '') {
    super(`unidade desconhecida: "${unit}"${detail ? ` (${detail})` : ''}`);
    this.unit = unit;
  }
}

function mustResolve(unit: string, context: FluidContext, inQuantity?: string): UnitDef {
  const def = resolveUnit(unit, context, inQuantity);
  if (!def) throw new UnknownUnitError(unit, inQuantity ? `na grandeza ${inQuantity}` : '');
  return def;
}

/** Converte um valor na unidade dada para SI. */
export function toSI(value: number, unit: string, context: FluidContext = 'none', inQuantity?: string): number {
  const d = mustResolve(unit, context, inQuantity);
  return d.factor * value + d.offset;
}

/** Converte um valor SI para a unidade dada. */
export function fromSI(valueSI: number, unit: string, context: FluidContext = 'none', inQuantity?: string): number {
  const d = mustResolve(unit, context, inQuantity);
  return (valueSI - d.offset) / d.factor;
}

/** Como toSI, mas devolve undefined para unidade desconhecida. */
export function tryToSI(value: number, unit: string, context: FluidContext = 'none'): number | undefined {
  const d = resolveUnit(unit, context);
  return d ? d.factor * value + d.offset : undefined;
}

/**
 * Converte entre duas unidades da mesma grandeza. A grandeza é a da unidade de
 * origem; a de destino é procurada nela (por isso "1/s" vira rotações por
 * segundo quando a origem é "1/min").
 */
export function convert(value: number, from: string, to: string, context: FluidContext = 'none'): number {
  const src = mustResolve(from, context);
  const dst = resolveUnit(to, context, src.quantity);
  if (!dst) throw new UnknownUnitError(to, `incompatível com ${from} (${src.quantity})`);
  return (src.factor * value + src.offset - dst.offset) / dst.factor;
}

/** Grandeza física de uma unidade, ou undefined se desconhecida. */
export function quantityOf(unit: string, context: FluidContext = 'none'): string | undefined {
  return resolveUnit(unit, context)?.quantity;
}

/** Unidade SI de uma grandeza. */
export function siUnitOf(quantityName: string): string | undefined {
  return quantity(quantityName)?.si;
}

/**
 * Pressão relativa (manométrica) a partir da absoluta. Toda pressão mostrada
 * na tela é relativa à pressão atmosférica da página (3.1).
 */
export function gaugePressure(absolutePa: number, atmosphericPa: number): number {
  return absolutePa - atmosphericPa;
}

/** Pressão absoluta a partir da relativa. */
export function absolutePressure(gaugePa: number, atmosphericPa: number): number {
  return gaugePa + atmosphericPa;
}
