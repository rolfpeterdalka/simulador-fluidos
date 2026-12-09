/**
 * O GRAFCET junto do laço da simulação (12.6), dentro do worker. A cada
 * parada do núcleo (evento discreto, instante de temporizador, intervalo de
 * saída de 1 ms quando alguma condição lê o circuito) o motor avalia o
 * instante; no modo controle, as escritas vão para o núcleo como os
 * comandos do usuário e valem no mesmo instante (o núcleo trata os
 * parâmetros pendentes num evento em t), seguidas de nova avaliação até o
 * ponto fixo. Modelo proposto (D108): comparações de variáveis contínuas são
 * vistas nos instantes de saída (1 ms), não como cruzamentos de zero.
 */
import { Engine, type GrafcetFrame } from '@sf/grafcet';
import { frameLayout, type Simulation } from '@sf/sim';
import type { GrafcetSpec } from './sim-protocol.ts';

/** Intervalo de saída do núcleo (s): a grade das avaliações com leitura do circuito. */
const OUTPUT_INTERVAL = 1e-3;
/** Voltas máximas entre GRAFCET e núcleo num instante. */
const MAX_ROUNDS = 20;

export interface GrafcetOutcome {
  /** A situação ou alguma variável mudou. */
  changed: boolean;
  /** Ações (ident do elemento) que acabaram de falhar no monitoramento (12.8). */
  failed: string[];
  warnings: string[];
}

const paramKey = (component: string, param: string) => `${component}\u0000${param}`;

export class GrafcetRunner {
  readonly engine: Engine;
  readonly #spec: GrafcetSpec;
  readonly #slots: (number | undefined)[];
  readonly #params = new Map<string, number>();
  readonly #needsFrame: boolean;
  #frame?: Float64Array;

  constructor(spec: GrafcetSpec, sim: Simulation) {
    this.#spec = spec;
    this.engine = new Engine(spec.chart);
    const layout = frameLayout(sim.report);
    this.#slots = spec.bindings.map((b) => (b.kind === 'output' ? layout.get(b.component)?.outputs.get(b.output) : undefined));
    this.#needsFrame = spec.bindings.some((b) => b.kind === 'output');
    this.#resetParams();
  }

  #resetParams(): void {
    this.#params.clear();
    for (const b of this.#spec.bindings) if (b.kind === 'param') this.#params.set(paramKey(b.component, b.param), b.initial);
  }

  /** Parâmetro mudado pelo usuário: a leitura acompanha. */
  noteParam(component: string, param: string, value: number): void {
    const k = paramKey(component, param);
    if (this.#params.has(k)) this.#params.set(k, value);
  }

  #read = (i: number): number => {
    const b = this.#spec.bindings[i];
    if (!b) return Number.NaN;
    if (b.kind === 'param') return this.#params.get(paramKey(b.component, b.param)) ?? b.initial;
    const slot = this.#slots[i];
    return slot === undefined || !this.#frame ? Number.NaN : (this.#frame[slot] as number);
  };

  /** Próximo instante em que o GRAFCET precisa ser avaliado. */
  next(t: number): number {
    const grid = this.#spec.chart.readsExternal ? (Math.floor(t / OUTPUT_INTERVAL + 1e-6) + 1) * OUTPUT_INTERVAL : Number.POSITIVE_INFINITY;
    return Math.min(grid, this.engine.nextTime());
  }

  /** Partida (regra 11) ou Redefinir: situação inicial no instante atual. */
  start(sim: Simulation): GrafcetOutcome {
    this.#resetParams();
    return this.#rounds(sim, true);
  }

  /** Avalia o instante atual e, no controle, escreve até o ponto fixo. */
  settle(sim: Simulation): GrafcetOutcome {
    return this.#rounds(sim, false);
  }

  #rounds(sim: Simulation, start: boolean): GrafcetOutcome {
    const out: GrafcetOutcome = { changed: false, failed: [], warnings: [] };
    for (let round = 0; round < MAX_ROUNDS; round++) {
      if (this.#needsFrame) this.#frame = sim.frame();
      const r = start && round === 0 ? this.engine.start(sim.time, this.#read) : this.engine.evaluate(sim.time, this.#read);
      out.changed ||= r.changed;
      for (const a of r.failed) out.failed.push(this.#spec.chart.actions[a]?.id ?? String(a));
      if (!this.#spec.control || !r.writes.length) return out;
      for (const [i, value] of r.writes) {
        const b = this.#spec.bindings[i];
        if (b?.kind !== 'param') continue;
        try {
          sim.setParamByName(b.component, b.param, value);
          this.#params.set(paramKey(b.component, b.param), value);
        } catch (err) {
          out.warnings.push(`GRAFCET: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
      // Os parâmetros pendentes valem num evento no mesmo instante.
      sim.advance(sim.time, false);
    }
    out.warnings.push('GRAFCET: sem ponto fixo entre o GRAFCET e o circuito no mesmo instante');
    return out;
  }

  frame(): GrafcetFrame {
    return this.engine.frame();
  }
}
