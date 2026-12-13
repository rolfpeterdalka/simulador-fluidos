import { existsSync, readFileSync } from 'node:fs';
import { type CircuitPage, commands, type ComponentFailure, type ComponentObject, createComponent, createPage, type GroupObject, type LineObject, type TextBoxObject } from '@sf/document';
import { loadCore, ProbeRing } from '@sf/sim';
import { type Draft, produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { faultKey, labelNode, positionNode, potentialNode, translate } from '../src/index.ts';

const wasm = new URL('../../sim/wasm/sf_core.wasm', import.meta.url);

function page(build: (p: Draft<CircuitPage>) => void): CircuitPage {
  return produce(createPage(), build);
}

function component(classId: string, ident: string, change: (c: ComponentObject) => void = () => {}): ComponentObject {
  const c = createComponent(classId, { ident, x1: 0, y1: 0 });
  change(c);
  return c;
}

const setConst = (c: ComponentObject, ident: string, value: string, unit: string) => {
  const k = c.consts.find((x) => x.ident === ident);
  if (k) Object.assign(k, { value, unit });
  else c.consts.push({ ident, value, unit });
};
const setParam = (c: ComponentObject | LineObject, ident: string, value: string) => {
  const k = c.parameters.find((x) => x.ident === ident);
  if (k) k.value = value;
  else c.parameters.push({ ident, value });
};

function longLine(ident: string, length: string): LineObject {
  return {
    kind: 'line',
    ident,
    objectRef: 'Pneu.Supply.LongLine',
    parameters: [{ ident: 'model-type', value: '2' }],
    consts: [{ ident: 'L', value: length, unit: 'm' }],
    outputs: [],
    connectors: [],
    states: [],
    userData: [],
    extraChildren: [],
    extra: [],
  };
}

const VALVE_CONFIG = { boxes: [[['C1', 'C4'], ['C2', 'C3']], [['C1', 'C2'], ['C4', 'C5']]], left: { spring: true }, right: { manual: true } };

describe('da página ao circuito (8.2)', () => {
  it('componentes, parâmetros em SI com faixa, terminações, linhas com modelo, derivações e potenciais', () => {
    const p = page((d) => {
      d.objects.push(
        component('Pneu.Supply.AirSupply', 'O1', (c) => {
          setConst(c, 'pNom', '6', 'bar');
          setConst(c, 'vol', '5000', 'l');
        }),
      );
      const group: GroupObject = { kind: 'group', ident: 'G1', x1: 0, y1: 0, width: 0, height: 0, children: [component('Pneu.Sensor.Manometer', 'O2')], extra: [] };
      d.objects.push(group);
      d.objects.push(
        component('Pneu.DirectionalValve.FivePins', 'O3', (c) => {
          setParam(c, 'editor-config', JSON.stringify(VALVE_CONFIG));
          const b = c.connectors.find((k) => k.ident === 'C3');
          if (b) b.termination = 'silencer';
        }),
      );
      d.objects.push(component('ET.Source.LineOrPotential', 'O4', (c) => setParam(c, 'terminal_no', '15')));
      d.objects.push(component('ET.Source.LineOrPotential', 'O5', (c) => (c.parameters = c.parameters.filter((x) => x.ident !== 'terminal_no'))));
      d.objects.push(component('ET.Source.LineOrPotential', 'O6', (c) => setParam(c, 'terminal_no', ' 15 ')));
      const text: TextBoxObject = { kind: 'text-box', ident: 'O7', x1: 0, y1: 0, width: 10, height: 10, content: [], extra: [] };
      d.objects.push(text);
      d.objects.push(component('Pneu.Supply.AirSupply', 'O8', (c) => delete c.objectRef));
      commands.addJunction(d, 'J1', 60, 60, 'pneumatic');
      commands.addConnect(d, 'O1.A', 'J1.1');
      commands.addConnect(d, 'J1.1', 'O2.A');
      d.objects.push(longLine('O9', '5'));
      commands.addConnect(d, 'J1.1', 'O3.C1', undefined, { lineRef: 'O9' });
    });
    const { desc, corrections, invalid, origin } = translate([{ page: p }]);
    const byId = new Map(desc.components.map((c) => [c.id, c]));
    expect([...byId.keys()].sort()).toEqual(['O1', 'O2', 'O3', 'O3~C3', 'O4', 'O5', 'O6', 'O9']);
    expect(byId.get('O1')?.params).toMatchObject({ pNom: 6e5, vol: 1 });
    expect(byId.get('O1')?.options).toMatchObject({ picture: expect.any(String) });
    expect(corrections).toEqual([{ object: 'O1', param: 'vol', label: expect.any(String), value: 5, corrected: 1 }]);
    expect(invalid).toEqual([]);
    expect(byId.get('O3')?.config).toEqual(VALVE_CONFIG);
    expect(byId.get('O3')?.params?.['editor-config']).toBeUndefined();
    expect(byId.get('O3~C3')).toEqual({ id: 'O3~C3', class: 'Pneu.Supply.Silencer' });
    expect(byId.get('O9')).toMatchObject({ class: 'Pneu.Supply.LongLine', params: { L: 5, 'model-type': 2 } });
    expect(origin.get('O9')).toEqual({ page: 0, ident: 'J1.1_O3.C1' });
    expect(origin.get('O3~C3')).toEqual({ page: 0, ident: 'O3' });
    expect(desc.connections).toEqual(
      expect.arrayContaining([
        ['O1.A', 'J1.1'],
        ['J1.1', 'O2.A'],
        ['J1.1', 'O9.A'],
        ['O9.B', 'O3.C1'],
        ['O3.C3', 'O3~C3.A'],
        ['O4.A', potentialNode('15')],
        ['O5.A', potentialNode('30')],
        ['O6.A', potentialNode('15')],
      ]),
    );
    expect(desc.connections).toHaveLength(8);
  });

  it('várias páginas: idents com o prefixo da página; potenciais de mesmo nome entre páginas', () => {
    const one = page((d) => {
      d.objects.push(component('ET.Source.LineOrPotential', 'O1', (c) => setParam(c, 'terminal_no', '15')));
      d.objects.push(component('ET.Basic.Resistor', 'O2'));
      commands.addConnect(d, 'O1.A', 'O2.p');
    });
    const { desc, origin } = translate([{ page: one }, { page: one, key: 'B' }]);
    expect(desc.components.map((c) => c.id)).toEqual(['1/O1', '1/O2', 'B/O1', 'B/O2']);
    expect(desc.connections).toEqual([
      ['1/O1.A', potentialNode('15')],
      ['1/O1.A', '1/O2.p'],
      ['B/O1.A', potentialNode('15')],
      ['B/O1.A', 'B/O2.p'],
    ]);
    expect(origin.get('B/O2')).toEqual({ page: 1, ident: 'O2' });
  });

  it('curvas dos diagramas de estados viram grandezas observadas, sem repetir e só de componentes simulados (9.3)', () => {
    const p = page((d) => {
      d.objects.push(component('Pneu.Actuator.CYL_CONF', 'O1'));
      d.objects.push(component('ET.Basic.Resistor', 'O2'));
      const traces = [
        { object: 'O1', output: 'x' },
        { object: 'O1', output: 'v', hidden: true },
        { object: 'O9', output: 'x' },
      ];
      d.objects.push({ kind: 'diagram', ident: 'O3', x1: 0, y1: 0, width: 480, height: 200, traces, extra: [] });
      d.objects.push({ kind: 'diagram', ident: 'O4', x1: 0, y1: 300, width: 480, height: 200, traces: [{ object: 'O1', output: 'x' }, { object: 'O2', output: 'u' }], extra: [] });
    });
    expect(translate([{ page: p }]).desc.observe).toEqual([
      { component: 'O1', output: 'x' },
      { component: 'O1', output: 'v' },
      { component: 'O2', output: 'u' },
    ]);
    expect(translate([{ page: p }, { page: p, key: 'B' }]).desc.observe?.map((o) => o.component)).toEqual(['1/O1', '1/O1', '1/O2', 'B/O1', 'B/O1', 'B/O2']);
    expect(translate([{ page: page(() => {}) }]).desc.observe).toBeUndefined();
  });

  it('conectores lógicos de mesmo rótulo e tipo vão ao mesmo nó; a régua usa label1..label6 (3.5, 10.1)', () => {
    const label = (c: ComponentObject, connector: string, text: string) => {
      const b = c.connectors.find((x) => x.ident === connector);
      if (b) b.label = text;
    };
    const p = page((d) => {
      d.objects.push(component('ET.Relay.Relay', 'O1', (c) => label(c, 'S', ' K1 ')));
      d.objects.push(component('ET.Switch.MakeSwitch', 'O2', (c) => label(c, 'S', 'k1')));
      d.objects.push(component('ET.Switch.BreakSwitch', 'O3', (c) => label(c, 'S', 'K2')));
      d.objects.push(component('Mech.FS3.DistanceRule', 'O4', (c) => setParam(c, 'label2', '1S1')));
    });
    const types: Record<string, string> = { O1: 'electric-label', O2: 'electric-label', O3: 'prop-electric-label', O4: 'mechanical-label' };
    const { desc } = translate([{ page: p }], { connectorType: (_, component) => types[component] });
    expect(desc.connections).toEqual([
      ['O1.S', labelNode('electric-label', 'K1')],
      ['O2.S', labelNode('electric-label', 'K1')],
      ['O3.S', labelNode('prop-electric-label', 'K2')],
      ['O4.S2', labelNode('mechanical-label', '1S1')],
    ]);
    // Conector que não é lógico não se liga por rótulo; ligações extras do desenho entram com o prefixo.
    const wired = translate([{ page: p }, { page: p, key: 'B' }], { connectorType: (_, component) => (component === 'O1' ? 'electric' : types[component]), attachments: () => [['O4.M', 'O9.M']] });
    expect((wired.desc.connections ?? []).filter((c) => c[0].endsWith('O1.S'))).toEqual([]);
    expect((wired.desc.connections ?? []).filter((c) => c[0].endsWith('O4.M'))).toEqual([
      ['1/O4.M', '1/O9.M'],
      ['B/O4.M', 'B/O9.M'],
    ]);
  });

  it('codificador de deslocamento lê a posição no M da régua com a marca de mesmo rótulo (10.3, D126)', () => {
    const p = page((d) => {
      d.objects.push(
        component('ET.Sensor.PositionSensor', 'O1', (c) => {
          const b = c.connectors.find((x) => x.ident === 'X');
          if (b) b.label = ' B1 ';
        }),
      );
      d.objects.push(component('Mech.FS3.DistanceRule', 'O2', (c) => (setParam(c, 'label1', 'b1'), setParam(c, 'label2', '1S2'))));
      d.objects.push(component('Mech.FS3.DistanceRule', 'O3', (c) => setParam(c, 'label1', 'X9')));
    });
    const { desc } = translate([{ page: p }], { connectorType: () => 'mechanical-label' });
    expect(desc.connections).toEqual([
      ['O1.X', positionNode('B1')],
      ['O2.S1', labelNode('mechanical-label', 'b1')],
      ['O2.S2', labelNode('mechanical-label', '1S2')],
      ['O3.S1', labelNode('mechanical-label', 'X9')],
      ['O2.M', positionNode('b1')],
    ]);
  });

  it('classes mascaradas vão ao núcleo pelo id do catálogo, com a variante (D129)', () => {
    const p = page((d) => {
      d.objects.push(component('Pneu.ValveGroup.…B_01', 'O1'));
      d.objects.push(component('Pneu.ValveGroup.ControlBlock_SafetyB', 'O2'));
    });
    expect(p.objects.map((o) => (o.kind === 'component' ? o.objectRef : ''))).toEqual(['Pneu.ValveGroup.StepModuleB_01', 'Pneu.ValveGroup.ControlBlock_SafetyB']);
    const { desc } = translate([{ page: p }]);
    expect(desc.components.map((c) => [c.class, c.options?.variant])).toEqual([
      ['Pneu.ValveGroup.…B_01', undefined],
      ['Pneu.ValveGroup.ControlBlock_…', '1'],
    ]);
  });

  it.skipIf(!existsSync(wasm))('bobina e contatos ligados por rótulo (sem diferenciar maiúsculas) comutam quando a bobina atraca (10.1, grupo 1)', async () => {
    const label = (c: ComponentObject, text: string) => {
      const b = c.connectors.find((x) => x.ident === 'S');
      if (b) b.label = text;
    };
    const p = page((d) => {
      d.objects.push(component('ET.Source.IndependentVoltageSource', 'O1', (c) => setConst(c, 'v', '24', 'V')));
      d.objects.push(component('ET.Source.Ground', 'O2'));
      d.objects.push(component('ET.Relay.Relay', 'O3', (c) => label(c, 'K1')));
      d.objects.push(component('ET.Switch.MakeSwitch', 'O4', (c) => label(c, 'K1')));
      d.objects.push(component('ET.Switch.BreakSwitch', 'O5', (c) => label(c, 'k1')));
      d.objects.push(component('ET.Switch.MakeSwitch', 'O6', (c) => label(c, 'K2')));
      commands.addConnect(d, 'O1.p', 'O3.A');
      commands.addConnect(d, 'O1.n', 'O3.B');
      commands.addConnect(d, 'O1.n', 'O2.p');
    });
    const { desc } = translate([{ page: p }], { connectorType: (_, __, connector) => (connector === 'S' ? 'electric-label' : 'electric') });
    const sim = (await loadCore(readFileSync(wasm))).create({ ...desc, observe: [{ component: 'O4', output: 'mode' }, { component: 'O5', output: 'mode' }, { component: 'O6', output: 'mode' }] });
    sim.advance(0.5);
    const s = sim.readSamples(sim.sampleTotal - 1, 1);
    // mode = contato acionado (o fechador fecha, o abridor abre); o de outro rótulo fica parado.
    expect([s.data[1], s.data[2], s.data[3]]).toEqual([1, 1, 0]);
    sim.destroy();
  });

  it.skipIf(!existsSync(wasm))('régua encaixada no cilindro: a marca na faixa da posição aciona o sensor de mesmo rótulo (10.3, grupo 2)', async () => {
    const label = (c: ComponentObject, text: string) => {
      const b = c.connectors.find((x) => x.ident === 'S');
      if (b) b.label = text;
    };
    const p = page((d) => {
      d.objects.push(component('Pneu.Actuator.CYL_CONF', 'O1', (c) => setConst(c, 'xStart', '160', 'mm')));
      d.objects.push(
        component('Mech.FS3.DistanceRule', 'O2', (c) => {
          setParam(c, 'label1', '1S1');
          setConst(c, 'x11', '0', 'mm');
          setConst(c, 'x12', '10', 'mm');
          setParam(c, 'label2', '1S2');
          setConst(c, 'x21', '150', 'mm');
          setConst(c, 'x22', '200', 'mm');
        }),
      );
      d.objects.push(component('ET.Source.IndependentVoltageSource', 'O3', (c) => setConst(c, 'v', '24', 'V')));
      d.objects.push(component('ET.Source.Ground', 'O4'));
      d.objects.push(component('ET.Switch.ProximitySwitch_ind', 'O5', (c) => label(c, '1S1')));
      d.objects.push(component('ET.Switch.ProximitySwitch_ind', 'O6', (c) => label(c, '1s2')));
      for (const s of ['O5', 'O6']) {
        commands.addConnect(d, 'O3.p', `${s}.A`);
        commands.addConnect(d, 'O3.n', `${s}.B`);
      }
      commands.addConnect(d, 'O3.n', 'O4.p');
    });
    const type = (component: string, connector: string) =>
      component === 'O1' ? (connector === 'M' ? 'mechanical' : 'pneumatic') : component === 'O2' ? (connector === 'M' ? 'mechanical' : 'mechanical-label') : connector === 'S' ? 'mechanical-label' : 'electric';
    const { desc } = translate([{ page: p }], { connectorType: (_, c, k) => type(c, k), attachments: () => [['O2.M', 'O1.M']] });
    const sim = (await loadCore(readFileSync(wasm))).create({ ...desc, observe: [{ component: 'O5', output: 'mode' }, { component: 'O6', output: 'mode' }] });
    sim.advance(0.1);
    const s = sim.readSamples(sim.sampleTotal - 1, 1);
    // Êmbolo parado em 160 mm: fora da marca 1 (0 a 10 mm), dentro da 2 (150 a 200 mm).
    expect([s.data[1], s.data[2]]).toEqual([0, 1]);
    sim.destroy();
    // Sem o encaixe, a régua não lê o êmbolo.
    const loose = translate([{ page: p }], { connectorType: (_, c, k) => type(c, k) }).desc;
    const free = (await loadCore(readFileSync(wasm))).create({ ...loose, observe: [{ component: 'O6', output: 'mode' }] });
    free.advance(0.1);
    expect(free.readSamples(free.sampleTotal - 1, 1).data[1]).toBe(0);
    free.destroy();
  });

  it('osciloscópios entram na sonda rápida pela tensão (9.4)', () => {
    const p = page((d) => {
      d.objects.push(component('ET.Source.AC_PowerSource', 'O1'));
      d.objects.push(component('ET.Sensor.Oscilloscope', 'O2'));
      d.objects.push(component('ET.Sensor.Oscilloscope', 'O3'));
    });
    expect(translate([{ page: p }]).desc.probe).toEqual([
      { component: 'O2', output: 'v' },
      { component: 'O3', output: 'v' },
    ]);
    // CH2-ref a CH4-ref vazios, como o padrão do Anexo A: não são valores ilegíveis.
    expect(translate([{ page: p }]).invalid).toEqual([]);
    expect(translate([{ page: p }, { page: p, key: 'B' }]).desc.probe?.map((o) => o.component)).toEqual(['1/O2', '1/O3', 'B/O2', 'B/O3']);
    expect(translate([{ page: page(() => {}) }]).desc.probe).toBeUndefined();
  });

  it.skipIf(!existsSync(wasm))('fonte CA de 1 kHz no osciloscópio: a sonda segue a senoide e dispara na subida (9.4)', async () => {
    const p = page((d) => {
      d.objects.push(
        component('ET.Source.AC_PowerSource', 'O1', (c) => {
          setConst(c, 'frequency', '1000', 'Hz');
          setConst(c, 'amplitude', '5', 'V');
        }),
      );
      d.objects.push(component('ET.Source.Ground', 'O2'));
      d.objects.push(component('ET.Sensor.Oscilloscope', 'O3'));
      commands.addConnect(d, 'O1.p', 'O3.p');
      commands.addConnect(d, 'O1.n', 'O3.n');
      commands.addConnect(d, 'O1.n', 'O2.p');
    });
    const sim = (await loadCore(readFileSync(wasm))).create(translate([{ page: p }]).desc);
    expect(sim.report.probeColumns).toEqual(['t', 'O3.v']);
    sim.setProbe(1e-5);
    sim.advance(0.005);
    const ring = new ProbeRing(sim.report.probeColumns.slice(1));
    const b = sim.readProbe(0, sim.probeTotal);
    ring.append(b.data, b.count, b.width);
    expect(ring.length).toBe(501);
    for (const i of [7, 130, 333, 500]) expect(ring.value(0, i)).toBeCloseTo(5 * Math.sin(2 * Math.PI * 1000 * ring.time(i)), 2);
    // 5·sen(2πft) = 2,5 V subindo em t = 1/12 ms + k ms; com 2 ms de tela depois, o último é 2,083 ms.
    expect(ring.trigger(0, 2.5, true, 0.002)).toBeCloseTo(0.002 + 1 / 12000, 6);
    sim.destroy();
  });

  it.skipIf(!existsSync(wasm))('o núcleo monta e simula a tradução: linha longa enche o manômetro; o bujão fecha o conector', async () => {
    const p = page((d) => {
      d.objects.push(component('Pneu.Supply.AirSupply', 'O1'));
      d.objects.push(component('Pneu.Sensor.Manometer', 'O2'));
      d.objects.push(component('Pneu.Sensor.Manometer', 'O3', (c) => ((c.connectors[0] as ComponentObject['connectors'][number]).termination = 'plug')));
      d.objects.push(longLine('O9', '2'));
      commands.addConnect(d, 'O1.A', 'O2.A', undefined, { lineRef: 'O9' });
    });
    const { desc } = translate([{ page: p }]);
    const sim = (await loadCore(readFileSync(wasm))).create({ ...desc, observe: [{ component: 'O2', output: 'p' }], options: { verification: true } });
    expect(sim.report.warnings).toEqual([]);
    expect(sim.report.openPorts).toEqual([]);
    sim.advance(1);
    const s = sim.readSamples(sim.sampleTotal - 1, 1);
    expect(s.data[1]).toBeCloseTo(6e5, -2);
    sim.destroy();
  });
});

describe('configuração de editor ausente (5.7)', () => {
  it('a válvula sem configuração gravada recebe a padrão; a gravada prevalece', () => {
    const p = page((d) => {
      d.objects.push(component('Pneu.DirectionalValve.FivePins', 'O1'));
      d.objects.push(component('Pneu.DirectionalValve.FivePins', 'O2', (c) => setParam(c, 'editor-config', JSON.stringify(VALVE_CONFIG))));
    });
    const fallback = { boxes: [[['C1', 'C2']], [['C1', 'C3']]] };
    const { desc } = translate([{ page: p }], { defaultConfig: (cls) => (cls.includes('DirectionalValve') ? fallback : undefined) });
    expect(desc.components.find((c) => c.id === 'O1')?.config).toEqual(fallback);
    expect(desc.components.find((c) => c.id === 'O2')?.config).toEqual(VALVE_CONFIG);
  });
});

describe('falhas da configuração ativa (11.1, 11.3)', () => {
  const failure = (ident: string, failureCase: number, consts: { ident: string; value: string; unit?: string }[] = []): ComponentFailure => ({
    ident,
    failureCase,
    consts: consts.map((c) => ({ ...c, unit: c.unit ?? '', extra: [] })),
    extra: [],
    extraChildren: [],
  });

  it('error_mode e parâmetros de falha em SI; caso fora da lista e valor ilegível vão para os ilegíveis', () => {
    const p = page((d) => {
      for (const ident of ['O1', 'O2', 'O3', 'O4']) d.objects.push(component('ET.Basic.Resistor', ident));
    });
    const failures = [
      failure('O1', 1, [{ ident: 'R_err', value: '2000', unit: 'Ohm' }]),
      failure('O2', 9),
      failure('O3', 0),
      failure('O4', 2, [{ ident: 'R_err', value: 'x', unit: 'Ohm' }]),
    ];
    const t = translate([{ page: p }, { page: p, key: 'B' }], { failures: (index) => (index === 0 ? failures : undefined) });
    const byId = new Map(t.desc.components.map((c) => [c.id, c]));
    expect(byId.get('1/O1')?.params).toMatchObject({ error_mode: 1, R_err: 2000 });
    expect(byId.get('1/O2')?.params?.error_mode).toBeUndefined();
    expect(byId.get('1/O3')?.params?.error_mode).toBeUndefined();
    expect(byId.get('1/O4')?.params).toMatchObject({ error_mode: 2 });
    expect(byId.get('B/O1')?.params?.error_mode).toBeUndefined();
    expect(t.invalid).toEqual(['O2.error_mode', 'O4.R_err']);
    expect([...t.faulty]).toEqual([
      ['0:O1', '1/O1'],
      ['0:O4', '1/O4'],
    ]);
  });

  it('linha ideal com falha vira o componente do domínio entre as pontas; a linha com modelo recebe a falha', () => {
    const p = page((d) => {
      d.objects.push(component('Pneu.Supply.AirSupply', 'O1'));
      d.objects.push(component('Pneu.Sensor.Manometer', 'O2'));
      d.objects.push(component('Pneu.Sensor.Manometer', 'O3'));
      d.objects.push(component('Pneu.Sensor.Manometer', 'O4'));
      d.objects.push(longLine('O9', '2'));
      commands.addConnect(d, 'O1.A', 'O2.A');
      commands.addConnect(d, 'O1.A', 'O3.A', undefined, { lineRef: 'O9' });
      commands.addConnect(d, 'O1.A', 'O4.A');
    });
    const failures = [failure('O1.A_O2.A', 1, [{ ident: 'qNN_err', value: '20', unit: 'l/min' }]), failure('O9', 1)];
    const t = translate([{ page: p }], { failures: () => failures, lineType: () => 'pneumatic' });
    const byId = new Map(t.desc.components.map((c) => [c.id, c]));
    const wire = byId.get('~O1~A_O2~A');
    expect(wire).toMatchObject({ class: 'Pneu.Supply.LongLine', params: { error_mode: 1 } });
    expect(wire?.params?.qNN_err).toBeCloseTo(2 * 0.0002154940200409439, 12);
    expect(byId.get('O9')?.params).toMatchObject({ error_mode: 1, 'model-type': 2 });
    expect(t.origin.get('~O1~A_O2~A')).toEqual({ page: 0, ident: 'O1.A_O2.A' });
    expect(t.desc.connections).toEqual(expect.arrayContaining([['O1.A', '~O1~A_O2~A.A'], ['~O1~A_O2~A.B', 'O2.A'], ['O1.A', 'O4.A']]));
    expect([...t.faulty]).toEqual([
      ['0:O1.A_O2.A', '~O1~A_O2~A'],
      ['0:O9', 'O9'],
    ]);
    // Sem o tipo da linha não há classe: a ligação continua direta.
    expect(translate([{ page: p }], { failures: () => failures }).desc.connections).toEqual(expect.arrayContaining([['O1.A', 'O2.A']]));
  });

  it.skipIf(!existsSync(wasm))('no núcleo: a linha elétrica interrompida corta a corrente até o reparo (error_mode 0)', async () => {
    const p = page((d) => {
      d.objects.push(
        component('ET.Source.LineOrPotential', 'O1', (c) => {
          setParam(c, 'terminal_no', '24');
          setConst(c, 'pot', '24', 'V');
        }),
      );
      d.objects.push(component('ET.Basic.Resistor', 'O2'));
      d.objects.push(
        component('ET.Source.LineOrPotential', 'O3', (c) => {
          setParam(c, 'terminal_no', '0');
          setConst(c, 'pot', '0', 'V');
        }),
      );
      commands.addConnect(d, 'O1.A', 'O2.p');
      commands.addConnect(d, 'O2.n', 'O3.A');
    });
    const t = translate([{ page: p }], { failures: () => [failure('O1.A_O2.p', 1)], lineType: () => 'electric' });
    const r = t.desc.components.find((c) => c.id === 'O2')?.params?.R ?? 100;
    const sim = (await loadCore(readFileSync(wasm))).create({ ...t.desc, observe: [{ component: 'O2', output: 'i' }] });
    expect(sim.report.warnings).toEqual([]);
    const current = () => sim.readSamples(sim.sampleTotal - 1, 1).data[1] as number;
    sim.advance(0.1);
    expect(Math.abs(current())).toBeLessThan(1e-9);
    sim.setParamByName(t.faulty.get(faultKey(0, 'O1.A_O2.p')) as string, 'error_mode', 0);
    sim.advance(0.2);
    expect((current() * r) / 24).toBeCloseTo(1, 4);
    sim.destroy();
  });
});

describe('linhas de conexão ideais (4.8, Simulação)', () => {
  const p = page((d) => {
    d.objects.push(component('Pneu.Supply.AirSupply', 'O1'));
    d.objects.push(component('Pneu.Supply.AirSupply', 'O2'));
    d.objects.push(longLine('O9', '5'));
    commands.addConnect(d, 'O1.A', 'O2.A', undefined, { lineRef: 'O9' });
    d.objects.push(component('Pneu.Supply.LongLine', 'O5'));
  });

  it('ligadas, a linha desenhada com modelo vira ligação direta e a classe de linha posta como componente fica no modelo 0', () => {
    const { desc } = translate([{ page: p }], { idealLines: () => true });
    expect(desc.components.map((c) => c.id)).not.toContain('O9');
    expect(desc.connections).toContainEqual(['O1.A', 'O2.A']);
    expect(desc.components.find((c) => c.id === 'O5')?.params?.['model-type']).toBe(0);
  });

  it('desligadas, a linha entra com o modelo dela', () => {
    const { desc } = translate([{ page: p }], { idealLines: () => false });
    expect(desc.components.find((c) => c.id === 'O9')?.params?.['model-type']).toBe(2);
    expect(desc.connections).toEqual(expect.arrayContaining([['O1.A', 'O9.A'], ['O9.B', 'O2.A']]));
  });
});
