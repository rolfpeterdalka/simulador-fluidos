import { type ComponentObject, createPage, findObject } from '@sf/document';
import { PageEditor } from '@sf/editor';
import { describe, expect, it } from 'vitest';
import { allTechs, launchFromArgs, launchFromQuery, shortcutArgs, techVisible } from '../src/app/edition.ts';
import { Store } from '../src/app/store.ts';
import { IoController, type IoSession, ioLinks, watchIo } from '../src/io/controller.ts';
import { navigation, readMotion } from '../src/io/mouse3d.ts';
import { identify, ioLink, LineReader, parseReply, readAnalog, readDigital, writeAnalog, writeDigital } from '../src/io/protocol.ts';
import { SerialLink, type SerialPortLike } from '../src/io/serial.ts';
import { moveItem, parseShw, presentationToFile, readPresentation } from '../src/didactic/presentation.ts';
import { familyDescription } from '../src/didactic/descriptions.ts';

describe('protocolo SFIO 1 (13.4)', () => {
  it('codifica os pedidos', () => {
    expect(identify()).toBe('?\n');
    expect(writeDigital(0, 1, 0xa5)).toBe('DO 0 1 A5\n');
    expect(writeDigital(2, 0, 3)).toBe('DO 2 0 03\n');
    expect(readDigital(1, 0)).toBe('DI 1 0\n');
    expect(writeAnalog(0, 1, 4.2)).toBe('AO 0 1 4200\n');
    expect(writeAnalog(0, 0, 25)).toBe('AO 0 0 10000\n');
    expect(writeAnalog(0, 0, Number.NaN)).toBe('AO 0 0 0\n');
    expect(readAnalog(3)).toBe('AI 3\n');
    expect(() => writeDigital(0, 0, 256)).toThrow(RangeError);
    expect(() => writeAnalog(0, 2, 1)).toThrow(RangeError);
  });

  it('lê as respostas e recusa o que não segue o protocolo', () => {
    expect(parseReply('SFIO 1 2 1 4\r')).toEqual({ kind: 'id', id: { version: 1, modules: 2, digitalBytes: 1, analogInputs: 4 } });
    expect(parseReply('DI 0 0 ff')).toEqual({ kind: 'di', module: 0, byte: 0, value: 255 });
    expect(parseReply('AI 1 100 -2500 0 9999')).toEqual({ kind: 'ai', module: 1, mv: [100, -2500, 0, 9999] });
    expect(parseReply('OK')).toEqual({ kind: 'ok' });
    expect(parseReply('ERR comando')).toEqual({ kind: 'err', text: 'comando' });
    for (const bad of ['', 'DI 0 0 1FF', 'DI x 0 01', 'SFIO 1 2', 'AI 0 1.5', 'olá']) expect(parseReply(bad)).toBeUndefined();
  });

  it('junta pedaços em linhas', () => {
    const r = new LineReader();
    expect(r.push('SFIO 1 1')).toEqual([]);
    expect(r.push(' 1 2\nDI 0 0 0')).toEqual(['SFIO 1 1 1 2']);
    expect(r.push('1\n\n')).toEqual(['DI 0 0 01']);
  });

  it('parâmetros do componente: porta, automático, módulo e byte', () => {
    const p = (v: Record<string, string>) => (n: string) => v[n];
    expect(ioLink(0, 'O1', 'ET.IO.DDEIn', p({ EZP_COM: '3', EZP_MOD: '1', EZP_BYTE: '2' }))).toEqual({ page: 0, ident: 'O1', kind: 'digital-in', port: 'COM3', auto: false, module: 1, byte: 2 });
    expect(ioLink(0, 'O1', 'ET.IO.DDEOut', p({ EZP_COM: '3', EZP_COM_AUTO: '1' }))).toMatchObject({ kind: 'digital-out', auto: true, port: '' });
    expect(ioLink(0, 'O1', 'ET.IO.DDEIn', p({}))).toMatchObject({ auto: true });
    expect(ioLink(0, 'O1', 'ET.Basic.Resistor', p({}))).toBeUndefined();
  });

  it('acha os componentes de E/S da página, inclusive os de classe com nome próprio', () => {
    const ed = new PageEditor(createPage());
    ed.setView({ zoom: 1, x: 0, y: 0 });
    const din = ed.insert('ET.IO.DDEIn', { x: 100, y: 100 });
    ed.insert('ET.IO.…InAnalog', { x: 300, y: 100 });
    ed.insert('ET.Basic.Resistor', { x: 500, y: 100 });
    ed.apply('Parâmetro', (pg) => {
      const c = findObject(pg.objects, din) as ComponentObject;
      for (const [ident, value] of [['EZP_MOD', '2'], ['EZP_COM', '4']] as const) {
        const p = c.parameters.find((x) => x.ident === ident);
        if (p) p.value = value;
        else c.parameters.push({ ident, value });
      }
    });
    const links = ioLinks([ed], false);
    expect(links.map((l) => l.kind).sort()).toEqual(['analog-in', 'digital-in']);
    expect(links.find((l) => l.kind === 'digital-in')).toMatchObject({ module: 2, port: 'COM4', auto: false });
    expect(links.find((l) => l.kind === 'analog-in')).toMatchObject({ module: 0, auto: true });
    expect(ioLinks([ed], true).find((l) => l.kind === 'digital-in')).toMatchObject({ module: 1, byte: 0 });
  });
});

/** Módulo de E/S simulado: responde como o firmware descrito em docs/protocolo-es.md. */
function fakeModule(inputs = [0x5a]): { port: SerialPortLike; written: string[]; unplug: () => void } {
  const written: string[] = [];
  let push: (s: string) => void = () => {};
  let end: () => void = () => {};
  const readable = new ReadableStream<Uint8Array>({
    start(c) {
      push = (s) => c.enqueue(new TextEncoder().encode(s));
      end = () => c.close();
    },
  });
  const reader = new LineReader();
  const writable = new WritableStream<Uint8Array>({
    write(chunk) {
      for (const line of reader.push(new TextDecoder().decode(chunk))) {
        written.push(line);
        const [cmd, a, b] = line.split(' ');
        // Respostas em pedaços, como chegam pela porta.
        const reply = (s: string) => setTimeout(() => (push(s.slice(0, 3)), push(`${s.slice(3)}\n`)), 1);
        if (cmd === '?') reply('SFIO 1 1 1 2');
        else if (cmd === 'DI') reply(`DI ${a} ${b} ${(inputs[Number(b)] ?? 0).toString(16).padStart(2, '0')}`);
        else if (cmd === 'AI') reply(`AI ${a} 1500 -250`);
      }
    },
  });
  return { port: { open: async () => {}, close: async () => {}, readable, writable }, written, unplug: () => end() };
}

describe('ligação serial com o módulo (13.4)', () => {
  it('identifica, lê entradas e escreve saídas', async () => {
    const m = fakeModule();
    const link = new SerialLink(m.port);
    expect(await link.open()).toEqual({ version: 1, modules: 1, digitalBytes: 1, analogInputs: 2 });
    expect(await link.request(readDigital(0, 0), (r) => r.kind === 'di')).toEqual({ kind: 'di', module: 0, byte: 0, value: 0x5a });
    expect(await link.request(readAnalog(0), (r) => r.kind === 'ai')).toEqual({ kind: 'ai', module: 0, mv: [1500, -250] });
    link.send(writeDigital(0, 0, 0x81));
    await new Promise((r) => setTimeout(r, 5));
    expect(m.written).toContain('DO 0 0 81');
    await link.close();
    expect(link.closed).toBe(true);
  });

  it('avisa quando o cabo sai', async () => {
    const m = fakeModule();
    const link = new SerialLink(m.port);
    await link.open();
    const lost = new Promise<boolean>((r) => {
      link.onLost = () => r(true);
    });
    m.unplug();
    expect(await lost).toBe(true);
    expect(await link.request(readDigital(0, 0), () => true)).toBeUndefined();
  });
});

describe('ponte da simulação com o módulo (13.4)', () => {
  it('manda as saídas quando mudam, lê as entradas rodando e desliga as saídas ao parar', async () => {
    const ed = new PageEditor(createPage());
    ed.setView({ zoom: 1, x: 0, y: 0 });
    const dout = ed.insert('ET.IO.DDEOut', { x: 100, y: 100 });
    const din = ed.insert('ET.IO.DDEIn', { x: 300, y: 100 });
    const m = fakeModule([0x3c]);
    const io = new IoController(() => ({ getPorts: async () => [m.port], requestPort: async () => m.port }));
    let out = 0x81;
    const external: [string, string, number][] = [];
    const warnings: string[] = [];
    const session = {
      pages: [ed],
      frames: new Store(0),
      state: new Store({ status: 'running' }),
      view: { values: (_page: number, ident: string) => (ident === dout ? (name: string) => (name === 'BITMASK' ? out : undefined) : undefined) },
      warn: (w: readonly string[]) => warnings.push(...w),
      setExternal: (k: { ident: string; param: string }, v: number) => external.push([k.ident, k.param, v]),
    } as unknown as IoSession;
    const stop = watchIo(session, io, false);
    expect(stop).toBeTypeOf('function');
    await new Promise((r) => setTimeout(r, 20));
    expect(io.status.state.state).toBe('on');
    session.frames.set(1);
    session.frames.set(2);
    out = 0x01;
    session.frames.set(3);
    await new Promise((r) => setTimeout(r, 120));
    expect(m.written.filter((l) => l.startsWith('DO'))).toEqual(['DO 0 0 81', 'DO 0 0 01']);
    expect(external).toContainEqual([din, 'BITMASK', 0x3c]);
    stop?.();
    await new Promise((r) => setTimeout(r, 5));
    expect(m.written.at(-1)).toBe('DO 0 0 00');
    expect(warnings).toEqual([]);
    await io.disconnect();
  });

  it('sem porta serial, avisa e segue', () => {
    const ed = new PageEditor(createPage());
    ed.insert('ET.IO.DDEIn', { x: 100, y: 100 });
    const warnings: string[] = [];
    const session = { pages: [ed], warn: (w: readonly string[]) => warnings.push(...w) } as unknown as IoSession;
    expect(watchIo(session, new IoController(() => undefined), false)).toBeUndefined();
    expect(warnings[0]).toMatch(/portas seriais/);
    expect(watchIo({ pages: [new PageEditor(createPage())] } as unknown as IoSession, new IoController(() => undefined), false)).toBeUndefined();
  });
});

describe('tecnologias ativas e edição só de desenho (1.4)', () => {
  it('linha de comando e endereço', () => {
    expect(launchFromArgs([])).toEqual({ drawingOnly: false });
    expect(launchFromArgs(['--somente-desenho', '--tecnologias=pneumatica,eletrica'])).toEqual({
      drawingOnly: true,
      technologies: { pneumatic: true, hydraulic: false, electric: true, electronic: false },
    });
    expect(launchFromArgs(['--tecnologias=desconhecida'])).toEqual({ drawingOnly: false });
    expect(launchFromQuery('?desenho=1&tecnologias=hidraulica')).toEqual({ drawingOnly: true, technologies: { pneumatic: false, hydraulic: true, electric: false, electronic: false } });
    expect(launchFromQuery('?desenho=0').drawingOnly).toBe(false);
    expect(launchFromQuery('?desenho').drawingOnly).toBe(true);
  });

  it('atalho volta a mesma escolha', () => {
    const choice = { pneumatic: false, hydraulic: true, electric: true, electronic: false };
    const args = shortcutArgs(choice, true);
    expect(args).toBe('--tecnologias=hidraulica,eletrica --somente-desenho');
    expect(launchFromArgs(args.split(' '))).toEqual({ drawingOnly: true, technologies: choice });
  });

  it('filtra pela pasta de cima; pastas sem tecnologia ficam', () => {
    const only = { ...allTechs(), pneumatic: false, electronic: false };
    expect(techVisible(only, ['Pneumática/Válvulas'])).toBe(false);
    expect(techVisible(only, ['Digital/Portas'])).toBe(false);
    expect(techVisible(only, ['Elétrica'])).toBe(true);
    expect(techVisible(only, ['Desenho'])).toBe(true);
    expect(techVisible(only, [])).toBe(true);
  });
});

describe('mouse 3D (13.5)', () => {
  const report = (x: number, y: number, z: number) => {
    const d = new DataView(new ArrayBuffer(6));
    d.setInt16(0, x, true);
    d.setInt16(2, y, true);
    d.setInt16(4, z, true);
    return d;
  };
  it('lê o relatório 1 com zona morta e fim de escala', () => {
    expect(readMotion(1, report(350, -175, 10))).toEqual({ x: 1, y: -0.5, z: 0 });
    expect(readMotion(1, report(2000, 0, -2000))).toEqual({ x: 1, y: 0, z: -1 });
    expect(readMotion(2, report(350, 0, 0))).toBeUndefined();
    expect(readMotion(1, new DataView(new ArrayBuffer(4)))).toBeUndefined();
  });
  it('desloca e dá zoom proporcional ao tempo', () => {
    const n = navigation({ x: 1, y: -0.5, z: 0 }, 0.1);
    expect(n.dx).toBeCloseTo(90);
    expect(n.dy).toBeCloseTo(-45);
    expect(n.zoom).toBe(1);
    expect(navigation({ x: 0, y: 0, z: -1 }, 1).zoom).toBeCloseTo(2.5);
    expect(navigation({ x: 0, y: 0, z: 1 }, 1).zoom).toBeCloseTo(0.4);
  });
});

describe('material didático (7.4)', () => {
  it('apresentação: grava, lê e recusa conteúdo de fora', () => {
    const p = {
      title: 'Aula 1',
      items: [
        { kind: 'topic' as const, title: 'Início', topic: 'inicio' },
        { kind: 'description' as const, title: 'Cilindro', classId: 'Pneu.Actuator.CYL_CONF' },
        { kind: 'image' as const, title: 'Foto', data: 'data:image/png;base64,AAAA' },
      ],
    };
    expect(readPresentation(presentationToFile(p))).toEqual(p);
    const evil = new TextEncoder().encode(JSON.stringify({ format: 'sf-apresentacao', title: 'x', items: [{ kind: 'image', title: 'y', data: 'https://exemplo.invalid/a.png' }, { kind: 'script', title: 'z' }] }));
    expect(readPresentation(evil)?.items).toEqual([]);
    expect(readPresentation(new TextEncoder().encode('{"a":1}'))).toBeUndefined();
    expect(readPresentation(new TextEncoder().encode('não é json'))).toBeUndefined();
  });

  it('lista em texto: número e título, um caminho por linha', () => {
    const p = parseShw('3 Comandos básicos\r\nC:\\aulas\\circuito 1.ct\r\n\r\nimagens/valvula.png\n');
    expect(p?.title).toBe('Comandos básicos');
    expect(p?.items).toEqual([
      { kind: 'file', path: 'C:\\aulas\\circuito 1.ct', title: 'circuito 1.ct' },
      { kind: 'file', path: 'imagens/valvula.png', title: 'valvula.png' },
    ]);
    expect(readPresentation(new TextEncoder().encode('1 X\na.ct'), 'aula.SHW')?.items).toHaveLength(1);
    expect(parseShw('')).toBeUndefined();
  });

  it('reordena itens', () => {
    expect(moveItem([1, 2, 3], 0, 1)).toEqual([2, 1, 3]);
    expect(moveItem([1, 2, 3], 2, 1)).toEqual([1, 2, 3]);
    expect(moveItem([1, 2, 3], 1, -1)).toEqual([2, 1, 3]);
  });

  it('descrição pela família mais longa', () => {
    expect(familyDescription('Pneu.DirectionalValve.FivePins')).toMatch(/5\/2/);
    expect(familyDescription('Pneu.Unknown.X')).toMatch(/ar comprimido/);
    expect(familyDescription('ET.IO.DDEIn')).toBe('Componente elétrico ou eletrônico.');
    expect(familyDescription('Outro')).toBe('');
    expect(familyDescription('ETX.A')).toBe('');
  });
});

