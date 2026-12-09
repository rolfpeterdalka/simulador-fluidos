/**
 * Carrega o núcleo em WebAssembly (core/wasm) e expõe as simulações.
 * Funciona no navegador (Web Worker) e no Node; quem chama fornece os bytes.
 */
import type { AssemblyReport, CircuitDesc, ComponentDesc, ComponentSpec, Samples, StopReason } from './types.ts';

/** Funções exportadas por core/wasm/src/lib.rs. */
interface Exports {
  memory: WebAssembly.Memory;
  sf_alloc(len: number): number;
  sf_free(ptr: number, len: number): void;
  sf_create(ptr: number, len: number): number;
  sf_destroy(h: number): void;
  sf_advance(h: number, tTarget: number, stopOnChange: number): number;
  sf_single_step(h: number): number;
  sf_run_until_state_change(h: number, tMax: number): number;
  sf_reset(h: number): number;
  sf_time(h: number): number;
  sf_set_param(h: number, index: number, value: number): number;
  sf_sample_width(h: number): number;
  sf_sample_total(h: number): number;
  sf_read_samples(h: number, from: number, max: number): number;
  sf_samples_ptr(h: number): number;
  sf_samples_first(h: number): number;
  sf_set_probe(h: number, interval: number): number;
  sf_probe_width(h: number): number;
  sf_probe_total(h: number): number;
  sf_read_probe(h: number, from: number, max: number): number;
  sf_probe_ptr(h: number): number;
  sf_probe_first(h: number): number;
  sf_take_warnings(h: number): number;
  sf_frame(h: number): number;
  sf_frame_ptr(h: number): number;
  sf_text_ptr(): number;
  sf_text_len(): number;
  sf_classes(): number;
  sf_describe(ptr: number, len: number): number;
}

export class SimulationError extends Error {
  override name = 'SimulationError';
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function readText(x: Exports): string {
  return decoder.decode(new Uint8Array(x.memory.buffer, x.sf_text_ptr() >>> 0, x.sf_text_len() >>> 0));
}

function errorText(x: Exports): string {
  try {
    return (JSON.parse(readText(x)) as { error?: string }).error ?? 'erro desconhecido no núcleo';
  } catch {
    return 'erro desconhecido no núcleo';
  }
}

export class Core {
  readonly #x: Exports;

  private constructor(x: Exports) {
    this.#x = x;
  }

  static async load(source: Uint8Array | ArrayBuffer | WebAssembly.Module): Promise<Core> {
    const instance =
      source instanceof WebAssembly.Module
        ? await WebAssembly.instantiate(source, {})
        : (await WebAssembly.instantiate(new Uint8Array(source), {})).instance;
    return new Core(instance.exports as unknown as Exports);
  }

  /** Classes de componente implementadas pelo núcleo. */
  classes(): string[] {
    this.#x.sf_classes();
    return JSON.parse(readText(this.#x)) as string[];
  }

  /**
   * Conectores, parâmetros (padrão em SI) e saídas de um componente com a sua
   * configuração, como o núcleo o monta. Lança SimulationError se a classe for
   * desconhecida ou a configuração inválida.
   */
  describe(desc: ComponentDesc): ComponentSpec {
    const x = this.#x;
    const bytes = encoder.encode(JSON.stringify(desc));
    const ptr = x.sf_alloc(bytes.length) >>> 0;
    new Uint8Array(x.memory.buffer, ptr, bytes.length).set(bytes);
    const ok = x.sf_describe(ptr, bytes.length);
    x.sf_free(ptr, bytes.length);
    if (ok === 0) throw new SimulationError(errorText(x));
    return JSON.parse(readText(x)) as ComponentSpec;
  }

  /**
   * Monta o circuito e dá a partida (8.2, 18.3). Sem `options.seed`, cada
   * partida sorteia uma semente nova (17.1). Lança SimulationError com a
   * mensagem do núcleo.
   */
  create(desc: CircuitDesc): Simulation {
    const x = this.#x;
    const seed = desc.options?.seed ?? Math.floor(Math.random() * 2 ** 32);
    const bytes = encoder.encode(JSON.stringify({ ...desc, options: { ...desc.options, seed } }));
    const ptr = x.sf_alloc(bytes.length) >>> 0;
    new Uint8Array(x.memory.buffer, ptr, bytes.length).set(bytes);
    const handle = x.sf_create(ptr, bytes.length) >>> 0;
    x.sf_free(ptr, bytes.length);
    if (handle === 0) throw new SimulationError(errorText(x));
    const reply = JSON.parse(readText(x)) as { report: AssemblyReport };
    return new Simulation(x, handle, reply.report);
  }
}

export const loadCore = (source: Uint8Array | ArrayBuffer | WebAssembly.Module): Promise<Core> => Core.load(source);

/** Uma simulação em andamento. Criada por `Core.create`. */
export class Simulation {
  readonly report: AssemblyReport;
  readonly #x: Exports;
  #h: number;

  constructor(x: Exports, handle: number, report: AssemblyReport) {
    this.#x = x;
    this.#h = handle;
    this.report = report;
  }

  #stop(code: number): StopReason {
    if (code === 0) return 'reached';
    if (code === 1) return 'stateChanged';
    if (code === -2) throw new SimulationError('simulação encerrada');
    throw new SimulationError(errorText(this.#x));
  }

  get time(): number {
    return this.#x.sf_time(this.#h);
  }

  /** Avança até `tTarget`; com `stopOnStateChange`, para na primeira mudança de estado (18.5). */
  advance(tTarget: number, stopOnStateChange = false): StopReason {
    return this.#stop(this.#x.sf_advance(this.#h, tTarget, stopOnStateChange ? 1 : 0));
  }

  singleStep(): StopReason {
    return this.#stop(this.#x.sf_single_step(this.#h));
  }

  runUntilStateChange(tMax: number): StopReason {
    return this.#stop(this.#x.sf_run_until_state_change(this.#h, tMax));
  }

  /** Volta ao estado inicial (8.1, "Redefinir"); os parâmetros ajustados continuam valendo. */
  reset(): void {
    this.#stop(this.#x.sf_reset(this.#h));
  }

  /** Muda um parâmetro pelo índice global; vale no próximo evento (8.4). */
  setParam(index: number, value: number): void {
    const code = this.#x.sf_set_param(this.#h, index, value);
    if (code !== 0) this.#stop(code);
  }

  setParamByName(component: string, param: string, value: number): void {
    const info = this.report.components.find((c) => c.id === component);
    const i = info?.params.indexOf(param) ?? -1;
    if (!info || i < 0) throw new SimulationError(`parâmetro desconhecido: ${component}.${param}`);
    this.setParam(info.paramBase + i, value);
  }

  get sampleWidth(): number {
    return this.#x.sf_sample_width(this.#h) >>> 0;
  }

  /** Amostras gravadas desde a partida (inclui as já descartadas do buffer circular). */
  get sampleTotal(): number {
    return this.#x.sf_sample_total(this.#h);
  }

  /** Copia até `max` amostras a partir do índice absoluto `from`. */
  readSamples(from: number, max: number): Samples {
    const x = this.#x;
    const count = x.sf_read_samples(this.#h, from, max) >>> 0;
    const width = this.sampleWidth;
    const ptr = x.sf_samples_ptr(this.#h) >>> 0;
    const data = new Float64Array(x.memory.buffer, ptr, count * width).slice();
    return { first: x.sf_samples_first(this.#h), width, count, data };
  }

  /**
   * Sonda rápida dos osciloscópios (9.4): grava as saídas de `probeColumns`
   * a cada `interval` segundos, com o passo máximo limitado a ele; sem
   * intervalo, desliga.
   */
  setProbe(interval: number | undefined): void {
    const code = this.#x.sf_set_probe(this.#h, interval !== undefined && interval > 0 ? interval : 0);
    if (code !== 0) this.#stop(code);
  }

  get probeWidth(): number {
    return this.#x.sf_probe_width(this.#h) >>> 0;
  }

  get probeTotal(): number {
    return this.#x.sf_probe_total(this.#h);
  }

  /** Como `readSamples`, para a sonda rápida. */
  readProbe(from: number, max: number): Samples {
    const x = this.#x;
    const count = x.sf_read_probe(this.#h, from, max) >>> 0;
    const width = this.probeWidth;
    const ptr = x.sf_probe_ptr(this.#h) >>> 0;
    const data = new Float64Array(x.memory.buffer, ptr, count * width).slice();
    return { first: x.sf_probe_first(this.#h), width, count, data };
  }

  /**
   * Quadro do instante atual para a interface (8.4, 8.7): o tempo e, por
   * componente do relatório, saídas, esforços e fluxos dos conectores e
   * sinais. Posições em `frameLayout(report)`.
   */
  frame(): Float64Array {
    const x = this.#x;
    const n = x.sf_frame(this.#h) >>> 0;
    return new Float64Array(x.memory.buffer, x.sf_frame_ptr(this.#h) >>> 0, n).slice();
  }

  /** Avisos acumulados desde a última leitura (8.8). */
  takeWarnings(): string[] {
    const n = this.#x.sf_take_warnings(this.#h);
    return n > 0 ? (JSON.parse(readText(this.#x)) as string[]) : [];
  }

  destroy(): void {
    this.#x.sf_destroy(this.#h);
    this.#h = 0;
  }
}
