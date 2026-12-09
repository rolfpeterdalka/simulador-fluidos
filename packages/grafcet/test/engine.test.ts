import { describe, expect, it } from 'vitest';
import { type ActionInput, ActionType, type ChartInput, compileChart, Engine, type External, MonitorState, type Resolver } from '../src/index.ts';

/** Circuito de mentira: variáveis externas pelo nome, todas em SI. */
function circuit(spec: Record<string, Partial<External>>) {
  const values = new Map<string, number>();
  const resolver: Resolver = (name, unit) => {
    const e = spec[name];
    if (!e) return undefined;
    const external: External = { key: name, readable: true, writable: false, ...e };
    return unit === 'mm' ? { external, a: 1000 } : { external };
  };
  return { values, resolver };
}

const action = (a: Partial<ActionInput> & { id: string; type: number }): ActionInput => ({ variable: '', condition: '', allocation: '', monitoring: '', tolerance: 0, ...a });

function run(input: ChartInput, resolver: Resolver, values: Map<string, number>) {
  const { chart, issues } = compileChart(input, resolver);
  expect(issues.filter((i) => i.kind !== 'warning')).toEqual([]);
  const engine = new Engine(chart);
  const read = (i: number) => values.get(chart.externals[i]?.key ?? '') ?? 0;
  const step = (id: string) => engine.active[chart.steps.findIndex((s) => s.id === id)];
  const variable = (name: string) => engine.values[chart.variables.findIndex((v) => v.name === name)];
  return { chart, engine, read, step, variable, at: (t: number) => engine.evaluate(t, read) };
}

describe('evolução do GRAFCET (12.5, 21.13)', () => {
  // 21.13, caso 1: contador com evolução fugaz.
  const counter: ChartInput = {
    partials: [],
    steps: [
      { id: 'E0', name: '0', initial: true },
      { id: 'E1', name: '1' },
      { id: 'E2', name: '2' },
    ],
    transitions: [
      { id: 'T1', condition: 'RE -S1', before: ['E0'], after: ['E1'] },
      { id: 'T2', condition: '1', before: ['E1'], after: ['E0'] },
      { id: 'T3', condition: '[C >= 3]', before: ['E0'], after: ['E2'] },
    ],
    actions: [
      action({ id: 'A1', type: ActionType.OnActivation, step: 'E1', variable: 'C', allocation: 'C + 1' }),
      action({ id: 'A2', type: ActionType.Assignation, step: 'E2', variable: 'H1' }),
      action({ id: 'A3', type: ActionType.Assignation, step: 'E1', variable: 'L' }),
    ],
  };

  it('contador: a etapa 1 é fugaz, C conta os acionamentos e a etapa 2 ativa no terceiro', () => {
    const { values, resolver } = circuit({ '-S1': { bool: true } });
    const g = run(counter, resolver, values);
    g.engine.start(0, g.read);
    expect([g.step('E0'), g.step('E1'), g.step('E2')]).toEqual([1, 0, 0]);
    let t = 0;
    for (let press = 1; press <= 3; press++) {
      values.set('-S1', 1);
      const e = g.at((t += 0.1));
      expect(e.changed).toBe(true);
      expect(g.step('E1')).toBe(0);
      expect(g.variable('L')).toBe(0);
      expect(g.variable('C')).toBe(press);
      expect(g.step('E2')).toBe(press === 3 ? 1 : 0);
      values.set('-S1', 0);
      g.at((t += 0.1));
    }
    expect([g.step('E0'), g.step('E2'), g.variable('H1')]).toEqual([0, 1, 1]);
  });

  it('retardo 2s/X2: a ação contínua dura 2 s, com o instante do temporizador', () => {
    const { values, resolver } = circuit({ a: {} });
    const g = run(
      {
        partials: [],
        steps: [
          { id: 'E2', name: '2', initial: false },
          { id: 'E1', name: '1', initial: true },
          { id: 'E3', name: '3' },
        ],
        transitions: [
          { id: 'T1', condition: 'a', before: ['E1'], after: ['E2'] },
          { id: 'T2', condition: '2s/X2', before: ['E2'], after: ['E3'] },
        ],
        actions: [action({ id: 'A', type: ActionType.Assignation, step: 'E2', variable: 'H1' })],
      },
      resolver,
      values,
    );
    g.engine.start(0, g.read);
    expect(g.engine.nextTime()).toBe(Number.POSITIVE_INFINITY);
    values.set('a', 1);
    g.at(0.5);
    expect(g.variable('H1')).toBe(1);
    expect(g.engine.nextTime()).toBeCloseTo(2.5, 12);
    g.at(2.499);
    expect(g.variable('H1')).toBe(1);
    g.at(g.engine.nextTime());
    expect([g.step('E2'), g.step('E3'), g.variable('H1')]).toEqual([0, 1, 0]);
  });

  it('forçamento G1 {INIT}: repõe a situação inicial e congela o parcial enquanto ativo', () => {
    const { values, resolver } = circuit({ a: {}, c: {} });
    const g = run(
      {
        partials: ['1', '2'],
        steps: [
          { id: 'E10', name: '10', partial: '1', initial: true },
          { id: 'E11', name: '11', partial: '1' },
          { id: 'E20', name: '20', partial: '2', initial: true },
          { id: 'E21', name: '21', partial: '2' },
        ],
        transitions: [
          { id: 'T1', partial: '1', condition: 'a', before: ['E10'], after: ['E11'] },
          { id: 'T2', partial: '1', condition: 'NOT a', before: ['E11'], after: ['E10'] },
          { id: 'T3', partial: '2', condition: 'c', before: ['E20'], after: ['E21'] },
          { id: 'T4', partial: '2', condition: 'NOT c', before: ['E21'], after: ['E20'] },
        ],
        actions: [action({ id: 'F', type: ActionType.ForcingControl, step: 'E21', forcing: { partial: 'G1', steps: 'INIT' } })],
      },
      resolver,
      values,
    );
    g.engine.start(0, g.read);
    values.set('a', 1);
    g.at(0.1);
    expect([g.step('E10'), g.step('E11')]).toEqual([0, 1]);
    values.set('c', 1);
    g.at(0.2);
    expect([g.step('E10'), g.step('E11'), g.step('E21')]).toEqual([1, 0, 1]);
    // Forçado, o parcial 1 não evolui, mesmo com a condição de T1 verdadeira.
    g.at(0.3);
    expect(g.step('E11')).toBe(0);
    values.set('c', 0);
    g.at(0.4);
    expect([g.step('E20'), g.step('E11')]).toEqual([1, 1]);
  });

  it('monitoramento: condição falsa na hora, falha depois da tolerância (12.8)', () => {
    const { values, resolver } = circuit({ '-1A1.v': {} });
    const g = run(
      {
        partials: [],
        steps: [{ id: 'E1', name: '1', initial: true }],
        transitions: [],
        actions: [action({ id: 'A', type: ActionType.Assignation, step: 'E1', variable: 'Y1', monitoring: '-1A1.v [m/s] > 0.001', tolerance: 1 })],
      },
      resolver,
      values,
    );
    g.engine.start(0, g.read);
    expect(g.engine.monitor[0]).toBe(MonitorState.False);
    expect(g.engine.nextTime()).toBe(1);
    expect(g.at(0.5).failed).toEqual([]);
    expect(g.at(1).failed).toEqual([0]);
    expect(g.engine.monitor[0]).toBe(MonitorState.Failed);
    values.set('-1A1.v', 0.2);
    g.at(1.2);
    expect(g.engine.monitor[0]).toBe(MonitorState.Ok);
  });

  it('escritas externas só quando mudam; alocações memorizadas e unidade convertida', () => {
    const { values, resolver } = circuit({ '-S2': { bool: true, writable: true }, '-V1.level': { writable: true }, '-1A1.x': {} });
    const g = run(
      {
        partials: [],
        steps: [
          { id: 'E1', name: '1', initial: true },
          { id: 'E2', name: '2' },
        ],
        transitions: [{ id: 'T1', condition: '-1A1.x [mm] >= 100', before: ['E1'], after: ['E2'] }],
        actions: [
          action({ id: 'A1', type: ActionType.Assignation, step: 'E1', variable: '-S2' }),
          action({ id: 'A2', type: ActionType.OnActivation, step: 'E2', variable: '-V1.level', allocation: '40' }),
        ],
      },
      resolver,
      values,
    );
    const key = (i: number) => g.chart.externals[i]?.key;
    expect(g.engine.start(0, g.read).writes.map(([i, v]) => [key(i), v])).toEqual([['-S2', 1]]);
    expect(g.at(0.1).writes).toEqual([]);
    values.set('-1A1.x', 0.1);
    expect(g.at(0.2).writes.map(([i, v]) => [key(i), v])).toEqual([
      ['-S2', 0],
      ['-V1.level', 40],
    ]);
    expect(g.chart.readsExternal).toBe(true);
  });

  it('macroetapa, envolvente com ligação de ativação e variáveis XM e XG', () => {
    const { values, resolver } = circuit({ a: {}, b: {}, c: {} });
    const g = run(
      {
        partials: ['5'],
        steps: [
          { id: 'E1', name: '1', initial: true },
          { id: 'M2', name: '2', kind: 'macro' },
          { id: 'E3', name: '3' },
          { id: 'IN', name: '2', kind: 'entry' },
          { id: 'OUT', name: '2', kind: 'exit' },
          { id: 'ENV', name: '4', encloses: ['G5'] },
          { id: 'E50', name: '50', partial: '5', activation: true },
          { id: 'E51', name: '51', partial: '5' },
        ],
        transitions: [
          { id: 'T1', condition: 'a', before: ['E1'], after: ['M2'] },
          { id: 'T2', condition: 'b', before: ['M2'], after: ['E3'] },
          { id: 'TM', condition: '1', before: ['IN'], after: ['OUT'] },
          { id: 'T3', condition: 'XM2 + c', before: ['E3'], after: ['ENV'] },
          { id: 'T4', condition: 'XG5 * NOT c', before: ['ENV'], after: ['E1'] },
          { id: 'T5', partial: '5', condition: 'c', before: ['E50'], after: ['E51'] },
        ],
        actions: [],
      },
      resolver,
      values,
    );
    g.engine.start(0, g.read);
    values.set('a', 1);
    g.at(0.1);
    // A macroetapa ativa a entrada; a evolução fugaz chega à saída.
    expect([g.step('E1'), g.step('IN'), g.step('OUT')]).toEqual([0, 0, 1]);
    values.set('b', 1);
    g.at(0.2);
    expect([g.step('OUT'), g.step('E3')]).toEqual([0, 1]);
    values.set('c', 1);
    g.at(0.3);
    // A envolvente ativa a etapa marcada; o parcial evolui enquanto ela está ativa.
    expect([g.step('ENV'), g.step('E50'), g.step('E51')]).toEqual([1, 0, 1]);
    values.set('c', 0);
    values.set('a', 0);
    g.at(0.4);
    // Desativada a envolvente, o parcial inteiro desativa.
    expect([g.step('ENV'), g.step('E51'), g.step('E1')]).toEqual([0, 0, 1]);
  });

  it('erros: sintaxe (23), nomes desconhecidos e ligações (22)', () => {
    const { issues } = compileChart({
      partials: [],
      steps: [
        { id: 'E1', name: '1', initial: true },
        { id: 'E1b', name: '1' },
      ],
      transitions: [
        { id: 'T1', condition: 'X9 +', before: ['E1'], after: [] },
        { id: 'T2', condition: 'Y7', before: [], after: ['E1'] },
      ],
      actions: [action({ id: 'A1', type: ActionType.OnActivation, variable: 'C', allocation: 'RE a' })],
    });
    expect(issues.map((i) => `${i.element}:${i.field}:${i.kind}:${i.message}`)).toEqual([
      'E1b:name:syntax:etapa 1 repetida',
      'T1:link:link:transição sem etapa seguinte',
      'T1:condition:syntax:expressão incompleta',
      'T2:link:link:transição sem etapa anterior',
      'T2:condition:syntax:variável desconhecida: Y7',
      'A1:link:link:ação sem etapa ligada',
      'A1:allocation:syntax:variável desconhecida: a',
    ]);
  });
});
