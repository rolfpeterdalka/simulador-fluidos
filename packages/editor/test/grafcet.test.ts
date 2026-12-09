import { commands, createComponent, createPage, nextIdent } from '@sf/document';
import { describe, expect, it } from 'vitest';
import { CONDITION_TEMPLATES, compilePage, draftIssues, fillTemplate, nextStepName, PageEditor, pageChart, templateComponents, templateVariables } from '../src/index.ts';

function editor(): PageEditor {
  const ed = new PageEditor(createPage());
  ed.setView({ zoom: 1, x: 0, y: 0 });
  return ed;
}

function place(ed: PageEditor, classId: string, x1: number, y1: number, params: Record<string, string> = {}, designation?: string): string {
  const ident = nextIdent(ed.state.page.objects, 'O');
  const c = createComponent(classId, { ident, x1, y1 });
  for (const [k, v] of Object.entries(params)) {
    const p = c.parameters.find((x) => x.ident === k) ?? c.consts.find((x) => x.ident === k);
    if (p) p.value = v;
    else c.parameters.push({ ident: k, value: v });
  }
  if (designation) c.dki = { designation: { value: designation, auto: false } };
  ed.apply('Inserir', (p) => commands.addObject(p, c));
  return ident;
}

/**
 * Etapa 0 inicial em (60, 60); T1 encostada embaixo dela; etapa 1 encostada
 * embaixo de T1; duas ações encadeadas à direita da etapa 1; T2 embaixo da
 * etapa 1, com linha de volta para a etapa 0.
 */
function drawn(t1 = '-S1', t2 = 'NOT -S1') {
  const ed = editor();
  const s0 = place(ed, 'Grafcet.Step', 60, 60, { name: '0', flags: 'initial' });
  const t = place(ed, 'Grafcet.Transition', 72, 96, { condition: t1 });
  const s1 = place(ed, 'Grafcet.Step', 60, 108, { name: '1' });
  const a1 = place(ed, 'Grafcet.Action', 96, 114, { var: 'H1' });
  const a2 = place(ed, 'Grafcet.Action', 150, 114, { var: 'C', actionType: 'OnActivation', allocation: 'C + 1' });
  const back = place(ed, 'Grafcet.Transition', 72, 144, { condition: t2 });
  ed.apply('Linha', (p) => commands.addConnect(p, `${back}.GC_T_out`, `${s0}.GC_S_in`));
  const sw = place(ed, 'ET.Switch.MakeSwitch', 300, 60, {}, '-S1');
  return { ed, s0, t, s1, a1, a2, back, sw };
}

describe('GRAFCET desenhado na página (12.2)', () => {
  it('liga por linha e por conectores encostados; as ações encadeadas ficam com a etapa', () => {
    const { ed, s0, t, s1, a1, a2, back } = drawn();
    const { input, issues } = pageChart(ed.state.scene);
    expect(issues).toEqual([]);
    expect(input.transitions.map((x) => [x.id, x.before, x.after])).toEqual([
      [t, [s0], [s1]],
      [back, [s1], [s0]],
    ]);
    expect(input.actions.map((x) => [x.id, x.step, x.type])).toEqual([
      [a1, s1, 0],
      [a2, s1, 2],
    ]);
  });

  it('variáveis de componente: a identificação da chave é o acionamento, escrito no modo controle', () => {
    const { ed, sw } = drawn('-S1 * [-S1.mode = 1]', 'NOT -S1');
    const g = compilePage(ed.state.scene);
    expect(g.issues).toEqual([]);
    expect(g.chart.externals.map((e) => [e.key, e.readable, e.writable, e.bool ?? false])).toEqual([
      [`p:${sw}:actuated`, true, true, true],
      [`o:${sw}:mode`, true, false, false],
    ]);
    expect(g.bindings.get(`p:${sw}:actuated`)).toEqual({ kind: 'param', component: sw, param: 'actuated', initial: 0 });
  });

  it('verificações 22 e 23: ligação de etapa a etapa, sintaxe e variável desconhecida', () => {
    const { ed, s0 } = drawn('-S1 +', 'Y9');
    const s2 = place(ed, 'Grafcet.Step', 60, 200, { name: '2' });
    ed.apply('Linha', (p) => commands.addConnect(p, `${s2}.GC_S_out`, `${s0}.GC_S_A`));
    const messages = ed.check().filter((m) => m.code.startsWith('grafcet'));
    expect(messages.map((m) => [m.code, m.text])).toEqual([
      ['grafcet-connection', `GRAFCET, Etapa 0: ação ligada à entrada ou saída de etapa ou transição: ${s0}, ${s2}.`],
      ['grafcet-connection', 'GRAFCET, Etapa 2: etapa 2 sem ligação de entrada.'],
      ['grafcet-syntax', 'GRAFCET, Transição (O2) (condição): expressão incompleta.'],
      ['grafcet-syntax', 'GRAFCET, Transição (O6) (condição): variável desconhecida: Y9.'],
    ]);
  });

  it('CLP-GRAFCET (12.7): o GRAFCET só enxerga as entradas e saídas dele, também pelos nomes alternativos', () => {
    const { ed } = drawn('I0 * [Fim > 5]', '-S1');
    const plc = place(ed, 'ET.PLC.GrafcetPLC_8I8Q', 300, 200, { LabelIn3: 'Fim', AnalogIn3: 'true', LabelOut2: 'Motor' });
    place(ed, 'Grafcet.Action', 96, 66, { var: 'Motor' });
    const g = compilePage(ed.state.scene);
    expect(g.plc).toBe(plc);
    // Isolado: a chave -S1 da página não existe para ele.
    expect(g.issues.map((i) => i.message)).toEqual(['variável desconhecida: -S1']);
    const keys = g.chart.externals.map((e) => [e.key, e.writable, e.bool ?? false]).sort((x, y) => String(x[0]).localeCompare(String(y[0])));
    expect(keys).toEqual([
      [`o:${plc}:in0`, false, true],
      [`o:${plc}:in3`, false, false],
      [`p:${plc}:out2`, true, true],
    ]);
  });

  it('validação ao digitar: componente inexistente ou variável que ele não tem não viram variável interna', () => {
    const { ed } = drawn();
    const a = place(ed, 'Grafcet.Action', 96, 66, { var: '-S9' });
    expect(compilePage(ed.state.scene).issues.map((i) => [i.element, i.message])).toEqual([[a, 'variável desconhecida: -S9']]);
    expect(draftIssues(ed.state.scene, a, { var: '-S1.foo' }).map((i) => i.message)).toEqual(['-S1.foo: Contato normalmente aberto não tem a variável foo']);
    expect(draftIssues(ed.state.scene, a, { var: 'Contador' })).toEqual([]);
    expect(draftIssues(ed.state.scene, a, { var: 'Contador', condition: '-S1 +' }).map((i) => [i.field, i.message])).toEqual([['condition', 'expressão incompleta']]);
    expect(nextStepName(ed.state.scene)).toBe('2');
  });

  it('modelos de condição do monitoramento (12.8): candidatos, fórmula e variáveis resolvidas, com x_max pelo nome no modelo', () => {
    const { ed } = drawn();
    place(ed, 'Pneu.Actuator.CYL_CONF', 300, 200, {}, '-1A1');
    const a = place(ed, 'Grafcet.Action', 96, 66, { var: 'Y1' });
    const t = (id: string) => CONDITION_TEMPLATES.find((x) => x.id === id) as (typeof CONDITION_TEMPLATES)[number];
    expect(templateComponents(ed.state.scene, t('range')).map((c) => c.designation)).toEqual(['-1A1']);
    expect(templateComponents(ed.state.scene, t('valve'))).toEqual([]);
    expect(fillTemplate(t('range'), '-1A1', ['10', '20,5'])).toBe('(-1A1.x [mm] >= 10) * (-1A1.x [mm] <= 20.5)');
    const extended = fillTemplate(t('extended'), '-1A1', []);
    expect(templateVariables(extended)).toEqual(['-1A1.x [mm]', '-1A1.x_max [mm]']);
    for (const id of ['advancing', 'retracting', 'extended', 'retracted', 'range']) {
      expect(draftIssues(ed.state.scene, a, { monitoringCondition: fillTemplate(t(id), '-1A1', []) })).toEqual([]);
    }
  });
});
