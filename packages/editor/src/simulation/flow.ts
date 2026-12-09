/**
 * Animação de fluxo (8.7, RECOMENDADO): seta no meio de cada segmento no
 * sentido do fluxo e "esteira" de traços que andam ao longo da linha.
 * Modelo proposto (D118): a velocidade dos traços é
 * `BELT_SPEED · log(1 + |q|/q_ref)`, parada abaixo de 0,1 % de `q_ref`; a
 * mesma margem decide se a linha tem sentido de fluxo. Vazões de referência
 * em SI: pneumática 2·10⁻³ kg/s (cerca de 100 l/min nas condições normais),
 * hidráulica 10 l/min, elétrica 0,1 A.
 */
import type { LineItem } from '../scene.ts';

export const FLOW_REFERENCE: Readonly<Record<string, number>> = {
  pneumatic: 2e-3,
  hydraulic: 10 / 60_000,
  electric: 0.1,
};

/** Fração da vazão de referência abaixo da qual a linha fica parada. */
export const FLOW_STOP = 1e-3;
/** Velocidade dos traços em `q = q_ref·(e − 1)`, em unidades da página (0,25 mm) por segundo. */
export const BELT_SPEED = 40;
/** Traço e intervalo da esteira, em unidades da página. */
export const BELT_DASH: readonly [number, number] = [3, 5];
const BELT_PERIOD = BELT_DASH[0] + BELT_DASH[1];

/** Fluxo de uma linha visto pelo desenho: sentido (+1 de con1 para con2) e fase da esteira, se animada. */
export interface LineFlow {
  dir: 1 | -1;
  /** Deslocamento dos traços ao longo da linha, em unidades; ausente, sem esteira. */
  phase?: number;
}

/** Fluxo com sentido: acima da margem de parada da referência do domínio. */
export function flowing(q: number | undefined, type: string | undefined): q is number {
  const ref = type ? FLOW_REFERENCE[type] : undefined;
  return q !== undefined && ref !== undefined && Math.abs(q) >= FLOW_STOP * ref;
}

/** Velocidade dos traços (unidades por segundo, com o sinal do fluxo). */
export function beltSpeed(q: number, type: string | undefined): number {
  const ref = type ? FLOW_REFERENCE[type] : undefined;
  if (ref === undefined || !flowing(q, type)) return 0;
  return Math.sign(q) * BELT_SPEED * Math.log1p(Math.abs(q) / ref);
}

/**
 * Fases da esteira das linhas de uma página: cada desenho avança a fase de
 * cada linha pela velocidade do fluxo atual e o tempo de relógio desde o
 * desenho anterior; parada (simulação pausada), a fase fica.
 */
export class FlowBelt {
  /** Fase de cada linha e o avanço do relógio em que ela foi calculada. */
  readonly #phase = new Map<string, { at: number; phase: number }>();
  #last?: number;
  #dt = 0;
  #tick = 0;

  /**
   * Avança o relógio da esteira até `now` (ms); `running` falso congela as
   * fases. Duas janelas da mesma página no mesmo instante avançam uma vez só.
   */
  tick(now: number, running: boolean): void {
    if (running && now === this.#last) return;
    this.#dt = running && this.#last !== undefined ? Math.min(0.25, Math.max(0, (now - this.#last) / 1000)) : 0;
    this.#last = running ? now : undefined;
    this.#tick++;
  }

  /** Fase da linha no último `tick`, pelo fluxo `q` (SI) ao longo dela. */
  phase(line: Pick<LineItem, 'ident' | 'type'>, q: number): number {
    const old = this.#phase.get(line.ident);
    if (old?.at === this.#tick) return old.phase;
    const phase = ((old?.phase ?? 0) + beltSpeed(q, line.type) * this.#dt) % BELT_PERIOD;
    this.#phase.set(line.ident, { at: this.#tick, phase });
    return phase;
  }
}
