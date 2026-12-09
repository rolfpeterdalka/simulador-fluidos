/** GRAFCET da página (12): elementos desenhados, variáveis de componente e compilação. */
import { actionTypeOf, type Chart, type ChartIssue, compileChart, readStepFlags } from '@sf/grafcet';
import type { ComponentItem, Scene } from '../scene.ts';
import { pageChart } from './chart.ts';
import { componentVariables, type ComponentVariables, type ExternalBinding, plcOf, plcVariables } from './resolve.ts';

export { ACTION, GRAFCET_PREFIX, grafcetItems, hasGrafcet, nextStepName, PARTIAL, pageChart, type PageChart, STEP, TRANSITION } from './chart.ts';
export { adjustable, componentVariables, type ComponentVariables, type ExternalBinding, plcOf, plcVariables } from './resolve.ts';
export { CONDITION_TEMPLATES, type ConditionTemplate, fillTemplate, type TemplateComponent, templateComponents, templateVariables } from './templates.ts';

export interface PageGrafcet {
  chart: Chart;
  /** Erros de ligação (22), de sintaxe (23) e avisos. */
  issues: ChartIssue[];
  /** Onde ficam no núcleo as variáveis externas citadas. */
  bindings: Map<string, ExternalBinding>;
  /** CLP-GRAFCET da página (12.7): o GRAFCET só enxerga as entradas e saídas dele. */
  plc?: string;
}

/** Variáveis externas da página: as do CLP-GRAFCET, se houver um (isolado), ou as dos componentes. */
function pageVariables(scene: Scene): ComponentVariables & { plc?: string } {
  const plc = plcOf(scene);
  return plc ? { ...plcVariables(plc), plc: plc.ident } : componentVariables(scene);
}

/** Compila o GRAFCET desenhado na página, com as variáveis dos componentes dela (ou só as do CLP-GRAFCET, 12.7); sem monitoramento, as condições dele ficam de fora (12.8). */
export function compilePage(scene: Scene, opts: { monitoring?: boolean; plc?: ComponentItem } = {}): PageGrafcet {
  const { input, issues } = pageChart(scene);
  // CLP-GRAFCET de outra página que lista esta como relacionada (12.7).
  const vars = opts.plc && !plcOf(scene) ? { ...plcVariables(opts.plc), plc: opts.plc.ident } : pageVariables(scene);
  const actions = opts.monitoring === false ? input.actions.map((a) => ({ ...a, monitoring: '' })) : input.actions;
  const c = compileChart({ ...input, actions }, vars.resolver);
  return { chart: c.chart, issues: [...issues, ...c.issues], bindings: vars.bindings, ...(vars.plc ? { plc: vars.plc } : {}) };
}

/** Textos digitados no diálogo de propriedades de um elemento (parâmetros do catálogo). */
export type ElementDraft = Readonly<Record<string, string | undefined>>;

/**
 * Problemas do elemento com os textos digitados no lugar dos gravados
 * (validação ao digitar, 12.2): a página é compilada de novo com eles.
 */
export function draftIssues(scene: Scene, element: string, d: ElementDraft): ChartIssue[] {
  const { input, issues } = pageChart(scene);
  const text = (k: string, now: string) => d[k] ?? now;
  const steps = input.steps.map((s) => {
    if (s.id !== element) return s;
    const f = d.flags === undefined ? undefined : readStepFlags(d.flags);
    return { ...s, name: text('name', s.name), ...(f ? { initial: f.initial, kind: f.kind, activation: f.activation } : {}) };
  });
  const transitions = input.transitions.map((t) => (t.id === element ? { ...t, condition: text('condition', t.condition) } : t));
  const actions = input.actions.map((a) =>
    a.id !== element
      ? a
      : {
          ...a,
          type: d.actionType === undefined ? a.type : actionTypeOf(d.actionType),
          variable: text('var', a.variable),
          condition: text('condition', a.condition),
          allocation: text('allocation', a.allocation),
          monitoring: text('monitoringCondition', a.monitoring),
          forcing: { partial: text('sub-grafcet', a.forcing?.partial ?? ''), steps: text('steps', a.forcing?.steps ?? '') },
        },
  );
  const c = compileChart({ ...input, steps, transitions, actions }, pageVariables(scene).resolver);
  return [...issues, ...c.issues].filter((i) => i.element === element);
}
