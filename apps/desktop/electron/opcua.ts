/**
 * OPC UA no processo principal (13.1, 13.2, D162), pela biblioteca
 * node-opcua (MIT). Sem nada do Electron aqui: os testes rodam no Node.
 *
 * Servidor: liga com a opção da página Simulação; a cada simulação a
 * interface publica as variáveis (pasta do projeto, pastas dos componentes,
 * variáveis) e manda os valores a cada quadro; as escritas dos clientes
 * voltam para a interface, que confere se a variável aceita escrita.
 *
 * Cliente: uma ligação por servidor, com assinatura para as variáveis lidas
 * e escrita sob pedido; o tipo de cada nó é lido uma vez para converter.
 *
 * Certificados próprios em `pki/servidor` e `pki/cliente` (pastas
 * `trusted` e `rejected` da pilha); ver `docs/opc-ua.md`.
 */
import { hostname } from 'node:os';
import { join } from 'node:path';
import * as ns from 'node-opcua';
import { EXTERNAL_TYPES, type ExternalType, type SimType, toNumber, toType } from '../src/opc/convert.ts';
import type { ClientLink, OpcNode, OpcServerInfo, OpcVariable, ServerStart } from '../src/opc/types.ts';

export type { ClientLink, OpcNode, OpcServerInfo, OpcVariable, ServerStart };

// No Node, o pacote CommonJS chega inteiro em `default`; no pacote do Electron, como espaço de nomes.
const o = ((ns as unknown as { default?: typeof ns }).default ?? ns) as typeof ns;

export const APP_NAME = 'Simulador de circuitos';
export const DEFAULT_PORT = 4840;
const URI = 'urn:simulador-de-circuitos';

/** Espaço de nomes das variáveis da simulação, separado dos nós do próprio servidor. */
export const VARIABLES_URI = `${URI}:variaveis`;
/** Primeiro número das pastas no modo numérico; as variáveis ficam abaixo. */
export const FOLDER_NUMBERS = 1_000_000;
const dataTypeOf = (t: SimType) => (t === 'Double' ? o.DataType.Double : t === 'Int32' ? o.DataType.Int32 : o.DataType.Boolean);

export class OpcServerHost {
  readonly #pki: string;
  #server?: ns.OPCUAServer;
  #root?: ns.UAObject;
  #namespace?: ns.Namespace;
  readonly #values = new Map<string, number>();
  readonly #writable = new Set<string>();
  /** Escrita de um cliente numa variável que aceita escrita. */
  onWrite?: (nodeId: string, value: number) => void;
  url?: string;

  constructor(pkiRoot: string) {
    this.#pki = pkiRoot;
  }

  /** Índice do espaço de nomes das variáveis (o NodeId completo é `ns=<índice>;…`). */
  get namespaceIndex(): number | undefined {
    return this.#namespace?.index;
  }

  get running(): boolean {
    return this.#server !== undefined;
  }

  async start({ port }: ServerStart): Promise<string> {
    await this.stop();
    const certificates = new o.OPCUACertificateManager({ rootFolder: join(this.#pki, 'servidor'), automaticallyAcceptUnknownCertificate: false });
    const server = new o.OPCUAServer({
      port,
      serverCertificateManager: certificates,
      buildInfo: { productName: APP_NAME, manufacturerName: APP_NAME, productUri: URI },
      serverInfo: { applicationName: { text: APP_NAME, locale: 'pt-BR' }, applicationUri: o.makeApplicationUrn(hostname(), 'SimuladorDeCircuitos'), productUri: URI },
      allowAnonymous: true,
      securityModes: [o.MessageSecurityMode.None, o.MessageSecurityMode.Sign, o.MessageSecurityMode.SignAndEncrypt],
      securityPolicies: [o.SecurityPolicy.None, o.SecurityPolicy.Basic256Sha256],
    });
    await server.initialize();
    this.#namespace = server.engine.addressSpace?.registerNamespace(VARIABLES_URI);
    await server.start();
    this.#server = server;
    this.url = `opc.tcp://localhost:${port}`;
    return this.url;
  }

  /** Troca as variáveis publicadas (uma simulação nova). */
  publish(project: string, vars: readonly OpcVariable[]): void {
    const server = this.#server;
    if (!server) return;
    this.unpublish();
    const space = server.engine.addressSpace;
    if (!space) return;
    const namespace = this.#namespace;
    if (!namespace) return;
    const fullId = (nodeId: string) => `ns=${namespace.index};${nodeId}`;
    // Pastas no modo textual: a pasta do componente tem o identificador da variável sem o nome
    // (`s=U1.v` fica em `s=U1`) e a do projeto, o primeiro trecho quando os identificadores são
    // detalhados; senão, número automático. No modo numérico, uma faixa própria, longe das variáveis.
    const textual = vars.every((v) => v.nodeId.startsWith('s='));
    let folderNumber = FOLDER_NUMBERS;
    const prefix = (id: string) => id.slice(0, id.lastIndexOf('.'));
    const heads = new Set(vars.map((v) => v.nodeId.slice(0, v.nodeId.indexOf('.') + 1)));
    const detailedRoot = textual && vars.length > 0 && heads.size === 1 && vars.every((v) => v.nodeId.split('.').length > 2) ? [...heads][0]?.slice(0, -1) : undefined;
    const rootId = textual ? (detailedRoot ? { nodeId: fullId(detailedRoot) } : {}) : { nodeId: fullId(`i=${folderNumber++}`) };
    const root = namespace.addFolder(space.rootFolder.objects, { browseName: project, ...rootId });
    this.#root = root;
    const folders = new Map<string, ns.UAObject>();
    const folderOf = (v: OpcVariable): ns.UAObject => {
      let parent = root;
      const path = v.folders;
      for (let i = 1; i < path.length; i++) {
        const key = path.slice(0, i + 1).join('\u0000');
        let f = folders.get(key);
        if (!f) {
          const last = i === path.length - 1;
          const id = textual ? (last ? { nodeId: fullId(prefix(v.nodeId)) } : {}) : { nodeId: fullId(`i=${folderNumber++}`) };
          f = namespace.addFolder(parent, { browseName: path[i] as string, ...id });
          folders.set(key, f);
        }
        parent = f;
      }
      return parent;
    };
    for (const v of vars) {
      this.#values.set(v.nodeId, v.value);
      if (v.writable) this.#writable.add(v.nodeId);
      const dataType = dataTypeOf(v.type);
      const access = v.writable ? 'CurrentRead | CurrentWrite' : 'CurrentRead';
      const value = {
        get: () => new o.Variant({ dataType, value: toType(this.#values.get(v.nodeId) ?? 0, v.type) }),
        set: (x: ns.Variant) => {
          if (!this.#writable.has(v.nodeId)) return o.StatusCodes.BadNotWritable;
          const n = toNumber(x.value);
          if (n === undefined) return o.StatusCodes.BadTypeMismatch;
          this.#values.set(v.nodeId, n);
          this.onWrite?.(v.nodeId, n);
          return o.StatusCodes.Good;
        },
      };
      const common = {
        organizedBy: folderOf(v),
        browseName: v.name,
        nodeId: fullId(v.nodeId),
        accessLevel: access,
        userAccessLevel: access,
        minimumSamplingInterval: 100,
        ...(v.description ? { description: v.description } : {}),
        value,
      };
      if (v.type === 'Double' && v.low !== undefined && v.high !== undefined)
        namespace.addAnalogDataItem({
          ...common,
          dataType: 'Double',
          engineeringUnitsRange: { low: v.low, high: v.high },
          ...(v.unit ? { engineeringUnits: o.makeEUInformation(v.unit, v.unit, v.unit) } : {}),
        });
      else namespace.addVariable({ ...common, dataType: v.type });
    }
  }

  unpublish(): void {
    const space = this.#server?.engine.addressSpace;
    if (this.#root && space) space.deleteNode(this.#root);
    this.#root = undefined;
    this.#values.clear();
    this.#writable.clear();
  }

  setValues(list: readonly (readonly [string, number])[]): void {
    for (const [id, v] of list) if (this.#values.has(id) && Number.isFinite(v)) this.#values.set(id, v);
  }

  async stop(): Promise<void> {
    const server = this.#server;
    this.#server = undefined;
    this.#root = undefined;
    this.#namespace = undefined;
    this.#values.clear();
    this.#writable.clear();
    this.url = undefined;
    if (server) await server.shutdown(0);
  }
}

interface Connection {
  client: ns.OPCUAClient;
  session: ns.ClientSession;
}

const BROWSE_MASK = 0x3f;

export class OpcClientHost {
  readonly #pki: string;
  readonly #browsing = new Map<string, Promise<Connection>>();
  #watch: { conns: Connection[]; subs: ns.ClientSubscription[]; links: ClientLink[]; types: (ExternalType | undefined)[]; sessions: (ns.ClientSession | undefined)[] } | undefined;

  constructor(pkiRoot: string) {
    this.#pki = pkiRoot;
  }

  async #connect(url: string): Promise<Connection> {
    const client = o.OPCUAClient.create({
      applicationName: APP_NAME,
      applicationUri: o.makeApplicationUrn(hostname(), 'SimuladorDeCircuitosCliente'),
      endpointMustExist: false,
      connectionStrategy: { maxRetry: 1, initialDelay: 200, maxDelay: 1000 },
      requestedSessionTimeout: 60_000,
      clientCertificateManager: new o.OPCUACertificateManager({ rootFolder: join(this.#pki, 'cliente'), automaticallyAcceptUnknownCertificate: true }),
    });
    await client.connect(url);
    try {
      return { client, session: await client.createSession() };
    } catch (e) {
      await client.disconnect();
      throw e;
    }
  }

  #browser(url: string): Promise<Connection> {
    let c = this.#browsing.get(url);
    if (!c) {
      c = this.#connect(url);
      c.catch(() => this.#browsing.delete(url));
      this.#browsing.set(url, c);
    }
    return c;
  }

  /** Servidores anunciados no endereço de descoberta (o próprio servidor ou um servidor de descoberta). */
  async discover(url: string): Promise<OpcServerInfo[]> {
    const client = o.OPCUAClient.create({ endpointMustExist: false, connectionStrategy: { maxRetry: 0, initialDelay: 100 }, clientCertificateManager: new o.OPCUACertificateManager({ rootFolder: join(this.#pki, 'cliente') }) });
    try {
      await client.connect(url);
      const found = await client.findServers();
      return found.flatMap((s) => (s.discoveryUrls ?? []).filter((u): u is string => !!u).map((u) => ({ name: s.applicationName.text ?? u, url: u })));
    } finally {
      await client.disconnect().catch(() => undefined);
    }
  }

  /** Um nível da árvore abaixo do nó (as pastas de objetos, sem ele). */
  async browse(url: string, nodeId = 'i=85'): Promise<OpcNode[]> {
    const { session } = await this.#browser(url);
    const r = await session.browse({ nodeId, browseDirection: o.BrowseDirection.Forward, referenceTypeId: 'HierarchicalReferences', includeSubtypes: true, resultMask: BROWSE_MASK });
    const refs = (r.references ?? []).filter((x) => x.nodeClass === o.NodeClass.Variable || x.nodeClass === o.NodeClass.Object);
    const vars = refs.filter((x) => x.nodeClass === o.NodeClass.Variable);
    const types = vars.length ? await session.read(vars.map((x) => ({ nodeId: x.nodeId, attributeId: o.AttributeIds.DataType }))) : [];
    const typeOf = new Map(vars.map((x, i) => [x.nodeId.toString(), types[i]?.value.value as ns.NodeId | undefined]));
    return refs.map((x) => {
      const id = x.nodeId.toString();
      const t = typeOf.get(id);
      const name = t ? o.DataType[Number(t.value)] : undefined;
      return { nodeId: id, name: x.displayName.text ?? x.browseName.toString(), variable: x.nodeClass === o.NodeClass.Variable, folder: x.nodeClass === o.NodeClass.Object, ...(name ? { dataType: name } : {}) };
    });
  }

  async closeBrowsing(): Promise<void> {
    const all = [...this.#browsing.values()];
    this.#browsing.clear();
    await Promise.all(all.map(async (p) => close(await p.catch(() => undefined))));
  }

  /**
   * Liga as ligações da simulação. `onValue(i, valor)` a cada mudança das
   * lidas; devolve os problemas (servidor fora, nó inexistente).
   */
  async watch(links: readonly ClientLink[], onValue: (index: number, value: number) => void): Promise<string[]> {
    await this.unwatch();
    const problems: string[] = [];
    const state = { conns: [] as Connection[], subs: [] as ns.ClientSubscription[], links: [...links], types: links.map(() => undefined as ExternalType | undefined), sessions: links.map(() => undefined as ns.ClientSession | undefined) };
    this.#watch = state;
    const urls = [...new Set(links.map((l) => l.url))];
    for (const url of urls) {
      let conn: Connection;
      try {
        conn = await this.#connect(url);
      } catch (e) {
        problems.push(`${url}: ${e instanceof Error ? e.message : String(e)}`);
        continue;
      }
      if (this.#watch !== state) {
        await close(conn);
        return problems;
      }
      state.conns.push(conn);
      const mine = links.map((l, i) => [l, i] as const).filter(([l]) => l.url === url);
      const types = await conn.session.read(mine.map(([l]) => ({ nodeId: l.nodeId, attributeId: o.AttributeIds.DataType })));
      mine.forEach(([l, i], k) => {
        const t = types[k];
        if (!t || t.statusCode.isNot(o.StatusCodes.Good)) {
          problems.push(`${url} ${l.nodeId}: nó não encontrado`);
          return;
        }
        const name = o.DataType[Number((t.value.value as ns.NodeId).value)] as ExternalType | undefined;
        state.types[i] = name && (EXTERNAL_TYPES as readonly string[]).includes(name) ? name : 'Double';
        state.sessions[i] = conn.session;
      });
      const reads = mine.filter(([l, i]) => l.read && state.sessions[i]);
      if (!reads.length) continue;
      const sub = o.ClientSubscription.create(conn.session, { requestedPublishingInterval: 50, requestedLifetimeCount: 1000, requestedMaxKeepAliveCount: 20, maxNotificationsPerPublish: 1000, publishingEnabled: true, priority: 10 });
      state.subs.push(sub);
      for (const [l, i] of reads) {
        const item = o.ClientMonitoredItem.create(sub, { nodeId: l.nodeId, attributeId: o.AttributeIds.Value }, { samplingInterval: 50, discardOldest: true, queueSize: 1 }, o.TimestampsToReturn.Neither);
        item.on('changed', (dv: ns.DataValue) => {
          const n = toNumber(dv.value.value);
          if (n !== undefined && this.#watch === state) onValue(i, n);
        });
      }
    }
    return problems;
  }

  /** Escreve na ligação `index`, no tipo do nó do servidor. */
  async write(index: number, value: number): Promise<boolean> {
    const w = this.#watch;
    const session = w?.sessions[index];
    const link = w?.links[index];
    const type = w?.types[index];
    if (!session || !link || !type || link.read) return false;
    const status = await session.write({ nodeId: link.nodeId, attributeId: o.AttributeIds.Value, value: { value: { dataType: o.DataType[type], value: toType(value, type) } } }).catch(() => undefined);
    return status?.isGood() ?? false;
  }

  async unwatch(): Promise<void> {
    const w = this.#watch;
    this.#watch = undefined;
    if (!w) return;
    await Promise.all(w.subs.map((s) => s.terminate().catch(() => undefined)));
    await Promise.all(w.conns.map(close));
  }
}

async function close(c: Connection | undefined): Promise<void> {
  if (!c) return;
  await c.session.close().catch(() => undefined);
  await c.client.disconnect().catch(() => undefined);
}
