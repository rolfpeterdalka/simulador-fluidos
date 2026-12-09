/**
 * Web Worker de serviço do núcleo: carrega o WebAssembly e responde
 * consultas (classes implementadas e as saídas de sinal de cada uma, que
 * são as origens dos rótulos, 10.1). Cada simulação tem o seu próprio
 * worker (8.1, 8.4).
 */
import { loadCore } from '@sf/sim';
import type { FromCoreWorker, ToCoreWorker } from './protocol.ts';

const post = (m: FromCoreWorker) => self.postMessage(m);

self.onmessage = async (e: MessageEvent<ToCoreWorker>) => {
  const msg = e.data;
  if (msg.type !== 'init') return;
  try {
    const bytes = await (await fetch(msg.wasmUrl)).arrayBuffer();
    const core = await loadCore(bytes);
    const classes = core.classes();
    const outputs: Record<string, string[]> = {};
    for (const c of classes) {
      try {
        const out = core.describe({ id: 'x', class: c }).signals.filter((s) => s.dir === 'out').map((s) => s.name);
        if (out.length) outputs[c] = out;
      } catch {
        // Classe que só monta com configuração: sem a tabela, o núcleo avisa ao simular.
      }
    }
    post({ type: 'ready', classes, outputs });
  } catch (err) {
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
