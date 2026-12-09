/**
 * Laço real da simulação (8.3, 8.6): o worker de `src/sim/sim-worker.ts`
 * roda no próprio processo do teste, com o núcleo WASM, por um Worker de
 * mentira que troca as mensagens pela fila de microtarefas. Cobre os
 * testes de aceitação 21.15.6 (parar) e 21.15.7 (câmera lenta).
 */
import { existsSync } from 'node:fs';
import { createPage } from '@sf/document';
import { actuationOf, PageEditor } from '@sf/editor';
import { describe, expect, it } from 'vitest';
import { Store } from '../src/app/store.ts';
import type { DialogRequest } from '../src/dialogs/dialogs.ts';
import { SimulationController } from '../src/sim/controller.ts';
import type { SimulationSession } from '../src/sim/session.ts';
import { sleep, until, useInProcessWorker, wasm } from './in-process-worker.ts';

useInProcessWorker();

/** Fonte U1, chave com trava S1 e botão S2 em paralelo, lâmpada H1. */
function circuit() {
  const ed = new PageEditor(createPage());
  ed.setView({ zoom: 1, x: 0, y: 0 });
  const u = ed.insert('ET.Source.ConstantVoltage', { x: 60, y: 150 });
  const s1 = ed.insert('ET.Switch.MakeSwitchManualDetent', { x: 150, y: 60 });
  const s2 = ed.insert('ET.Switch.MakeSwitchManualNoDetent', { x: 150, y: 240 });
  const h = ed.insert('ET.Sensor.UniversalLamp', { x: 260, y: 150 });
  ed.connectEnds(`${u}.p`, `${s1}.A`);
  ed.connectEnds(`${u}.p`, `${s2}.A`);
  ed.connectEnds(`${s1}.B`, `${h}.p`);
  ed.connectEnds(`${s2}.B`, `${h}.p`);
  ed.connectEnds(`${h}.n`, `${u}.n`);
  return { ed, u, s1, s2, h };
}

async function start(ctrl: SimulationController, dialog: Store<DialogRequest | undefined>, ed: PageEditor): Promise<SimulationSession> {
  ctrl.begin(ed, 'run');
  // Avisos da verificação (conectores de sinal livres): continuar.
  const d = dialog.state;
  if (d?.kind === 'check') d.onContinue?.();
  const session = await until(() => ctrl.sessionOf(ed), 'a sessão');
  await until(() => session.state.state.status === 'running' && session.view !== undefined, 'a simulação rodando');
  return session;
}

const object = (ed: PageEditor, ident: string) => ed.state.scene.components.get(ident)?.object;
const param = (ed: PageEditor, ident: string, name: string) => object(ed, ident)?.parameters.find((p) => p.ident === name)?.value;
/** Valores com unidade ficam nas constantes do componente. */
const constant = (ed: PageEditor, ident: string, name: string) => {
  const o = object(ed, ident);
  return o && 'consts' in o ? o.consts.find((c) => c.ident === name) : undefined;
};

describe.skipIf(!existsSync(wasm))('laço real da simulação', () => {
  it('21.15.6: parar devolve chaves à posição normal e guarda o valor de ajuste (8.6)', async () => {
    const { ed, u, s1, s2, h } = circuit();
    const dialog = new Store<DialogRequest | undefined>(undefined);
    const ctrl = new SimulationController(dialog);
    let session = await start(ctrl, dialog, ed);
    const current = () => session.view?.values(0, h)?.('I') ?? Number.NaN;
    const item = (id: string) => ed.state.scene.components.get(id)?.object;
    const latch = actuationOf(item(s1) as never);
    const push = actuationOf(item(s2) as never);
    expect(latch).toEqual({ kind: 'latching', param: 'actuated' });
    expect(push).toEqual({ kind: 'momentary', param: 'actuated' });
    await sleep(100);
    expect(current()).toBeCloseTo(0, 6);

    // S1 com trava, S2 fixado com Shift+clique e U1 ajustada para 24 V.
    session.press(0, s1, latch as never, { shift: false, ctrl: false });
    session.press(0, s2, push as never, { shift: true, ctrl: false });
    session.release();
    session.adjust({ page: 0, ident: u, param: 'v' }, 24);
    await until(() => current() > 0.4, 'a lâmpada acesa com 24 V');
    expect(session.value({ page: 0, ident: s1, param: 'actuated' })).toBe(1);
    expect(session.value({ page: 0, ident: s2, param: 'actuated' })).toBe(1);
    const before = { s1: param(ed, s1, 'actuated'), s2: param(ed, s2, 'actuated') };

    ctrl.stop(ed);
    expect(ctrl.sessionOf(ed)).toBeUndefined();
    // O ajuste vai para o documento; as chaves, não (voltam à posição normal).
    expect(constant(ed, u, 'v')).toEqual({ ident: 'v', value: '24', unit: 'V' });
    expect(param(ed, s1, 'actuated')).toBe(before.s1);
    expect(param(ed, s2, 'actuated')).toBe(before.s2);

    // De novo: chaves abertas, lâmpada apagada, fonte com os 24 V guardados.
    session = await start(ctrl, dialog, ed);
    await sleep(100);
    expect(session.value({ page: 0, ident: s1, param: 'actuated' })).toBe(0);
    expect(session.value({ page: 0, ident: s2, param: 'actuated' })).toBe(0);
    expect(session.value({ page: 0, ident: u, param: 'v' })).toBe(24);
    expect(current()).toBeCloseTo(0, 6);
    session.press(0, s1, latch as never, { shift: false, ctrl: false });
    await until(() => current() > 0.4, 'a lâmpada acesa de novo');
    ctrl.stop(ed, false);
  }, 30000);

  it('21.15.7: com câmera lenta 10, um segundo simulado dura 10 s de relógio (± 2 %)', async () => {
    const { ed } = circuit();
    const dialog = new Store<DialogRequest | undefined>(undefined);
    const ctrl = new SimulationController(dialog);
    const session = await start(ctrl, dialog, ed);
    // Na partida vale o fator da página (8.3); o controle da faixa muda o das simulações abertas.
    ctrl.slowMotion.set(10);
    const marks: { real: number; sim: number }[] = [];
    const off = session.frames.subscribe(() => marks.push({ real: performance.now(), sim: session.view?.time ?? 0 }));
    await sleep(4500);
    off();
    ctrl.stop(ed, false);
    // Do primeiro quadro depois de meio segundo (o ritmo já firme) ao último.
    const first = marks.find((m) => m.real - (marks[0]?.real ?? 0) >= 500);
    const last = marks.at(-1);
    if (!first || !last) throw new Error('sem quadros');
    const wall = (last.real - first.real) / 1000;
    const ratio = wall / (last.sim - first.sim);
    expect(wall).toBeGreaterThan(3.5);
    expect(ratio).toBeGreaterThan(10 * 0.98);
    expect(ratio).toBeLessThan(10 * 1.02);
  }, 30000);
});
