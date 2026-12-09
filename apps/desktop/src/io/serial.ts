/**
 * Transporte do protocolo SFIO pela porta serial (Web Serial, também no
 * aplicativo de desktop): abrir, identificar, pedidos com resposta e escritas
 * sem resposta. Uma fila de espera por resposta, em ordem.
 */
import { BAUD_RATE, identify, type Identity, LineReader, parseReply, type Reply, REPLY_TIMEOUT } from './protocol.ts';

/** O que se usa da porta serial do navegador. */
export interface SerialPortLike {
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  readonly readable: ReadableStream<Uint8Array> | null;
  readonly writable: WritableStream<Uint8Array> | null;
}

interface Waiter {
  accept: (r: Reply) => boolean;
  done: (r: Reply | undefined) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class SerialLink {
  readonly #port: SerialPortLike;
  #reader?: ReadableStreamDefaultReader<Uint8Array>;
  #writer?: WritableStreamDefaultWriter<Uint8Array>;
  readonly #waiting: Waiter[] = [];
  readonly #lines = new LineReader();
  #closed = false;
  /** Chamado quando a leitura acaba sem ter fechado (cabo tirado). */
  onLost?: () => void;
  identity?: Identity;

  constructor(port: SerialPortLike) {
    this.#port = port;
  }

  /** Abre e pergunta quem é; sem módulo SFIO, fecha e devolve `undefined`. */
  async open(): Promise<Identity | undefined> {
    await this.#port.open({ baudRate: BAUD_RATE });
    this.#writer = this.#port.writable?.getWriter();
    this.#reader = this.#port.readable?.getReader();
    void this.#readLoop();
    const r = await this.request(identify(), (x) => x.kind === 'id');
    if (r?.kind !== 'id') {
      await this.close();
      return undefined;
    }
    this.identity = r.id;
    return r.id;
  }

  async #readLoop(): Promise<void> {
    const decoder = new TextDecoder();
    try {
      for (;;) {
        const got = await this.#reader?.read();
        if (!got || got.done) break;
        for (const line of this.#lines.push(decoder.decode(got.value, { stream: true }))) this.#dispatch(line);
      }
    } catch {
      // Porta sumiu.
    }
    if (!this.#closed) {
      this.#closed = true;
      for (const w of this.#waiting.splice(0)) {
        clearTimeout(w.timer);
        w.done(undefined);
      }
      this.onLost?.();
    }
  }

  #dispatch(line: string): void {
    const r = parseReply(line);
    if (!r) return;
    const i = this.#waiting.findIndex((w) => w.accept(r) || r.kind === 'err');
    if (i < 0) return;
    const [w] = this.#waiting.splice(i, 1);
    if (!w) return;
    clearTimeout(w.timer);
    w.done(r);
  }

  /** Escreve sem esperar resposta (DO, AO). */
  send(line: string): void {
    if (this.#closed || !this.#writer) return;
    this.#writer.write(new TextEncoder().encode(line)).catch(() => undefined);
  }

  /** Escreve e espera a resposta aceita (ou nada, no tempo limite). */
  request(line: string, accept: (r: Reply) => boolean): Promise<Reply | undefined> {
    if (this.#closed) return Promise.resolve(undefined);
    return new Promise((done) => {
      const w: Waiter = {
        accept,
        done,
        timer: setTimeout(() => {
          const i = this.#waiting.indexOf(w);
          if (i >= 0) this.#waiting.splice(i, 1);
          done(undefined);
        }, REPLY_TIMEOUT),
      };
      this.#waiting.push(w);
      this.send(line);
    });
  }

  get closed(): boolean {
    return this.#closed;
  }

  async close(): Promise<void> {
    this.#closed = true;
    for (const w of this.#waiting.splice(0)) {
      clearTimeout(w.timer);
      w.done(undefined);
    }
    try {
      await this.#reader?.cancel();
      this.#reader?.releaseLock();
      this.#writer?.releaseLock();
      await this.#port.close();
    } catch {
      // Já fechada.
    }
  }
}
