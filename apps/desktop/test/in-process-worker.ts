/**
 * Worker da simulação no próprio processo do teste (8.4): o módulo de
 * `src/sim/sim-worker.ts` roda com o núcleo WASM, trocando as mensagens
 * pela fila de microtarefas. Um worker de cada vez, porque o módulo usa o
 * `self` global.
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, vi } from 'vitest';

export const wasm = new URL('../../../packages/sim/wasm/sf_core.wasm', import.meta.url);

type Listener = ((e: { data: unknown }) => void) | null;

export class InProcessWorker {
  onmessage: Listener = null;
  onerror: ((e: { message: string }) => void) | null = null;
  readonly #ready: Promise<{ onmessage: Listener }>;

  constructor() {
    const scope = {
      onmessage: null as Listener,
      postMessage: (data: unknown) => queueMicrotask(() => this.onmessage?.({ data })),
      close: () => undefined,
    };
    (globalThis as Record<string, unknown>).self = scope;
    this.#ready = (async () => {
      vi.resetModules();
      await import('../src/sim/sim-worker.ts');
      return scope;
    })();
  }

  postMessage(data: unknown): void {
    void this.#ready.then((scope) => scope.onmessage?.({ data }));
  }

  terminate(): void {}
}

/** Troca o Worker, o `location` e o `fetch` do arquivo WASM durante os testes do arquivo. */
export function useInProcessWorker(): void {
  const saved: Record<string, unknown> = {};
  beforeAll(() => {
    const g = globalThis as Record<string, unknown>;
    for (const k of ['Worker', 'self', 'location', 'fetch']) saved[k] = g[k];
    g.Worker = InProcessWorker;
    g.location ??= { href: 'http://localhost/' };
    const realFetch = globalThis.fetch;
    g.fetch = async (url: string | URL, init?: RequestInit) => (/sf_core\.wasm$/.test(String(url)) ? new Response(readFileSync(wasm)) : realFetch(url, init));
  });
  afterAll(() => {
    const g = globalThis as Record<string, unknown>;
    for (const [k, v] of Object.entries(saved)) g[k] = v;
  });
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function until<T>(f: () => T | undefined, what: string, ms = 20000): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    const v = f();
    if (v !== undefined && v !== false) return v;
    if (Date.now() > end) throw new Error(`esperando ${what}`);
    await sleep(5);
  }
}
