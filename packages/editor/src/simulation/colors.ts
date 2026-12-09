/**
 * Cores das linhas pelo estado na simulação (8.7). Escolha própria; as
 * opções (4.8, página Cores das linhas) poderão trocá-las.
 */
import type { LineState } from '@sf/circuit';

export type LineColors = Readonly<Record<string, Readonly<Partial<Record<LineState, string>>>>>;

export const LINE_COLORS: LineColors = {
  pneumatic: { idle: '#6f9bd8', pressure: '#0d3b8c', vacuum: '#2a8a4a' },
  hydraulic: { idle: '#4f86d6', pressure: '#c62828', vapour: '#e67e00' },
  electric: { idle: '#202020', current: '#d32f2f' },
  digital: { idle: '#1e56b0', high: '#d32f2f' },
};

/** Cor da linha do tipo `type` no estado dado; ausente, a cor de sempre. */
export function lineStateColor(type: string | undefined, state: LineState, colors: LineColors = LINE_COLORS): string | undefined {
  return type ? colors[type]?.[state] : undefined;
}
