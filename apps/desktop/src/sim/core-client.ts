/** Lado da interface do worker de serviço do núcleo. */
import wasmUrl from '@sf/sim/wasm/sf_core.wasm?url';
import { catalogIdFor } from '@sf/catalog';
import { Store } from '../app/store.ts';
import type { FromCoreWorker, ToCoreWorker } from './protocol.ts';

export interface CoreState {
  status: 'loading' | 'ready' | 'error';
  /** Classes que o núcleo sabe simular. */
  classes: ReadonlySet<string>;
  /** Saídas de sinal de cada classe: as origens dos rótulos (10.1). */
  outputs?: ReadonlyMap<string, ReadonlySet<string>>;
  error?: string;
}

export class CoreClient {
  readonly state = new Store<CoreState>({ status: 'loading', classes: new Set() });

  /** Origens dos rótulos para a verificação do desenho; sem o núcleo pronto, nenhuma. */
  get signalOut(): ((classId: string, connector: string) => boolean) | undefined {
    const outputs = this.state.state.outputs;
    // O núcleo registra as classes mascaradas pelo id do catálogo (D129).
    return outputs ? (c, k) => outputs.get(catalogIdFor(c) ?? c)?.has(k) === true : undefined;
  }

  start(): void {
    const worker = new Worker(new URL('./core-worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<FromCoreWorker>) => {
      const m = e.data;
      if (m.type === 'ready') this.state.set({ status: 'ready', classes: new Set(m.classes), outputs: new Map(Object.entries(m.outputs).map(([c, o]) => [c, new Set(o)])) });
      else this.state.set({ status: 'error', classes: new Set(), error: m.message });
    };
    worker.onerror = (e) => this.state.set({ status: 'error', classes: new Set(), error: e.message });
    const init: ToCoreWorker = { type: 'init', wasmUrl: new URL(wasmUrl, location.href).href };
    worker.postMessage(init);
  }
}
