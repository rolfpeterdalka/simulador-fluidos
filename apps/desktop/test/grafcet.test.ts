import { existsSync, readFileSync } from 'node:fs';
import { commands, createComponent, createPage, nextIdent, setProperty } from '@sf/document';
import { PageEditor } from '@sf/editor';
import { translate } from '@sf/circuit';
import { frameLayout, loadCore, type Simulation } from '@sf/sim';
import { describe, expect, it } from 'vitest';
import { GrafcetRunner } from '../src/sim/grafcet-runner.ts';
import { relatedPlcs } from '../src/sim/controller.ts';
import { GrafcetMode, grafcetSetup } from '../src/sim/grafcet.ts';

const wasm = new URL('../../../packages/sim/wasm/sf_core.wasm', import.meta.url);

/** Página com o modo do GRAFCET dado (propriedades próprias, 19.2). */
function editor(mode: GrafcetMode): PageEditor {
  const page = createPage();
  setProperty(page.properties, 'grafcet-properties', 'inherit', 'false');
  setProperty(page.properties, 'grafcet-properties', 'grafcet-mode', String(mode));
  const ed = new PageEditor(page);
  ed.setView({ zoom: 1, x: 0, y: 0 });
  return ed;
}

function place(ed: PageEditor, classId: string, x1: number, y1: number, params: Record<string, string> = {}, designation?: string): string {
  const ident = nextIdent(ed.state.page.objects, 'O');
  const c = createComponent(classId, { ident, x1, y1 });
  for (const [k, v] of Object.entries(params)) {
    const p = c.parameters.find((x) => x.ident === k);
    if (p) p.value = v;
    else c.parameters.push({ ident: k, value: v });
  }
  if (designation) c.dki = { designation: { value: designation, auto: false } };
  ed.apply('Inserir', (p) => commands.addObject(p, c));
  return ident;
}

/** Etapa inicial 0 com uma ação contínua encostada (conector de ação da etapa no da ação). */
function initialWith(ed: PageEditor, variable: string): void {
  place(ed, 'Grafcet.Step', 60, 60, { name: '0', flags: 'initial' });
  place(ed, 'Grafcet.Action', 96, 66, { var: variable });
}

async function simulate(ed: PageEditor): Promise<{ sim: Simulation; runner: GrafcetRunner }> {
  const setup = grafcetSetup(ed);
  if (!setup?.spec) throw new Error(setup?.error ?? 'sem GRAFCET simulado');
  const scene = ed.state.scene;
  const t = translate([{ page: ed.state.page }], { connectorType: (_, component, connector) => scene.components.get(component)?.connectors.find((k) => k.name === connector)?.type });
  const sim = (await loadCore(readFileSync(wasm))).create(t.desc);
  const runner = new GrafcetRunner(setup.spec, sim);
  runner.start(sim);
  return { sim, runner };
}

const out = (sim: Simulation, component: string, name: string) => sim.frame()[frameLayout(sim.report).get(component)?.outputs.get(name) ?? -1];
const effort = (sim: Simulation, component: string, port: string) => sim.frame()[frameLayout(sim.report).get(component)?.efforts.get(port) ?? -1];

describe.skipIf(!existsSync(wasm))('GRAFCET com o núcleo (12.1, 12.7, 21.13)', () => {
  it('caso 5: a ação -S2 não muda o circuito na observação; no controle, muda', async () => {
    const run = async (mode: GrafcetMode) => {
      const ed = editor(mode);
      initialWith(ed, '-S2');
      const sw = place(ed, 'ET.Switch.MakeSwitch', 300, 60, {}, '-S2');
      const { sim, runner } = await simulate(ed);
      sim.advance(0.01);
      const r = { actuated: out(sim, sw, 'mode'), action: runner.frame().values[0] };
      sim.destroy();
      return r;
    };
    const observed = await run(GrafcetMode.Observation);
    const controlled = await run(GrafcetMode.Control);
    expect(observed.action).toBe(1);
    expect(controlled.action).toBe(1);
    expect(controlled.actuated).not.toBe(observed.actuated);
  });

  it('CLP-GRAFCET: isolado, escreve Q0 em qualquer modo e a saída vai a 24 V', async () => {
    const ed = editor(GrafcetMode.Observation);
    initialWith(ed, 'Q0');
    const plc = place(ed, 'ET.PLC.GrafcetPLC_8I8Q', 300, 60);
    const v = place(ed, 'ET.Source.IndependentVoltageSource', 200, 200, { v: '24' });
    const g = place(ed, 'ET.Source.Ground', 200, 300);
    const r = place(ed, 'ET.Basic.Resistor', 400, 200, { R: '1000' });
    for (const [a, b] of [
      [`${v}.p`, `${plc}.p`],
      [`${v}.n`, `${plc}.n`],
      [`${v}.n`, `${g}.p`],
      [`${plc}.Q0`, `${r}.p`],
      [`${r}.n`, `${g}.p`],
    ] as const)
      ed.apply('Linha', (p) => commands.addConnect(p, a, b));
    const setup = grafcetSetup(ed);
    expect(setup?.plc).toBe(plc);
    expect(setup?.spec?.control).toBe(true);
    const { sim } = await simulate(ed);
    sim.advance(0.01);
    expect(Math.abs(effort(sim, plc, 'Q0') - 24)).toBeLessThan(1e-3);
    sim.destroy();
  });

  it('CLP-GRAFCET com página relacionada: o GRAFCET da outra página do projeto escreve nas saídas do CLP', async () => {
    const p1 = editor(GrafcetMode.Observation);
    p1.setPageProperties({ description: 'Comando', pageNumber: '1' });
    const plc = place(p1, 'ET.PLC.GrafcetPLC_8I8Q', 300, 60, { related_grafcet_pages: 'sequência; 9' });
    const v = place(p1, 'ET.Source.IndependentVoltageSource', 200, 200, { v: '24' });
    const g = place(p1, 'ET.Source.Ground', 200, 300);
    const r = place(p1, 'ET.Basic.Resistor', 400, 200, { R: '1000' });
    for (const [a, b] of [
      [`${v}.p`, `${plc}.p`],
      [`${v}.n`, `${plc}.n`],
      [`${v}.n`, `${g}.p`],
      [`${plc}.Q0`, `${r}.p`],
      [`${r}.n`, `${g}.p`],
    ] as const)
      p1.apply('Linha', (p) => commands.addConnect(p, a, b));
    // Só desenho: sem o CLP relacionado, o GRAFCET desta página não seria simulado.
    const p2 = editor(GrafcetMode.Drawing);
    p2.setPageProperties({ description: 'Sequência', pageNumber: '2' });
    initialWith(p2, 'Q0');
    const pages = [p1, p2];
    const related = relatedPlcs(pages, (i) => `${i + 1}/`);
    expect([...related.keys()]).toEqual([1]);
    expect(related.get(1)).toMatchObject({ prefix: '1/', item: { ident: plc } });
    expect(grafcetSetup(p1, { prefix: '1/', page: 0 })).toBeUndefined();
    const setup = grafcetSetup(p2, { prefix: '2/', page: 1, ...(related.get(1) ? { plc: related.get(1) } : {}) });
    expect(setup?.plc).toBe(plc);
    expect(setup?.spec?.control).toBe(true);
    expect(setup?.spec?.bindings.length).toBeGreaterThan(0);
    expect(setup?.spec?.bindings.every((b) => b.component.startsWith('1/'))).toBe(true);
    const spec = setup?.spec;
    if (!spec) throw new Error('sem GRAFCET simulado');
    const t = translate(
      pages.map((e) => ({ page: e.state.page })),
      { connectorType: (i, component, connector) => pages[i]?.state.scene.components.get(component)?.connectors.find((k) => k.name === connector)?.type },
    );
    const sim = (await loadCore(readFileSync(wasm))).create(t.desc);
    new GrafcetRunner(spec, sim).start(sim);
    sim.advance(0.01);
    expect(Math.abs(effort(sim, `1/${plc}`, 'Q0') - 24)).toBeLessThan(1e-3);
    sim.destroy();
  });
});
