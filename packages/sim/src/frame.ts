/**
 * Posições no quadro da interface (`Simulation.frame`, 8.4 e 8.7): depois
 * do tempo, cada componente do relatório ocupa saídas, esforços dos
 * conectores, fluxos dos conectores (positivo entrando, 3.1) e sinais.
 */
import type { AssemblyReport } from './types.ts';

export interface FrameSlot {
  /** Índice no quadro de cada saída, pelo nome. */
  outputs: ReadonlyMap<string, number>;
  /** Índice do esforço (pressão absoluta, tensão...) de cada conector com fluxo. */
  efforts: ReadonlyMap<string, number>;
  /** Índice do fluxo (vazão, corrente...) de cada conector com fluxo. */
  flows: ReadonlyMap<string, number>;
  /** Índice do valor de cada conector de sinal. */
  signals: ReadonlyMap<string, number>;
}

const indexed = (names: readonly string[], at: number) => new Map(names.map((n, i) => [n, at + i]));

/** Lugar de cada componente no quadro, pelo id. */
export function frameLayout(report: AssemblyReport): Map<string, FrameSlot> {
  const out = new Map<string, FrameSlot>();
  let at = 1;
  for (const c of report.components) {
    const no = c.outputs.length;
    const np = c.ports.length;
    out.set(c.id, {
      outputs: indexed(c.outputs, at),
      efforts: indexed(c.ports, at + no),
      flows: indexed(c.ports, at + no + np),
      signals: indexed(c.signals, at + no + 2 * np),
    });
    at += no + 2 * np + c.signals.length;
  }
  return out;
}
