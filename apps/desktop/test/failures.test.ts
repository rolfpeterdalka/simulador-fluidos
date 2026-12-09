import type { Translation } from '@sf/circuit';
import { type CircuitPage, commands, type ComponentObject, createComponent, createPage, emptyConfiguration, type FailureConfiguration } from '@sf/document';
import { PageEditor } from '@sf/editor';
import { type Draft, produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { Store } from '../src/app/store.ts';
import { candidateOf, failureCandidates } from '../src/dialogs/failures/candidates.ts';
import type { DialogRequest } from '../src/dialogs/dialogs.ts';
import { FailureController, passwordHash } from '../src/failures/controller.ts';
import { clockText, FaultTracker, repairLog, repairSummary } from '../src/sim/faults.ts';

function config(title: string, change: (f: FailureConfiguration) => void = () => {}): FailureConfiguration {
  const f = emptyConfiguration(title);
  change(f);
  return f;
}

const failure = (ident: string, failureCase: number) => ({ ident, failureCase, consts: [], extra: [], extraChildren: [] });

function resistor(ident: string, designation?: string): ComponentObject {
  const c = createComponent('ET.Basic.Resistor', { ident, x1: ident === 'O1' ? 0 : 400, y1: 0 });
  if (designation) c.dki = { designation: { value: designation, auto: false } };
  return c;
}

function editorWith(build: (p: Draft<CircuitPage>) => void): PageEditor {
  return new PageEditor(produce(createPage(), build));
}

describe('defeitos e reparo na simulação (11.3)', () => {
  const translation = { faulty: new Map([['0:O1', 'O1'], ['0:O1.p_O2.p', '~O1~p_O2~p']]) } as unknown as Translation;
  const tracker = (change: (f: FailureConfiguration) => void = () => {}) => {
    const repaired: string[] = [];
    const c = config('E1', (f) => {
      f.components = [failure('O1', 1), failure('O1.p_O2.p', 1), failure('O9', 2)];
      change(f);
    });
    return { t: new FaultTracker([c], translation, (core) => repaired.push(core)), repaired };
  };

  it('falha específica: só repara quem acerta; o modo de reparo desliga após cada tentativa', () => {
    const { t, repaired } = tracker();
    // O9 não entrou no núcleo: não conta como defeito.
    expect(t.state.state.faults.map((f) => f.ident)).toEqual(['O1', 'O1.p_O2.p']);
    expect(t.defective(0)).toBe(true);
    expect(t.asksFailure(0)).toBe(true);
    t.arm(true);
    expect(t.attempt(0, ['O1'], { x: 1, y: 2 }, 2)).toBe(false);
    expect(t.state.state.armed).toBe(false);
    expect(repaired).toEqual([]);
    expect(t.attempt(0, ['O1'], { x: 1, y: 2 }, 1)).toBe(true);
    expect(repaired).toEqual(['O1']);
    // Componente intacto ou já reparado: errado.
    expect(t.attempt(0, ['O1'], { x: 1, y: 2 }, 1)).toBe(false);
    expect(t.attempt(0, ['O2'], { x: 1, y: 2 }, 1)).toBe(false);
    // A linha com modelo pode ser citada pela ligação ou pela linha.
    expect(t.attempt(0, ['O1.p_O2.p', 'O7'], { x: 0, y: 0 }, 1)).toBe(true);
    expect(repaired).toEqual(['O1', '~O1~p_O2~p']);
    expect(t.defective(0)).toBe(false);
    expect(t.state.state.marks.map((m) => m.ok)).toEqual([false, true, false, false, true]);
  });

  it('substituir o componente repara com um clique; sem reparo, o modo não liga', () => {
    const { t, repaired } = tracker((f) => (f.repairMode = 'replace-component'));
    expect(t.asksFailure(0)).toBe(false);
    expect(t.attempt(0, ['O1'], { x: 0, y: 0 })).toBe(true);
    expect(repaired).toEqual(['O1']);
    expect(tracker((f) => (f.repairMode = 'none')).t.canRepair(0)).toBe(false);
    expect(new FaultTracker([undefined], translation, () => {}).canRepair(0)).toBe(false);
  });

  it('registro do reparo (11.3, OPCIONAL): tentativas e tempo até o reparo completo', () => {
    let now = 1000;
    const c = config('E1', (f) => (f.components = [failure('O1', 1)]));
    const t = new FaultTracker([c], translation, () => {}, () => now);
    expect(repairSummary(t.state.state)).toBeUndefined();
    now = 31_000;
    t.attempt(0, ['O2'], { x: 0, y: 0 }, 2);
    expect(repairSummary(t.state.state)).toBe('1 tentativa');
    now = 96_400;
    t.attempt(0, ['O1'], { x: 0, y: 0 }, 1);
    // Depois do reparo completo o tempo fica.
    now = 200_000;
    t.attempt(0, ['O1'], { x: 0, y: 0 }, 1);
    const s = t.state.state;
    expect(s.attempts?.map((a) => [a.ident, a.ok, a.after])).toEqual([['O2', false, 30], ['O1', true, 95.4], ['O1', false, 199]]);
    expect(s.completed).toBeCloseTo(95.4, 9);
    expect(repairSummary(s)).toBe('Reparo completo em 1:35, 3 tentativas');
    const log = repairLog(t, s, () => 'Página', (_p, ident, i) => (ident === 'O1' && i === 1 ? 'Interrompido' : undefined));
    expect(log.split('\n')).toEqual([
      'Página: configuração "E1", 1 defeito(s).',
      '1. 0:30: O2: errado',
      '2. 1:35: O1, falha "Interrompido": certo',
      '3. 3:19: O1, falha "Interrompido": errado',
      'Reparo completo em 1:35, com 3 tentativa(s), 1 certa(s).',
    ]);
    expect(clockText(3599.6)).toBe('60:00');
  });

  it('marcas: por alguns segundos, permanentes ou nunca', () => {
    const timed = tracker((f) => (f.displayFalseDiagDuration = 2)).t;
    timed.attempt(0, ['O2'], { x: 0, y: 0 }, 1);
    const until = timed.state.state.marks[0]?.until as number;
    expect(timed.prune(until - 500)).toBeCloseTo(500, 6);
    expect(timed.prune(until + 1)).toBeUndefined();
    expect(timed.state.state.marks).toEqual([]);
    const permanent = tracker((f) => (f.displayFalseDiagDuration = -1)).t;
    permanent.attempt(0, ['O2'], { x: 0, y: 0 }, 1);
    expect(permanent.state.state.marks[0]?.until).toBeUndefined();
    expect(permanent.prune(1e12)).toBeUndefined();
    expect(permanent.state.state.marks).toHaveLength(1);
    const never = tracker((f) => (f.displayFalseDiagDuration = 0)).t;
    never.attempt(0, ['O2'], { x: 0, y: 0 }, 1);
    expect(never.state.state.marks).toEqual([]);
  });
});

describe('configuração escolhida, senha e circuito protegido (11.2)', () => {
  it('a escolha da página segue a configuração padrão, o "-" permitido e as exclusões', () => {
    const ed = editorWith((d) => void d.failureConfigurations.push(config('E1'), config('E2')));
    const f = new FailureController(new Store<DialogRequest | undefined>(undefined));
    expect(f.choice(ed)).toBe('E1');
    f.choose(ed, '');
    expect(f.choice(ed)).toBe('E1');
    f.choose(ed, 'E2');
    expect(f.active(ed)?.title).toBe('E2');
    ed.applyFailures('x', (p) => {
      p.failureConfigurations.splice(1, 1);
      p.failureSettings = { allowIntact: true };
    });
    expect(f.choice(ed)).toBe('');
    f.choose(ed, '');
    expect(f.active(ed)).toBeUndefined();
  });

  it('com senha, gerenciar pede a senha; o resumo é SHA-256 em hexadecimal', async () => {
    const hash = await passwordHash('segredo');
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(await passwordHash('outra')).not.toBe(hash);
    const dialog = new Store<DialogRequest | undefined>(undefined);
    const ed = editorWith((d) => void (d.failureSettings = { passwordHash: hash }));
    new FailureController(dialog).manage(ed);
    const asked = dialog.state;
    expect(asked?.kind).toBe('password');
    if (asked?.kind !== 'password') return;
    expect(await asked.check('errada')).toBe(false);
    expect(await asked.check('segredo')).toBe(true);
    asked.onOk();
    expect(dialog.state).toMatchObject({ kind: 'failures', editor: ed });
    new FailureController(dialog).manage(editorWith(() => {}));
    expect(dialog.state?.kind).toBe('failures');
  });

  it('circuito protegido: edições e desfazer recusados; configurações de falha continuam', () => {
    const ed = editorWith((d) => void d.objects.push(resistor('O1')));
    ed.apply('Mover', (p) => commands.moveObjects(p, ['O1'], 10, 0));
    ed.applyFailures('Proteger', (p) => void (p.failureSettings = { locked: true }));
    expect(ed.locked).toBe(true);
    const before = ed.state.page;
    ed.apply('Mover', (p) => commands.moveObjects(p, ['O1'], 10, 0));
    expect(ed.state.page).toBe(before);
    expect(ed.undo()).toBe(false);
    ed.applyFailures('Configurações', (p) => void p.failureConfigurations.push(config('E1')));
    expect(ed.state.page.failureConfigurations).toHaveLength(1);
    ed.applyFailures('Liberar', (p) => void delete p.failureSettings);
    expect(ed.locked).toBe(false);
    expect(ed.undo()).toBe(true);
  });

  it('candidatos: componentes com modelos de falha e linhas, por nome; os sem identificação marcados', () => {
    const ed = editorWith((d) => {
      d.objects.push(resistor('O1', 'R1'), resistor('O2'));
      commands.addConnect(d, 'O1.p', 'O2.p');
    });
    const list = failureCandidates(ed);
    expect(list.map((c) => [c.ident, c.classId, c.unnamed])).toEqual([
      ['O1.p_O2.p', 'ET.Basic.Wire', true],
      ['O1', 'ET.Basic.Resistor', false],
      ['O2', 'ET.Basic.Resistor', true],
    ]);
    expect(list.find((c) => c.ident === 'O1.p_O2.p')?.name).toBe('Linha R1.p – O2.p');
    expect(candidateOf(list, 'O2')?.classId).toBe('ET.Basic.Resistor');
  });
});
