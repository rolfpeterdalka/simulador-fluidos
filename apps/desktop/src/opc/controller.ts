/**
 * OPC UA na interface (13.1, 13.2, D162): liga e desliga o servidor do
 * processo principal e, a cada simulação, publica as variáveis, manda os
 * valores, recebe as escritas dos clientes e faz as ligações do cliente.
 * As escritas vindas de fora entram como valores externos (não voltam ao
 * documento); variável calculada não aceita escrita (8.8).
 */
import { Store } from '../app/store.ts';
import { type DesktopOpc, desktopApi } from '../desktop/api.ts';
import type { SimulationSession } from '../sim/session.ts';
import type { OpcSettings } from '../settings/settings.ts';
import { scaled } from './convert.ts';
import { linkVariables, pageLinks } from './links.ts';
import { nodeListCsv, type ServerVar, serverVariables, type VarSource } from './variables.ts';

export interface OpcStatus {
  state: 'off' | 'starting' | 'on' | 'error';
  url?: string;
  error?: string;
}

/** Intervalo mínimo entre dois envios de valores ao servidor (ms). */
const PUSH_MS = 50;

export class OpcController {
  readonly status = new Store<OpcStatus>({ state: 'off' });
  readonly #api: () => DesktopOpc | undefined;
  /** Arquivo da última lista de nós gravada. */
  lastNodeList?: string;

  constructor(api: () => DesktopOpc | undefined = () => desktopApi()?.opc) {
    this.#api = api;
  }

  get api(): DesktopOpc | undefined {
    return this.#api();
  }

  get available(): boolean {
    return this.#api() !== undefined;
  }

  /** Liga ou desliga o servidor; devolve o erro, se houver. */
  async setServer(on: boolean, port: number): Promise<string | undefined> {
    const api = this.#api();
    if (!api) return 'O servidor OPC UA funciona só no aplicativo de desktop.';
    if (on) this.status.set({ state: 'starting' });
    const r = await api.server(on, port);
    if (r.error) {
      this.status.set({ state: 'error', error: r.error });
      return r.error;
    }
    this.status.set(on && r.url ? { state: 'on', url: r.url } : { state: 'off' });
    return undefined;
  }
}

/** O que a ponte usa da sessão da simulação. */
export type OpcSession = Pick<SimulationSession, 'pages' | 'frames' | 'view' | 'warn' | 'setExternal' | 'value'>;

const sourceKey = (s: VarSource) => `${s.page}\u0000${s.ident}\u0000${s.kind === 'param' ? s.param : s.output}`;

/** Valor atual (SI) de uma variável da sessão. */
function read(session: OpcSession, s: VarSource): number | undefined {
  if (s.kind === 'param') return session.value({ page: s.page, ident: s.ident, param: s.param });
  return session.view?.values(s.page, s.ident)?.(s.output);
}

/** Liga a sessão ao OPC UA; devolve como desligar. */
export function watchOpc(session: OpcSession, opc: OpcController, settings: OpcSettings, project: string): (() => void) | undefined {
  const links = pageLinks(session.pages);
  const serving = opc.status.state.state === 'on';
  const api = opc.api;
  if (!api) {
    if (links.length) session.warn(['As ligações OPC UA funcionam só no aplicativo de desktop; a simulação segue sem elas (13.2).']);
    return undefined;
  }
  if (!serving && !links.length) return undefined;
  const offs: (() => void)[] = [];

  // Servidor (13.1).
  let vars: ServerVar[] = [];
  if (serving) {
    vars = serverVariables(session.pages, project || 'Projeto', settings, (s) => read(session, s) ?? 0);
    const byNode = new Map(vars.map((v) => [v.nodeId, v]));
    void api.publish(project || 'Projeto', vars).then((ns) => {
      if (ns === undefined || !settings.writeNodeList) return;
      void api.nodeList(nodeListCsv(vars, ns)).then((file) => {
        if (file) opc.lastNodeList = file;
      });
    });
    offs.push(
      api.onWritten((nodeId, value) => {
        const v = byNode.get(nodeId);
        if (v?.writable && v.source.kind === 'param') session.setExternal({ page: v.source.page, ident: v.source.ident, param: v.source.param }, value);
      }),
    );
  }

  // Cliente (13.2): os alvos de leitura precisam aceitar escrita.
  const usable = links.filter((l) => {
    if (l.direction === 'write') return true;
    const item = session.pages[l.page]?.state.scene.components.get(l.ident);
    const ok = linkVariables(item?.object.objectRef).find((v) => v.name === l.variable)?.writable === true;
    if (!ok) session.warn([`OPC UA: ${l.variable} de ${l.ident} é calculada e não pode ser escrita; a ligação com ${l.nodeId} foi ignorada.`]);
    return ok;
  });
  if (usable.length) {
    void api.watch(usable.map((l) => ({ url: l.url, nodeId: l.nodeId, read: l.direction === 'read' }))).then((problems) => {
      if (problems.length) session.warn(problems.map((p) => `OPC UA: ${p}`));
    });
    offs.push(
      api.onValue((i, value) => {
        const l = usable[i];
        if (l?.direction === 'read') session.setExternal({ page: l.page, ident: l.ident, param: l.variable }, scaled(value, l.factor, l.offset));
      }),
    );
  }
  // Ligações de escrita com a origem já resolvida (parâmetro ou grandeza calculada).
  const writes = usable.flatMap((l, i) => {
    if (l.direction !== 'write') return [];
    const item = session.pages[l.page]?.state.scene.components.get(l.ident);
    const output = linkVariables(item?.object.objectRef).find((v) => v.name === l.variable)?.output === true;
    const source: VarSource = output ? { kind: 'output', page: l.page, ident: l.ident, output: l.variable } : { kind: 'param', page: l.page, ident: l.ident, param: l.variable };
    return [{ l, i, source }];
  });

  const sent = new Map<string, number>();
  const linked = new Map<number, number>();
  let last = 0;
  offs.push(
    session.frames.subscribe(() => {
      const now = performance.now();
      if (now - last < PUSH_MS) return;
      last = now;
      if (vars.length) {
        const changed: [string, number][] = [];
        for (const v of vars) {
          const x = read(session, v.source);
          if (x === undefined || !Number.isFinite(x)) continue;
          const k = sourceKey(v.source);
          if (sent.get(k) !== x) {
            sent.set(k, x);
            changed.push([v.nodeId, x]);
          }
        }
        if (changed.length) api.values(changed);
      }
      for (const { l, i, source } of writes) {
        const x = read(session, source);
        if (x === undefined || !Number.isFinite(x)) continue;
        const y = scaled(x, l.factor, l.offset);
        if (linked.get(i) !== y) {
          linked.set(i, y);
          api.write(i, y);
        }
      }
    }),
  );

  return () => {
    for (const off of offs) off();
    if (serving) api.unpublish();
    if (usable.length) api.unwatch();
  };
}
