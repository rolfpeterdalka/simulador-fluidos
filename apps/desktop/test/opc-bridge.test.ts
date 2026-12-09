import { commands, createPage } from '@sf/document';
import { PageEditor } from '@sf/editor';
import { describe, expect, it } from 'vitest';
import { Store } from '../src/app/store.ts';
import type { DesktopOpc } from '../src/desktop/api.ts';
import { OpcController, type OpcSession, watchOpc } from '../src/opc/controller.ts';
import { linksOf, linksText, linkVariables, OPC_KEY, type OpcLink, pageLinks, parseLinks } from '../src/opc/links.ts';
import type { ClientLink, OpcVariable } from '../src/opc/types.ts';
import { nodeListCsv, serverVariables } from '../src/opc/variables.ts';

const SOURCE = 'ET.Source.ConstantVoltage';
const LAMP = 'ET.Sensor.UniversalLamp';

/** Página com U1 (fonte), H1 (lâmpada) e uma lâmpada de identificação automática. */
function page(links: Record<string, OpcLink[]> = {}): { ed: PageEditor; u: string; h: string; auto: string } {
  const ed = new PageEditor(createPage());
  ed.setView({ zoom: 1, x: 0, y: 0 });
  const u = ed.insert(SOURCE, { x: 60, y: 60 });
  const h = ed.insert(LAMP, { x: 160, y: 60 });
  const auto = ed.insert(LAMP, { x: 260, y: 60 });
  ed.apply('Identificação', (p) => {
    commands.setDesignation(p, u, 'U1', false);
    commands.setDesignation(p, h, 'H1', false);
    commands.setDesignation(p, auto, '?7', true);
    for (const [who, list] of Object.entries(links)) commands.setUserAttribute(p, who === 'U1' ? u : h, OPC_KEY, linksText(list));
  });
  return { ed, u, h, auto };
}

describe('variáveis do servidor OPC UA (13.1)', () => {
  it('só componentes com identificação do usuário; parâmetros de simulação e grandezas calculadas', () => {
    const { ed } = page();
    const vars = serverVariables([ed], 'Bancada', { numericIds: false, detailedIds: false }, () => 0);
    const names = vars.map((v) => `${v.folders[1]}.${v.name}`);
    expect(names).toContain('U1.v');
    expect(names).toContain('H1.U_N');
    expect(names).toContain('H1.I');
    // Parâmetros só de edição (desenho) e as identificações automáticas ficam de fora.
    expect(names).not.toContain('U1.showArrow');
    expect(names.some((n) => n.startsWith('?7'))).toBe(false);
    const v = vars.find((x) => x.name === 'v');
    expect(v).toMatchObject({ nodeId: 's=U1.v', folders: ['Bancada', 'U1'], type: 'Double', unit: 'V', writable: true });
    expect(vars.find((x) => x.name === 'I')).toMatchObject({ type: 'Double', unit: 'A', writable: false });
  });

  it('identificadores numéricos e detalhados, valores iniciais e a lista de nós', () => {
    const { ed } = page();
    const detailed = serverVariables([ed], 'Bancada 1', { numericIds: false, detailedIds: true }, () => 0);
    expect(detailed[0]?.nodeId).toMatch(/^s=Bancada_1\.(U1|H1)\./);
    const numeric = serverVariables([ed], 'Bancada', { numericIds: true, detailedIds: true }, (s) => (s.kind === 'param' && s.param === 'v' ? 12 : 0));
    expect(numeric.map((x) => x.nodeId).slice(0, 2)).toEqual(['i=1000', 'i=1001']);
    expect(numeric.find((x) => x.name === 'v')?.value).toBe(12);
    const csv = nodeListCsv(numeric, 2).split('\r\n');
    expect(csv[0]).toBe('NodeId;Componente;Variável;Tipo;Unidade;Mínimo;Máximo;Acesso;Descrição');
    expect(csv.some((l) => l.startsWith('"ns=2;i=') && l.includes(';U1;v;Double;V;'))).toBe(true);
  });

  it('a mesma identificação em duas páginas ganha o número da página', () => {
    const a = page().ed;
    const b = page().ed;
    const folders = new Set(serverVariables([a, b], 'P', { numericIds: false, detailedIds: false }, () => 0).map((v) => v.folders[1]));
    expect([...folders].sort()).toEqual(['H1', 'H1 (página 2)', 'U1', 'U1 (página 2)']);
  });
});

describe('ligações do cliente OPC UA (13.2)', () => {
  const link: OpcLink = { variable: 'v', url: 'opc.tcp://clp:4840', nodeId: 'ns=3;s=Saida', direction: 'read', factor: 0.5, offset: 1 };

  it('guardadas no componente, lidas com conferência', () => {
    const { ed, u } = page({ U1: [link] });
    expect(linksOf(ed.state.scene.components.get(u)?.object)).toEqual([link]);
    expect(pageLinks([ed])).toEqual([{ ...link, page: 0, ident: u }]);
    expect(parseLinks('[{"variable":"v","url":"http://x","nodeId":"a"}, {"variable":"v","url":"opc.tcp://a","nodeId":"b","factor":"x"}]')).toEqual([{ variable: 'v', url: 'opc.tcp://a', nodeId: 'b', direction: 'read', factor: 1, offset: 0 }]);
    expect(parseLinks('não é json')).toEqual([]);
    expect(linksText([])).toBe('');
  });

  it('variáveis do componente: as ajustáveis aceitam leitura do servidor, as calculadas só escrita', () => {
    const vars = linkVariables(LAMP);
    expect(vars.find((v) => v.name === 'U_N')).toMatchObject({ writable: true, output: false });
    expect(vars.find((v) => v.name === 'I')).toMatchObject({ writable: false, output: true });
    expect(linkVariables(undefined)).toEqual([]);
  });
});

/** Processo principal falso: guarda o que a interface manda e deixa disparar os eventos. */
function fakeMain() {
  const calls = { published: [] as OpcVariable[], values: [] as [string, number][], watched: [] as ClientLink[], writes: [] as [number, number][], unpublished: 0, unwatched: 0 };
  let written: ((id: string, v: number) => void) | undefined;
  let valued: ((i: number, v: number) => void) | undefined;
  const api: DesktopOpc = {
    server: async (on, port) => (on ? { url: `opc.tcp://localhost:${port}` } : {}),
    publish: async (_p, vars) => {
      calls.published = vars;
      return 2;
    },
    values: (list) => calls.values.push(...list),
    unpublish: () => void calls.unpublished++,
    onWritten: (l) => {
      written = l;
      return () => (written = undefined);
    },
    discover: async () => [],
    browse: async () => [],
    browseEnd: () => undefined,
    watch: async (links) => {
      calls.watched = links;
      return [];
    },
    onValue: (l) => {
      valued = l;
      return () => (valued = undefined);
    },
    write: (i, v) => void calls.writes.push([i, v]),
    unwatch: () => void calls.unwatched++,
    nodeList: async () => 'C:/dados/lista-de-nos.csv',
  };
  return { api, calls, write: (id: string, v: number) => written?.(id, v), value: (i: number, v: number) => valued?.(i, v) };
}

function session(ed: PageEditor, outputs: Record<string, number> = {}) {
  const external: [string, string, number][] = [];
  const warnings: string[] = [];
  const s = {
    pages: [ed],
    frames: new Store(0),
    view: { values: () => (name: string) => outputs[name] },
    warn: (w: readonly string[]) => warnings.push(...w),
    setExternal: (k: { ident: string; param: string }, v: number) => external.push([k.ident, k.param, v]),
    value: (k: { param: string }) => (k.param === 'v' ? 12 : 0),
  } as unknown as OpcSession;
  return { s, external, warnings };
}

const tick = () => new Promise((r) => setTimeout(r, 70));
const settings = { server: true, port: 4840, numericIds: false, detailedIds: false, writeNodeList: true };

describe('ponte da simulação com o OPC UA (13.1, 13.2)', () => {
  it('servidor: publica, manda os valores que mudam, aceita escrita só nas ajustáveis', async () => {
    const { ed, u } = page();
    const main = fakeMain();
    const opc = new OpcController(() => main.api);
    await opc.setServer(true, 4840);
    expect(opc.status.state).toEqual({ state: 'on', url: 'opc.tcp://localhost:4840' });
    const outputs: Record<string, number> = { I: 0.4 };
    const { s, external } = session(ed, outputs);
    const stop = watchOpc(s, opc, settings, 'Bancada');
    await tick();
    expect(main.calls.published.some((v) => v.nodeId === 's=U1.v' && v.value === 12)).toBe(true);
    expect(opc.lastNodeList).toBe('C:/dados/lista-de-nos.csv');
    s.frames.set(1);
    expect(main.calls.values).toContainEqual(['s=H1.I', 0.4]);
    const before = main.calls.values.length;
    await tick();
    s.frames.set(2);
    expect(main.calls.values.length).toBe(before);
    outputs.I = 0.5;
    await tick();
    s.frames.set(3);
    expect(main.calls.values.slice(before)).toEqual([['s=H1.I', 0.5]]);
    main.write('s=U1.v', 24);
    main.write('s=H1.I', 9);
    expect(external).toEqual([[u, 'v', 24]]);
    stop?.();
    expect(main.calls.unpublished).toBe(1);
  });

  it('cliente: lê com fator e deslocamento, escreve quando muda, recusa alvo calculado', async () => {
    const read: OpcLink = { variable: 'v', url: 'opc.tcp://clp:4840', nodeId: 'ns=3;s=Q0', direction: 'read', factor: 0.5, offset: 1 };
    const write: OpcLink = { variable: 'I', url: 'opc.tcp://clp:4840', nodeId: 'ns=3;s=I0', direction: 'write', factor: 1000, offset: 0 };
    const bad: OpcLink = { ...read, variable: 'P' };
    const { ed, u } = page({ U1: [read], H1: [write, bad] });
    const main = fakeMain();
    const opc = new OpcController(() => main.api);
    const outputs: Record<string, number> = { I: 0.25 };
    const { s, external, warnings } = session(ed, outputs);
    const stop = watchOpc(s, opc, { ...settings, server: false }, '');
    await tick();
    expect(main.calls.watched.map((l) => [l.nodeId, l.read])).toEqual([
      ['ns=3;s=Q0', true],
      ['ns=3;s=I0', false],
    ]);
    expect(warnings[0]).toMatch(/P de .* é calculada/);
    main.value(0, 20);
    expect(external).toEqual([[u, 'v', 11]]);
    s.frames.set(1);
    expect(main.calls.writes).toEqual([[1, 250]]);
    await tick();
    s.frames.set(2);
    expect(main.calls.writes).toHaveLength(1);
    stop?.();
    expect(main.calls.unwatched).toBe(1);
    expect(main.calls.unpublished).toBe(0);
  });

  it('fora do aplicativo: avisa se há ligações; sem nada a fazer, não liga', () => {
    const link: OpcLink = { variable: 'v', url: 'opc.tcp://a', nodeId: 'x', direction: 'read', factor: 1, offset: 0 };
    const { ed } = page({ U1: [link] });
    const { s, warnings } = session(ed);
    expect(watchOpc(s, new OpcController(() => undefined), settings, '')).toBeUndefined();
    expect(warnings[0]).toMatch(/só no aplicativo de desktop/);
    const main = fakeMain();
    const plain = session(page().ed);
    expect(watchOpc(plain.s, new OpcController(() => main.api), settings, '')).toBeUndefined();
  });
});
