/**
 * Pedidos de OPC UA da interface (13.1, 13.2, D162). Cada pedido vem da
 * janela principal e é conferido aqui: endereços só `opc.tcp://`, nós e
 * nomes com tamanho limitado, listas com teto.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { BrowserWindow, IpcMain, IpcMainEvent, IpcMainInvokeEvent } from 'electron';
import type { SimType } from '../src/opc/convert.ts';
import type { ClientLink, OpcNode, OpcServerInfo, OpcVariable } from '../src/opc/types.ts';
import { OpcClientHost, OpcServerHost } from './opcua.ts';

type FromMain = (event: IpcMainEvent | IpcMainInvokeEvent) => BrowserWindow | undefined;

const MAX_VARS = 20_000;
const MAX_LINKS = 2_000;
const SIM_TYPES: readonly SimType[] = ['Double', 'Int32', 'Boolean'];

const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.length > 0 && v.length <= max && !/[\u0000-\u001f]/.test(v);
export const isOpcUrl = (v: unknown): v is string => text(v, 200) && /^opc\.tcp:\/\/[^\s"'<>\\]+$/.test(v);
const isNodeId = (v: unknown): v is string => text(v, 512);
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Variável vinda da interface, conferida campo a campo. */
export function checkVariable(v: unknown): OpcVariable | undefined {
  const x = v as Partial<OpcVariable> | null;
  if (!x || !/^(s=.{1,400}|i=\d{1,9})$/.test(String(x.nodeId)) || !text(x.name, 120) || !SIM_TYPES.includes(x.type as SimType)) return undefined;
  if (!Array.isArray(x.folders) || x.folders.length < 1 || x.folders.length > 4 || !x.folders.every((f) => text(f, 200))) return undefined;
  if (typeof x.writable !== 'boolean' || !num(x.value)) return undefined;
  return {
    nodeId: x.nodeId as string,
    folders: [...x.folders],
    name: x.name,
    type: x.type as SimType,
    writable: x.writable,
    value: x.value,
    ...(text(x.unit, 40) ? { unit: x.unit } : {}),
    ...(num(x.low) && num(x.high) && x.low < x.high ? { low: x.low, high: x.high } : {}),
    ...(text(x.description, 300) ? { description: x.description } : {}),
  };
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function registerOpcUa(ipc: IpcMain, fromMain: FromMain, userData: string): { stop: () => Promise<void> } {
  const pki = join(userData, 'opcua', 'pki');
  const server = new OpcServerHost(pki);
  const client = new OpcClientHost(pki);
  let target: BrowserWindow | undefined;
  server.onWrite = (nodeId, value) => target?.webContents.send('sf:opc-written', nodeId, value);

  ipc.handle('sf:opc-server', async (event, on: unknown, port: unknown): Promise<{ url?: string; error?: string }> => {
    if (!fromMain(event)) return { error: 'pedido recusado' };
    if (on !== true) {
      await server.stop();
      return {};
    }
    if (typeof port !== 'number' || !Number.isInteger(port) || port < 1 || port > 65535) return { error: 'porta inválida' };
    try {
      return { url: await server.start({ port }) };
    } catch (e) {
      await server.stop().catch(() => undefined);
      return { error: message(e) };
    }
  });

  ipc.handle('sf:opc-publish', (event, project: unknown, vars: unknown): number | undefined => {
    const win = fromMain(event);
    if (!win || !server.running || !text(project, 200) || !Array.isArray(vars) || vars.length > MAX_VARS) return undefined;
    target = win;
    const list = vars.map(checkVariable).filter((v): v is OpcVariable => v !== undefined);
    server.publish(project, list);
    return server.namespaceIndex;
  });

  ipc.on('sf:opc-values', (event, list: unknown) => {
    if (!fromMain(event) || !Array.isArray(list)) return;
    server.setValues(list.filter((x): x is [string, number] => Array.isArray(x) && typeof x[0] === 'string' && num(x[1])).slice(0, MAX_VARS));
  });

  ipc.on('sf:opc-unpublish', (event) => {
    if (fromMain(event)) server.unpublish();
  });

  ipc.handle('sf:opc-discover', async (event, url: unknown): Promise<OpcServerInfo[] | { error: string }> => {
    if (!fromMain(event) || !isOpcUrl(url)) return { error: 'endereço inválido' };
    try {
      return await client.discover(url);
    } catch (e) {
      return { error: message(e) };
    }
  });

  ipc.handle('sf:opc-browse', async (event, url: unknown, nodeId: unknown): Promise<OpcNode[] | { error: string }> => {
    if (!fromMain(event) || !isOpcUrl(url) || (nodeId !== undefined && !isNodeId(nodeId))) return { error: 'pedido inválido' };
    try {
      return await client.browse(url, nodeId);
    } catch (e) {
      return { error: message(e) };
    }
  });

  ipc.on('sf:opc-browse-end', (event) => {
    if (fromMain(event)) void client.closeBrowsing();
  });

  ipc.handle('sf:opc-watch', async (event, links: unknown): Promise<string[]> => {
    const win = fromMain(event);
    if (!win || !Array.isArray(links) || links.length > MAX_LINKS) return ['pedido inválido'];
    const list: ClientLink[] = [];
    for (const l of links as Partial<ClientLink>[]) {
      if (!l || !isOpcUrl(l.url) || !isNodeId(l.nodeId) || typeof l.read !== 'boolean') return ['ligação inválida'];
      list.push({ url: l.url, nodeId: l.nodeId, read: l.read });
    }
    return client.watch(list, (i, v) => win.webContents.send('sf:opc-value', i, v));
  });

  ipc.on('sf:opc-write', (event, index: unknown, value: unknown) => {
    if (fromMain(event) && typeof index === 'number' && Number.isInteger(index) && num(value)) void client.write(index, value);
  });

  ipc.on('sf:opc-unwatch', (event) => {
    if (fromMain(event)) void client.unwatch();
  });

  /** Lista de nós (13.1): gravada na pasta de dados do programa, que o usuário abre pelo caminho mostrado. */
  ipc.handle('sf:opc-node-list', async (event, csv: unknown): Promise<string | undefined> => {
    if (!fromMain(event) || typeof csv !== 'string' || csv.length > 5_000_000) return undefined;
    const dir = join(userData, 'opcua');
    await mkdir(dir, { recursive: true });
    const file = join(dir, 'lista-de-nos.csv');
    await writeFile(file, `﻿${csv}`, 'utf8');
    return file;
  });

  return {
    stop: async () => {
      await client.unwatch().catch(() => undefined);
      await client.closeBrowsing().catch(() => undefined);
      await server.stop().catch(() => undefined);
    },
  };
}
