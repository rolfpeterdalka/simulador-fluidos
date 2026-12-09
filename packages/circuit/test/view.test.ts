import { existsSync, readFileSync } from 'node:fs';
import { type CircuitPage, commands, type ComponentObject, createComponent, createPage } from '@sf/document';
import { loadCore } from '@sf/sim';
import { type Draft, produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { FrameView, translate } from '../src/index.ts';

const wasm = new URL('../../sim/wasm/sf_core.wasm', import.meta.url);

function page(build: (p: Draft<CircuitPage>) => void): CircuitPage {
  return produce(createPage(), build);
}

function component(classId: string, ident: string, change: (c: ComponentObject) => void = () => {}): ComponentObject {
  const c = createComponent(classId, { ident, x1: 0, y1: 0 });
  change(c);
  return c;
}

const setParam = (c: ComponentObject, ident: string, value: string) => {
  const k = c.parameters.find((x) => x.ident === ident);
  if (k) k.value = value;
  else c.parameters.push({ ident, value });
};
const setConst = (c: ComponentObject, ident: string, value: string, unit: string) => {
  const k = c.consts.find((x) => x.ident === ident);
  if (k) Object.assign(k, { value, unit });
  else c.consts.push({ ident, value, unit });
};

describe.skipIf(!existsSync(wasm))('quadro da simulação visto da página (8.7)', () => {
  it('saídas dos componentes, conectores e estado das linhas pneumáticas e elétricas', async () => {
    const p = page((d) => {
      d.objects.push(component('Pneu.Supply.AirSupply', 'O1'));
      d.objects.push(component('Pneu.Sensor.Manometer', 'O2'));
      d.objects.push(component('Pneu.Sensor.Manometer', 'O3', (c) => ((c.connectors[0] as ComponentObject['connectors'][number]).termination = 'plug')));
      commands.addJunction(d, 'J1', 60, 60, 'pneumatic');
      commands.addConnect(d, 'O1.A', 'J1.1');
      commands.addConnect(d, 'J1.1', 'O2.A');
      d.objects.push(component('ET.Source.LineOrPotential', 'O4', (c) => {
        setParam(c, 'terminal_no', '24');
        setConst(c, 'pot', '24', 'V');
      }));
      d.objects.push(component('ET.Basic.Resistor', 'O5'));
      d.objects.push(component('ET.Source.LineOrPotential', 'O6', (c) => {
        setParam(c, 'terminal_no', '0');
        setConst(c, 'pot', '0', 'V');
      }));
      d.objects.push(component('ET.Basic.Resistor', 'O7'));
      commands.addConnect(d, 'O4.A', 'O5.p');
      commands.addConnect(d, 'O5.n', 'O6.A');
      commands.addConnect(d, 'O6.A', 'O7.p');
      // Outro potencial de 24 V: o mesmo nó de O4, por um trecho sem corrente.
      d.objects.push(component('ET.Source.LineOrPotential', 'O8', (c) => {
        setParam(c, 'terminal_no', '24');
        setConst(c, 'pot', '24', 'V');
      }));
      d.objects.push(component('ET.Basic.Resistor', 'O9'));
      commands.addConnect(d, 'O8.A', 'O9.p');
    });
    const t = translate([{ page: p }]);
    const sim = (await loadCore(readFileSync(wasm))).create({ ...t.desc, options: { verification: true } });
    const view = new FrameView(t, sim.report);
    sim.advance(1);
    view.setFrame(sim.frame());
    expect(view.time).toBeCloseTo(1, 9);
    expect(view.values(0, 'O2')?.('p')).toBeCloseTo(6e5, -2);
    expect(view.values(0, 'O2')?.('desconhecida')).toBeUndefined();
    expect(view.values(0, 'J1')).toBeUndefined();
    expect(view.port(0, 'O2', 'A')?.effort).toBeCloseTo(7e5, -2);
    expect(view.lineState(0, 'O1.A', 'J1.1', 'pneumatic')).toBe('pressure');
    expect(view.lineState(0, 'J1.1', 'O2.A', 'pneumatic')).toBe('pressure');
    // Corrente de 24 V / 100 Ω entrando em O5 por p; O7 pendurado no 0 V não conduz.
    expect(view.port(0, 'O5', 'p')?.flow).toBeCloseTo(0.24, 4); // as fontes têm resistência interna
    expect(view.lineState(0, 'O4.A', 'O5.p', 'electric')).toBe('current');
    expect(view.lineState(0, 'O5.n', 'O6.A', 'electric')).toBe('current');
    // Corrente por trecho: o nó é uma árvore, e os ramos pendurados não conduzem.
    expect(view.lineState(0, 'O6.A', 'O7.p', 'electric')).toBe('idle');
    expect(view.lineState(0, 'O8.A', 'O9.p', 'electric')).toBe('idle');
    // Fluxo por trecho (sentido do fluxo, 8.7): de con1 para con2, positivo entrando no lado de con2.
    expect(view.lineFlow(0, 'O4.A', 'O5.p')).toBeCloseTo(0.24, 4);
    expect(view.lineFlow(0, 'O5.p', 'O4.A')).toBeCloseTo(-0.24, 4);
    expect(view.lineFlow(0, 'O5.n', 'O6.A')).toBeCloseTo(0.24, 4);
    expect(Math.abs(view.lineFlow(0, 'O6.A', 'O7.p') ?? 1)).toBeLessThan(1e-9);
    expect(Math.abs(view.lineFlow(0, 'O1.A', 'J1.1') ?? 1)).toBeLessThan(1e-6);
    // Com um componente no lugar da linha (modelo físico), vale o que entra pela ponta A dele.
    // (O4 e O8, os dois de 24 V, dividem a corrente: sai metade de cada um.)
    expect(view.lineFlow(0, 'O4.A', 'O5.p', ['inexistente', 'O4'])).toBeCloseTo(view.port(0, 'O4', 'A')?.flow as number, 12);
    expect(view.lineFlow(0, 'O4.A', 'O5.p', ['O4'])).toBeCloseTo(-0.12, 4);
    sim.destroy();
  });

  it('nó elétrico com laço: vale a corrente do nó', async () => {
    const p = page((d) => {
      d.objects.push(component('ET.Source.LineOrPotential', 'O1', (c) => {
        setParam(c, 'terminal_no', '24');
        setConst(c, 'pot', '24', 'V');
      }));
      d.objects.push(component('ET.Basic.Resistor', 'O2'));
      d.objects.push(component('ET.Source.LineOrPotential', 'O3', (c) => {
        setParam(c, 'terminal_no', '0');
        setConst(c, 'pot', '0', 'V');
      }));
      d.objects.push(component('ET.Basic.Resistor', 'O4'));
      commands.addConnect(d, 'O1.A', 'O2.p');
      commands.addConnect(d, 'O2.n', 'O3.A');
      commands.addConnect(d, 'O2.n', 'O3.A');
      commands.addConnect(d, 'O3.A', 'O4.p');
    });
    const t = translate([{ page: p }]);
    const sim = (await loadCore(readFileSync(wasm))).create(t.desc);
    const view = new FrameView(t, sim.report);
    sim.advance(0.1);
    view.setFrame(sim.frame());
    expect(view.lineState(0, 'O1.A', 'O2.p', 'electric')).toBe('current');
    expect(view.lineState(0, 'O3.A', 'O4.p', 'electric')).toBe('current');
    // Com laço no nó, o fluxo do trecho não se separa.
    expect(view.lineFlow(0, 'O2.n', 'O3.A')).toBeUndefined();
    sim.destroy();
  });
});
