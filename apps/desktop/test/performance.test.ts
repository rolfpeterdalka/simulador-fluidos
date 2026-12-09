/**
 * Desempenho (21.16): circuito eletropneumático de 100 componentes com
 * quatro cilindros em sequência, no núcleo WASM que o aplicativo usa.
 *
 * Cada cilindro tem uma válvula 5/2 com solenoide e retorno por mola,
 * reguladoras de fluxo na saída, silenciadores, uma régua com marcas no
 * início e no fim do curso, dois sensores de proximidade, cada um com um
 * relé e uma lâmpada. O relé K0 faz o ciclo: com os quatro recuados, liga
 * e se mantém; A avança, o fim de A liga B, o de B liga C, o de C liga D, e
 * o fim de D desliga K0. Os quatro recuam e o ciclo recomeça.
 */
import { existsSync, readFileSync } from 'node:fs';
import { commands, createPage, loadPage, savePage } from '@sf/document';
import { editorConfigOf, PageEditor, valveEditor } from '@sf/editor';
import { type CircuitDesc, type Core, frameLayout, loadCore } from '@sf/sim';
import { beforeAll, describe, expect, it } from 'vitest';
import { Store } from '../src/app/store.ts';
import type { DialogRequest } from '../src/dialogs/dialogs.ts';
import { SimulationController } from '../src/sim/controller.ts';
import { until, useInProcessWorker, wasm } from './in-process-worker.ts';

useInProcessWorker();

type Comp = { id: string; class: string; params?: Record<string, number>; config?: unknown };

/** O circuito, com os ids prefixados por `p` (para várias cópias numa página). */
export function sequenceCircuit(p = ''): { components: Comp[]; connections: [string, string][] } {
  const components: Comp[] = [];
  const connections: [string, string][] = [];
  const add = (id: string, cls: string, extra: Omit<Comp, 'id' | 'class'> = {}) => {
    components.push({ id: p + id, class: cls, ...extra });
    return p + id;
  };
  const wire = (a: string, b: string) => connections.push([a, b]);
  let rails = 0;
  const rail = (volts: 24 | 0) => `${add(`X${++rails}`, volts ? 'ET.Source.Pot24V' : 'ET.Source.Pot0V')}.A`;

  const supply = add('S', 'Pneu.Supply.AirSupply');
  const valveConfig = {
    boxes: [
      [
        ['C1', 'C4'],
        ['C2', 'C3'],
      ],
      [
        ['C1', 'C2'],
        ['C4', 'C5'],
      ],
    ],
    left: { spring: true },
    right: { solenoid: true },
  };
  for (let i = 1; i <= 4; i++) {
    const z = add(`${i}A`, 'Pneu.Actuator.CYL_CONF');
    const v = add(`${i}V`, 'Pneu.DirectionalValve.FivePins', { config: valveConfig });
    const y = add(`${i}Y`, 'ET.Relay.ValveSolenoid');
    const g = add(`${i}G`, 'Mech.FS3.DistanceRule', { params: { x11: 0, x12: 0.002, x21: 0.198, x22: 0.2 } });
    const fa = add(`${i}FA`, 'Pneu.FlowValve.ThrottleCheckValve');
    const fb = add(`${i}FB`, 'Pneu.FlowValve.ThrottleCheckValve');
    const q3 = add(`${i}Q3`, 'Pneu.Supply.Silencer');
    const q5 = add(`${i}Q5`, 'Pneu.Supply.Silencer');
    wire(`${supply}.A`, `${v}.C1`);
    wire(`${v}.C2`, `${fa}.B`);
    wire(`${fa}.A`, `${z}.A`);
    wire(`${v}.C4`, `${fb}.B`);
    wire(`${fb}.A`, `${z}.B`);
    wire(`${v}.C3`, `${q3}.A`);
    wire(`${v}.C5`, `${q5}.A`);
    wire(`${y}.E`, `${v}.ER`);
    wire(`${g}.M`, `${z}.M`);
    // Sensores do início (S1) e do fim (S2) do curso, cada um com relé e lâmpada.
    for (const s of [1, 2]) {
      const b = add(`${i}B${s}`, 'ET.Switch.ProximitySwitch_mag');
      const k = add(`K${i}${s}`, 'ET.Relay.Relay');
      const h = add(`${i}H${s}`, 'ET.Sensor.IndicatorLight');
      const plus = rail(24);
      const zero = rail(0);
      wire(`${g}.S${s}`, `${b}.S`);
      wire(plus, `${b}.A`);
      wire(zero, `${b}.B`);
      wire(`${b}.C`, `${k}.A`);
      wire(`${k}.B`, zero);
      wire(`${b}.C`, `${h}.p`);
      wire(`${h}.n`, zero);
    }
  }
  // Contato de um relé: o S do contato segue o S do relé.
  let contacts = 0;
  const contact = (relay: string, kind: 'make' | 'break') => {
    const c = add(`${relay}c${++contacts}`, kind === 'make' ? 'ET.Switch.MakeSwitch' : 'ET.Switch.BreakSwitch');
    wire(`${p}${relay}.S`, `${c}.S`);
    return c;
  };
  // K0: os quatro recuados (em série) ou a retenção, e o fim de D abrindo o circuito.
  const k0 = add('K0', 'ET.Relay.Relay');
  const plus = rail(24);
  let at = plus;
  for (let i = 1; i <= 4; i++) {
    const c = contact(`K${i}1`, 'make');
    wire(at, `${c}.A`);
    at = `${c}.B`;
  }
  const hold = contact('K0', 'make');
  wire(plus, `${hold}.A`);
  wire(`${hold}.B`, at);
  const stop = contact('K42', 'break');
  wire(at, `${stop}.A`);
  wire(`${stop}.B`, `${k0}.A`);
  wire(`${k0}.B`, rail(0));
  // Solenoides: Y1 com K0; Y2, Y3 e Y4 com K0 e o fim do cilindro anterior.
  for (let i = 1; i <= 4; i++) {
    const c = contact('K0', 'make');
    wire(rail(24), `${c}.A`);
    let out = `${c}.B`;
    if (i > 1) {
      const e = contact(`K${i - 1}2`, 'make');
      wire(out, `${e}.A`);
      out = `${e}.B`;
    }
    const y = `${p}${i}Y`;
    wire(out, `${y}.A`);
    wire(`${y}.B`, rail(0));
    if (i < 4) {
      const h = add(`${i}HY`, 'ET.Sensor.IndicatorLight');
      wire(`${y}.A`, `${h}.p`);
      wire(`${y}.B`, `${h}.n`);
    }
  }
  return { components, connections };
}

function desc(copies: number): CircuitDesc {
  const parts = Array.from({ length: copies }, (_, k) => sequenceCircuit(copies > 1 ? `c${k + 1}_` : ''));
  return {
    components: parts.flatMap((x) => x.components),
    connections: parts.flatMap((x) => x.connections),
    options: { outputInterval: 0.01 },
  } as unknown as CircuitDesc;
}

describe.skipIf(!existsSync(wasm))('desempenho (21.16)', () => {
  let core: Core;
  beforeAll(async () => {
    core = await loadCore(readFileSync(wasm));
  });

  it('o circuito tem 100 componentes e faz a sequência A+ B+ C+ D+ em ciclo', () => {
    const d = desc(1);
    expect(d.components).toHaveLength(100);
    const sim = core.create(d);
    const layout = frameLayout(sim.report);
    const x = (i: number) => sim.frame()[layout.get(`${i}A`)?.outputs.get('x') ?? -1] ?? Number.NaN;
    // Instante em que cada cilindro chega ao fim pela primeira vez, e quantos ciclos em 20 s.
    const reached: number[] = [];
    let cycles = 0;
    let extended = false;
    for (let t = 0.005; t <= 20; t += 0.005) {
      sim.advance(t);
      for (let i = 1; i <= 4; i++) if (reached[i] === undefined && x(i) > 0.199) reached[i] = sim.time;
      const all = [1, 2, 3, 4].every((i) => x(i) > 0.199);
      if (all && !extended) cycles++;
      if ([1, 2, 3, 4].every((i) => x(i) < 0.001)) extended = false;
      else if (all) extended = true;
    }
    sim.destroy();
    const order = reached.slice(1);
    expect(order).toHaveLength(4);
    expect(order.every((t, k) => k === 0 || t > (order[k - 1] as number))).toBe(true);
    expect(cycles).toBeGreaterThanOrEqual(3);
    console.info(`[21.16] fins de curso em ${order.map((t) => t.toFixed(3)).join(', ')} s; ${cycles} ciclos em 20 s`);
  });

  it('100 % do tempo real sustentado com 100 componentes (8.3, 18.5)', () => {
    const sim = core.create(desc(1));
    const SPAN = 30;
    const begin = performance.now();
    // Como o laço do aplicativo: passos de 20 ms simulados, com o quadro lido a cada passo.
    const steps: number[] = [];
    for (let t = 0.02; t <= SPAN + 1e-9; t += 0.02) {
      const s = performance.now();
      sim.advance(t);
      sim.frame();
      steps.push(performance.now() - s);
    }
    const wall = (performance.now() - begin) / 1000;
    sim.destroy();
    // Sustentado: o pior segundo simulado (50 passos seguidos) também cabe em um segundo de relógio.
    let worstSecond = 0;
    for (let k = 0; k + 50 <= steps.length; k++) worstSecond = Math.max(worstSecond, steps.slice(k, k + 50).reduce((a, b) => a + b, 0));
    const speed = SPAN / wall;
    console.info(`[21.16] ${SPAN} s simulados em ${wall.toFixed(2)} s: ${(100 * speed).toFixed(0)} % do tempo real; pior segundo simulado em ${worstSecond.toFixed(0)} ms; pior passo ${Math.max(...steps).toFixed(1)} ms`);
    expect(speed).toBeGreaterThan(1);
    expect(worstSecond).toBeLessThan(1000);
  }, 120000);

  it('modelo de 300 componentes construído em menos de 3 s', () => {
    const d = desc(3);
    expect(d.components).toHaveLength(300);
    const begin = performance.now();
    const sim = core.create(d);
    sim.advance(1e-3);
    const ms = performance.now() - begin;
    sim.destroy();
    console.info(`[21.16] construção do modelo de 300 componentes: ${ms.toFixed(0)} ms`);
    expect(ms).toBeLessThan(3000);
  });
});

/**
 * O mesmo circuito, três vezes, numa página do editor: componentes em grade,
 * linhas roteadas entre os conectores físicos e rótulos nos acoplamentos
 * (relé e contatos, marca da régua e sensor, solenoide), como o usuário
 * desenharia.
 */
function page300(): PageEditor {
  const ed = new PageEditor(createPage());
  ed.setView({ zoom: 1, x: 0, y: 0 });
  const parts = [1, 2, 3].map((k) => sequenceCircuit(`c${k}_`));
  const ids = new Map<string, string>();
  const params = new Map<string, Record<string, number>>();
  parts
    .flatMap((x) => x.components)
    .forEach((c, k) => {
      ids.set(c.id, ed.insert(c.class, { x: 60 + (k % 25) * 96, y: 60 + Math.floor(k / 25) * 120 }));
      if (c.params) params.set(c.id, c.params);
    });
  // Válvulas 5/2 com retorno por mola e solenoide, pelo editor de válvulas (5.7).
  for (const c of parts.flatMap((x) => x.components)) {
    if (c.class !== 'Pneu.DirectionalValve.FivePins') continue;
    const ident = ids.get(c.id) as string;
    const object = ed.state.scene.components.get(ident)?.object;
    const base = valveEditor.readValve(c.class, object ? editorConfigOf(object as never) : undefined);
    ed.applyComponentProperties([ident], { config: { ...base, left: { spring: true }, right: { solenoid: true } } });
  }
  const at = (end: string) => {
    const dot = end.lastIndexOf('.');
    return { id: end.slice(0, dot), ident: ids.get(end.slice(0, dot)) as string, connector: end.slice(dot + 1) };
  };
  const labels: [string, string, string][] = [];
  const marks: [string, number, string][] = [];
  for (const [a, b] of parts.flatMap((x) => x.connections)) {
    const p = at(a);
    const q = at(b);
    if (/^Sd$/.test(p.connector)) marks.push([p.ident, Number(p.connector.slice(1)), q.id]);
    if (p.connector === 'S' || /^Sd$/.test(p.connector) || p.connector === 'E') {
      // Acoplamento lógico: o mesmo rótulo nas duas pontas (3.5).
      if (p.connector !== 'E' && !/^Sd$/.test(p.connector)) labels.push([p.ident, 'S', p.id]);
      if (q.connector === 'S') labels.push([q.ident, 'S', /^Sd$/.test(p.connector) ? q.id : p.id]);
      if (p.connector === 'E') labels.push([p.ident, 'E', p.id], [q.ident, q.connector, p.id]);
      continue;
    }
    ed.connectEnds(`${p.ident}.${p.connector}`, `${q.ident}.${q.connector}`);
  }
  ed.apply('Rótulos e marcas', (page) => {
    for (const [ident, connector, text] of labels) commands.setConnectorProperties(page, ident, connector, { label: text });
    for (const [ident, k, text] of marks) commands.setParameter(page, ident, `label${k}`, text);
    for (const [id, values] of params) for (const [name, v] of Object.entries(values)) commands.setConst(page, ids.get(id) as string, name, String(v * 1000), 'mm');
  });
  return ed;
}

describe.skipIf(!existsSync(wasm))('desempenho da página (21.16)', () => {
  it('página de 300 componentes abre em menos de 2 s e o modelo fica pronto em menos de 3 s', async () => {
    const built = page300();
    expect(built.state.scene.components.size).toBe(300);
    const lines = built.state.page.objects.filter((o) => o.kind === 'connect').length;
    const bytes = savePage(built.state.page);

    // Abrir: ler o arquivo e montar a cena do editor (sem o desenho na tela, que não existe no teste).
    const t0 = performance.now();
    const { page } = loadPage(bytes);
    const ed = new PageEditor(page);
    const open = performance.now() - t0;
    expect(ed.state.scene.components.size).toBe(300);

    // Construir: verificação, tradução, carga do núcleo e montagem, até a simulação rodar (8.2).
    const dialog = new Store<DialogRequest | undefined>(undefined);
    const ctrl = new SimulationController(dialog);
    const t1 = performance.now();
    ctrl.begin(ed, 'run');
    const d = dialog.state;
    if (d?.kind === 'check') d.onContinue?.();
    const session = await until(() => ctrl.sessionOf(ed), 'a sessão');
    await until(() => session.state.state.status !== 'building' || dialog.state?.kind === 'confirm' || undefined, 'o modelo', 60000);
    if (dialog.state?.kind === 'confirm') throw new Error(`falhou: ${dialog.state.message}`);
    const build = performance.now() - t1;
    const status = session.state.state.status;
    ctrl.stop(ed, false);
    console.info(`[21.16] página de 300 componentes e ${lines} linhas (${(bytes.length / 1024).toFixed(0)} KB): aberta em ${open.toFixed(0)} ms; modelo pronto em ${build.toFixed(0)} ms (${status})`);
    expect(status).toBe('running');
    expect(open).toBeLessThan(2000);
    expect(build).toBeLessThan(3000);
  }, 120000);
});
