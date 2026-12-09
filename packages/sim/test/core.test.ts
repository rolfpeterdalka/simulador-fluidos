import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type CircuitDesc, frameLayout, loadCore, SimulationError } from '../src/index.ts';

const wasm = new URL('../wasm/sf_core.wasm', import.meta.url);

/** E = 10 V, R = 1 kΩ, C = 1 µF (τ = 1 ms). */
const rc: CircuitDesc = {
  components: [
    { id: 'V1', class: 'Generic.EffortSource', params: { E: 10 } },
    { id: 'R1', class: 'Generic.Resistor', params: { R: 1000 } },
    { id: 'C1', class: 'Generic.Capacitor', params: { C: 1e-6 } },
    { id: 'GND', class: 'Generic.FixedEffort' },
  ],
  connections: [
    ['V1.a', 'R1.a'],
    ['R1.b', 'C1.a'],
    ['C1.b', 'GND.a'],
    ['V1.b', 'GND.a'],
  ],
  observe: [{ component: 'C1', output: 'u' }],
  options: { verification: true, outputInterval: 1e-4 },
};

describe.skipIf(!existsSync(wasm))('núcleo em WebAssembly (gerado por npm run build:wasm)', () => {
  const load = () => loadCore(readFileSync(wasm));

  it('simula a carga do capacitor de um RC', async () => {
    const sim = (await load()).create(rc);
    expect(sim.report.columns).toEqual(['t', 'C1.u']);
    expect(sim.report.warnings).toEqual([]);
    expect(sim.advance(5e-3)).toBe('reached');
    expect(sim.time).toBe(5e-3);
    const s = sim.readSamples(0, 1000);
    expect(s).toMatchObject({ first: 0, width: 2, count: 51 });
    for (let k = 0; k < s.count; k++) {
      const t = s.data[2 * k];
      const exact = 10 * (1 - Math.exp(-t / 1e-3));
      expect(Math.abs(s.data[2 * k + 1] - exact)).toBeLessThan(1e-4);
    }
    sim.destroy();
    expect(() => sim.advance(1)).toThrow(SimulationError);
  });

  it('o quadro traz saídas, esforços e fluxos de cada componente no instante atual', async () => {
    const sim = (await load()).create(rc);
    sim.advance(5e-3);
    const frame = sim.frame();
    const slots = frameLayout(sim.report);
    const r1 = slots.get('R1');
    const c1 = slots.get('C1');
    expect(frame[0]).toBeCloseTo(5e-3, 12);
    expect(r1?.efforts.size).toBe(2);
    const u = frame[c1?.outputs.get('u') ?? -1] as number;
    expect(u).toBeCloseTo(10 * (1 - Math.exp(-5)), 4);
    // Corrente que entra em R1.a: (10 − u)/R.
    expect(frame[r1?.flows.get('a') ?? -1]).toBeCloseTo((10 - u) / 1000, 8);
    expect(frame.length).toBe(1 + sim.report.components.reduce((n, c) => n + c.outputs.length + 2 * c.ports.length + c.signals.length, 0));
  });

  it('parâmetro mudado durante a simulação vale no próximo evento', async () => {
    const sim = (await load()).create(rc);
    sim.advance(5e-3);
    sim.setParamByName('V1', 'E', 0);
    sim.advance(7e-3);
    const s = sim.readSamples(sim.sampleTotal - 1, 1);
    const u5 = 10 * (1 - Math.exp(-5));
    expect(s.data[1]).toBeCloseTo(u5 * Math.exp(-2), 4);
    sim.reset();
    expect(sim.time).toBe(0);
    expect(sim.sampleTotal).toBe(1);
  });

  it('lista as classes implementadas', async () => {
    const classes = (await load()).classes();
    expect(classes).toContain('Pneu.Supply.AirSupply');
    expect(classes).toContain('Digital.Logo.Logobox');
    expect(classes.length).toBeGreaterThan(200);
  });

  it('descreve um componente com a sua configuração', async () => {
    const core = await load();
    const spec = core.describe({
      id: 'V1',
      class: 'Pneu.DirectionalValve.FivePins',
      config: { boxes: [[['C1', 'C4'], ['C2', 'C3']], [['C1', 'C2'], ['C4', 'C5']]], left: { spring: true }, right: { solenoid: true } },
    });
    expect(spec.ports.map((p) => p.name)).toEqual(['C1', 'C2', 'C3', 'C4', 'C5']);
    expect(spec.ports[0].domain).toBe('pneumatic');
    expect(spec.signals.map((s) => s.name)).toContain('ER');
    expect(spec.params.find((p) => p.name === 'onDelay')?.default).toBeCloseTo(0.02);
    expect(() => core.describe({ id: 'X', class: 'Nada' })).toThrow('classe desconhecida Nada');
  });

  it('erro de montagem vira exceção com a mensagem do núcleo', async () => {
    const core = await load();
    const dup: CircuitDesc = { components: [rc.components[0], rc.components[0]] };
    expect(() => core.create(dup)).toThrow('identificação repetida: V1');
  });
});
