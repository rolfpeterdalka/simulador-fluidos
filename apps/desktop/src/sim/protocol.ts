/** Mensagens entre a interface e o Web Worker do núcleo. */

export type ToCoreWorker = { type: 'init'; wasmUrl: string };

/** `outputs`: saídas de sinal de cada classe (origens dos rótulos, 10.1). */
export type FromCoreWorker = { type: 'ready'; classes: string[]; outputs: Record<string, string[]> } | { type: 'error'; message: string };
