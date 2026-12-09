import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { OpcClientHost, OpcServerHost, type OpcVariable } from '../electron/opcua.ts';
import { scaled, simTypeOf, toBoolean, toNumber, toType } from '../src/opc/convert.ts';

describe('conversões do OPC UA (13.2)', () => {
  it('fator, deslocamento e tipos', () => {
    expect(scaled(2, 1.5, -1)).toBe(2);
    expect(toType(2.5, 'Int32')).toBe(3);
    expect(toType(-2.4, 'Int16')).toBe(-2);
    expect(toType(300, 'Byte')).toBe(255);
    expect(toType(-5, 'Byte')).toBe(0);
    expect(toType(0.99, 'Boolean')).toBe(false);
    expect(toType(-1, 'Boolean')).toBe(true);
    expect(toType(Number.NaN, 'Double')).toBe(0);
    expect(toBoolean(1)).toBe(true);
    expect(toNumber(true)).toBe(1);
    expect(toNumber(false)).toBe(0);
    expect(toNumber([1, 5])).toBe(4294967301);
    expect(toNumber('1')).toBeUndefined();
    expect(simTypeOf('Real')).toBe('Double');
    expect(simTypeOf('Integer')).toBe('Int32');
    expect(simTypeOf('ValveMode')).toBe('Int32');
    expect(simTypeOf('Boolean')).toBe('Boolean');
    expect(simTypeOf('String')).toBeUndefined();
  });
});

describe('servidor e cliente OPC UA (13.1, 13.2)', { timeout: 60_000 }, () => {
  const pki = mkdtempSync(join(tmpdir(), 'sf-opcua-'));
  const port = 48000 + Math.floor(Math.random() * 1000);
  const url = `opc.tcp://localhost:${port}`;
  const server = new OpcServerHost(pki);
  const client = new OpcClientHost(pki);
  const written: [string, number][] = [];
  const n = () => server.namespaceIndex as number;
  const vars: OpcVariable[] = [
    { nodeId: 's=Projeto.1V1.p', folders: ['Projeto', '1V1'], name: 'p', type: 'Double', unit: 'Pa', low: 0, high: 2e6, writable: false, value: 6e5 },
    { nodeId: 's=Projeto.S1.actuated', folders: ['Projeto', 'S1'], name: 'actuated', type: 'Boolean', writable: true, value: 0 },
    { nodeId: 's=Projeto.S1.n', folders: ['Projeto', 'S1'], name: 'n', type: 'Int32', writable: true, value: 3 },
  ];

  beforeAll(async () => {
    server.onWrite = (id, v) => written.push([id, v]);
    expect(await server.start({ port })).toBe(url);
    server.publish('Projeto', vars);
  });

  afterAll(async () => {
    await client.unwatch();
    await client.closeBrowsing();
    await server.stop();
    rmSync(pki, { recursive: true, force: true });
  });

  it('publica a árvore projeto, componentes, variáveis com tipo', async () => {
    const top = await client.browse(url);
    const project = top.find((n) => n.name === 'Projeto');
    expect(project?.folder).toBe(true);
    const comps = await client.browse(url, project?.nodeId);
    expect(comps.map((n) => n.name).sort()).toEqual(['1V1', 'S1']);
    const s1 = await client.browse(url, comps.find((n) => n.name === 'S1')?.nodeId);
    expect(s1.map((n) => [n.name, n.variable, n.dataType]).sort()).toEqual([
      ['actuated', true, 'Boolean'],
      ['n', true, 'Int32'],
    ]);
    const found = await client.discover(url);
    expect(found.some((s) => s.name === 'Simulador de circuitos')).toBe(true);
  });

  it('lê os valores mandados, escreve nas que aceitam e recusa as calculadas', async () => {
    const got: [number, number][] = [];
    const problems = await client.watch(
      [
        { url, nodeId: `ns=${n()};s=Projeto.1V1.p`, read: true },
        { url, nodeId: `ns=${n()};s=Projeto.S1.actuated`, read: false },
        { url, nodeId: `ns=${n()};s=Projeto.S1.n`, read: false },
        { url, nodeId: `ns=${n()};s=Projeto.1V1.p`, read: false },
        { url, nodeId: `ns=${n()};s=Projeto.nada`, read: true },
      ],
      (i, v) => got.push([i, v]),
    );
    expect(problems).toEqual([`${url} ns=${n()};s=Projeto.nada: nó não encontrado`]);
    await new Promise((r) => setTimeout(r, 400));
    expect(got.at(-1)).toEqual([0, 6e5]);
    server.setValues([['s=Projeto.1V1.p', 7e5]]);
    await new Promise((r) => setTimeout(r, 400));
    expect(got.at(-1)).toEqual([0, 7e5]);
    expect(await client.write(1, 1)).toBe(true);
    expect(await client.write(2, 4.6)).toBe(true);
    // Variável calculada: só leitura no servidor.
    expect(await client.write(3, 1)).toBe(false);
    // Ligação de leitura não escreve.
    expect(await client.write(0, 1)).toBe(false);
    expect(written).toEqual([
      ['s=Projeto.S1.actuated', 1],
      ['s=Projeto.S1.n', 5],
    ]);
  });

  it('troca as variáveis a cada simulação e para limpo', async () => {
    server.publish('Outro', [{ nodeId: 'i=1001', folders: ['Outro', 'Y1'], name: 'x', type: 'Double', writable: false, value: 0.25 }]);
    const top = await client.browse(url);
    expect(top.some((n) => n.name === 'Projeto')).toBe(false);
    const other = top.find((n) => n.name === 'Outro');
    const y1 = await client.browse(url, (await client.browse(url, other?.nodeId))[0]?.nodeId);
    expect(y1[0]).toMatchObject({ nodeId: `ns=${n()};i=1001`, name: 'x', dataType: 'Double' });
  });
});
