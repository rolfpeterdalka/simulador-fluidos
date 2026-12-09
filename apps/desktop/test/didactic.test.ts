import { existsSync, readFileSync } from 'node:fs';
import { FrameView, translate } from '@sf/circuit';
import { createPage, findObject } from '@sf/document';
import { loadCore } from '@sf/sim';
import { PageEditor } from '@sf/editor';
import { describe, expect, it } from 'vitest';
import { BUILTIN_EXERCISES, buildExercise } from '../src/didactic/exercises.ts';

describe('circuitos de exercício (7.4)', () => {
  for (const spec of BUILTIN_EXERCISES) {
    it(`monta "${spec.title}" com todas as ligações`, () => {
      const ed = new PageEditor(createPage());
      expect(buildExercise(ed, spec)).toEqual([]);
      const comps = ed.state.scene.components.size;
      expect(comps).toBe(spec.parts.length);
      // Nenhum conector usado ficou livre.
      for (const [a, b] of spec.wires) for (const ref of [a, b]) expect(ref).toMatch(/\./);
      const lines = ed.state.page.objects.filter((o) => o.kind === 'line' || o.kind === 'connect');
      expect(lines.length).toBeGreaterThanOrEqual(spec.wires.length);
      expect(findObject(ed.state.page.objects, [...ed.state.scene.components.keys()][0] as string)).toBeDefined();
    });
  }
});

const wasm = new URL('../../../packages/sim/wasm/sf_core.wasm', import.meta.url);

describe.skipIf(!existsSync(wasm))('exercício simulado (7.4)', () => {
  it('a lâmpada acende só com o botão pressionado', async () => {
    const spec = BUILTIN_EXERCISES.find((s) => s.id === 'lampada-botao');
    if (!spec) throw new Error('exercício');
    const ed = new PageEditor(createPage());
    buildExercise(ed, spec);
    const byClass = (cls: string) => [...ed.state.scene.components].find(([, c]) => c.object.objectRef === cls)?.[0] as string;
    const lamp = byClass('ET.Sensor.UniversalLamp');
    const button = byClass('ET.Switch.MakeSwitchManualFS4');
    const t = translate([{ page: ed.state.page }]);
    const sim = (await loadCore(readFileSync(wasm))).create({ ...t.desc, options: { verification: true } });
    const view = new FrameView(t, sim.report);
    sim.advance(0.2);
    view.setFrame(sim.frame());
    expect(Math.abs(view.port(0, lamp, 'p')?.flow ?? 1)).toBeLessThan(1e-3);
    sim.setParamByName(button, 'actuated', 1);
    sim.advance(0.4);
    view.setFrame(sim.frame());
    // 12 V numa lâmpada de 12 V e 5 W: perto de 0,42 A.
    expect(Math.abs(view.port(0, lamp, 'p')?.flow ?? 0)).toBeGreaterThan(0.3);
    sim.destroy();
  });
});
