/**
 * Módulo de E/S (13.4, D157): a ligação serial com o módulo SFIO e a ponte
 * com a simulação. Na partida da simulação, se houver componentes de E/S, o
 * programa procura o módulo nas portas já liberadas; sem módulo, avisa e a
 * simulação segue. Caindo a ligação, a simulação continua e o programa tenta
 * religar a cada 2 s; voltando o módulo, a comunicação volta.
 */
import { getClass } from '@sf/catalog';
import type { PageEditor } from '@sf/editor';
import { Store } from '../app/store.ts';
import type { SimulationSession } from '../sim/session.ts';
import { type Identity, ioLink, type IoLink, readAnalog, readDigital, writeAnalog, writeDigital } from './protocol.ts';
import { SerialLink, type SerialPortLike } from './serial.ts';

export interface IoStatus {
  state: 'off' | 'searching' | 'on' | 'lost';
  identity?: Identity;
}

interface SerialApi {
  getPorts(): Promise<SerialPortLike[]>;
  requestPort(): Promise<SerialPortLike>;
}

const serialApi = (): SerialApi | undefined => (typeof navigator === 'undefined' ? undefined : (navigator as { serial?: SerialApi }).serial);

/** Intervalo da leitura das entradas do módulo (ms). */
const POLL_MS = 50;
const RETRY_MS = 2000;

export class IoController {
  readonly status = new Store<IoStatus>({ state: 'off' });
  #link?: SerialLink;
  #retry?: ReturnType<typeof setInterval>;
  #api: () => SerialApi | undefined;

  constructor(api: () => SerialApi | undefined = serialApi) {
    this.#api = api;
  }

  get available(): boolean {
    return this.#api() !== undefined;
  }

  get link(): SerialLink | undefined {
    return this.#link && !this.#link.closed ? this.#link : undefined;
  }

  /** Escolher a porta (precisa de um clique do usuário no navegador). */
  async choosePort(): Promise<boolean> {
    const api = this.#api();
    if (!api) return false;
    let port: SerialPortLike;
    try {
      port = await api.requestPort();
    } catch {
      return false;
    }
    await this.disconnect();
    return this.#tryPorts([port]);
  }

  /** Liga com uma porta já liberada, se ainda não está ligado. */
  async ensure(): Promise<boolean> {
    if (this.link) return true;
    const api = this.#api();
    if (!api) return false;
    return this.#tryPorts(await api.getPorts().catch(() => []));
  }

  async #tryPorts(ports: readonly SerialPortLike[]): Promise<boolean> {
    if (this.status.state.state !== 'lost') this.status.set({ state: 'searching' });
    for (const port of ports) {
      const link = new SerialLink(port);
      const id = await link.open().catch(() => undefined);
      if (!id) continue;
      this.#link = link;
      link.onLost = () => {
        this.#link = undefined;
        this.status.set({ state: 'lost' });
        this.#startRetry();
      };
      this.#stopRetry();
      this.status.set({ state: 'on', identity: id });
      return true;
    }
    if (this.status.state.state !== 'lost') this.status.set({ state: 'off' });
    return false;
  }

  #startRetry(): void {
    this.#stopRetry();
    this.#retry = setInterval(() => void this.ensure(), RETRY_MS);
  }

  #stopRetry(): void {
    if (this.#retry !== undefined) clearInterval(this.#retry);
    this.#retry = undefined;
  }

  async disconnect(): Promise<void> {
    this.#stopRetry();
    const link = this.#link;
    this.#link = undefined;
    await link?.close();
    this.status.set({ state: 'off' });
  }
}

/** Componentes de E/S das páginas simuladas. `fromOne`: módulo e porta contados a partir de 1. */
export function ioLinks(pages: readonly PageEditor[], fromOne: boolean): IoLink[] {
  const out: IoLink[] = [];
  pages.forEach((editor, page) => {
    for (const [ident, item] of editor.state.scene.components) {
      const o = item.object;
      // O id do Anexo A (as classes analógicas são gravadas com o nome próprio) e os padrões do catálogo.
      const cls = o.objectRef ? getClass(o.objectRef) : undefined;
      const link = cls ? ioLink(page, ident, cls.id, (name) => o.parameters.find((p) => p.ident === name)?.value ?? cls.parameters.find((p) => p.ident === name)?.default) : undefined;
      if (!link) continue;
      out.push(fromOne ? { ...link, module: Math.max(0, link.module - 1), byte: Math.max(0, link.byte - 1) } : link);
    }
  });
  return out;
}

/** O que a ponte usa da sessão da simulação. */
export type IoSession = Pick<SimulationSession, 'pages' | 'frames' | 'view' | 'state' | 'warn' | 'setExternal'>;

/** Liga a sessão ao módulo: saídas a cada quadro, entradas a cada 50 ms. Devolve como desligar. */
export function watchIo(session: IoSession, io: IoController, fromOne: boolean): (() => void) | undefined {
  const links = ioLinks(session.pages, fromOne);
  if (!links.length) return undefined;
  if (!io.available) {
    session.warn(['Módulo de E/S: este ambiente não dá acesso a portas seriais; a simulação segue sem ele (13.4).']);
    return undefined;
  }
  void io.ensure().then((ok) => {
    if (!ok) session.warn(['Nenhum módulo de E/S encontrado: a simulação segue sem ele. Para escolher a porta, use Simulação > Módulo de E/S (13.4).']);
  });
  const sent = new Map<string, number>();
  const offFrames = session.frames.subscribe(() => {
    const link = io.link;
    const view = session.view;
    if (!link || !view) return;
    for (const l of links) {
      if (l.kind !== 'digital-out' && l.kind !== 'analog-out') continue;
      const read = view.values(l.page, l.ident);
      if (!read) continue;
      if (l.kind === 'digital-out') {
        const v = Math.max(0, Math.min(255, Math.round(read('BITMASK') ?? 0)));
        const key = `${l.page}:${l.ident}`;
        if (sent.get(key) !== v) {
          sent.set(key, v);
          link.send(writeDigital(l.module, l.byte, v));
        }
      } else {
        for (const ch of [0, 1]) {
          const v = read(`v${ch + 1}`) ?? 0;
          const key = `${l.page}:${l.ident}:${ch}`;
          const before = sent.get(key);
          if (before === undefined || Math.abs(before - v) >= 0.005) {
            sent.set(key, v);
            link.send(writeAnalog(l.module, ch, v));
          }
        }
      }
    }
  });
  let busy = false;
  const poll = setInterval(() => {
    const link = io.link;
    if (!link || busy || session.state.state.status !== 'running') return;
    busy = true;
    void (async () => {
      for (const l of links) {
        if (l.kind === 'digital-in') {
          const r = await link.request(readDigital(l.module, l.byte), (x) => x.kind === 'di' && x.module === l.module && x.byte === l.byte);
          if (r?.kind === 'di') session.setExternal({ page: l.page, ident: l.ident, param: 'BITMASK' }, r.value);
        } else if (l.kind === 'analog-in') {
          const r = await link.request(readAnalog(l.module), (x) => x.kind === 'ai' && x.module === l.module);
          if (r?.kind === 'ai') r.mv.slice(0, 4).forEach((mv, k) => session.setExternal({ page: l.page, ident: l.ident, param: `v${k + 1}` }, mv / 1000));
        }
      }
    })().finally(() => {
      busy = false;
    });
  }, POLL_MS);
  let wasLost = false;
  const offStatus = io.status.subscribe(() => {
    const s = io.status.state.state;
    if (s === 'lost' && !wasLost) session.warn(['O módulo de E/S se desligou; a simulação continua e o programa tenta religar.']);
    if (s === 'on') sent.clear();
    wasLost = s === 'lost';
  });
  return () => {
    offFrames();
    clearInterval(poll);
    offStatus();
    // Ao parar, as saídas do módulo desligam.
    const link = io.link;
    if (link) for (const l of links) if (l.kind === 'digital-out') link.send(writeDigital(l.module, l.byte, 0));
  };
}
