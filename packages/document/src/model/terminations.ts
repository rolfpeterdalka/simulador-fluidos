/**
 * Terminações de conector (5.6): a classe que faz o papel de cada uma, por
 * tipo de conector. O desenho (cena) e a simulação (tradução) usam a mesma.
 */
import type { ConnectorTermination } from './types.ts';

export const TERMINATION_CLASS: Readonly<Record<string, Partial<Record<ConnectorTermination, string>>>> = {
  pneumatic: { silencer: 'Pneu.Supply.Silencer', plug: 'Pneu.Supply.BlindPlug' },
  hydraulic: { plug: 'Hyd.Supply.BlindPlug' },
};

/** Classe da terminação num conector do tipo dado; ausente se o tipo não a aceita. */
export function terminationClass(type: string | undefined, kind: ConnectorTermination): string | undefined {
  return type ? TERMINATION_CLASS[type]?.[kind] : undefined;
}
