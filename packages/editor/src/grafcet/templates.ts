/**
 * Modelos de condição do monitoramento (12.8, 19.5): os seis da lista de
 * 19.5 e "pressão acima de" (12.8). `%ID%` é a identificação do componente;
 * `%1%` e `%2%`, os parâmetros do modelo. A fórmula pronta vai para o campo
 * da condição de monitoramento.
 */
import { getClass } from '@sf/catalog';
import { namesOf, parseExpression } from '@sf/grafcet';
import { userDesignation } from '../check/names.ts';
import { isConfigurableValve } from '../properties/valve.ts';
import type { Scene } from '../scene.ts';
import { GRAFCET_PREFIX } from './chart.ts';

export interface ConditionTemplate {
  id: string;
  label: string;
  /** Variáveis que o componente precisa ter (saída, parâmetro pelo ident ou pelo nome no modelo, `pos`). */
  needs: readonly string[];
  /** Parâmetros `%1%` e `%2%`, com o valor inicial. */
  params: readonly { label: string; unit?: string; value: string }[];
  condition: string;
}

export const CONDITION_TEMPLATES: readonly ConditionTemplate[] = [
  { id: 'advancing', label: 'Cilindro avançando', needs: ['v'], params: [], condition: '%ID%.v [m/s] > 0.001' },
  { id: 'retracting', label: 'Cilindro recuando', needs: ['v'], params: [], condition: '%ID%.v [m/s] < -0.001' },
  { id: 'extended', label: 'Cilindro avançado', needs: ['x', 'x_max'], params: [], condition: '%ID%.x [mm] >= %ID%.x_max [mm]' },
  { id: 'retracted', label: 'Cilindro recuado', needs: ['x'], params: [], condition: '%ID%.x [mm] <= 0' },
  {
    id: 'range',
    label: 'Cilindro no intervalo',
    needs: ['x'],
    params: [
      { label: 'x1', unit: 'mm', value: '0' },
      { label: 'x2', unit: 'mm', value: '100' },
    ],
    condition: '(%ID%.x [mm] >= %1%) * (%ID%.x [mm] <= %2%)',
  },
  { id: 'valve', label: 'Válvula na posição', needs: ['pos'], params: [{ label: 'Posição', value: '1' }], condition: '%ID%.pos = %1%' },
  { id: 'pressure', label: 'Pressão acima de', needs: ['p'], params: [{ label: 'Pressão', unit: 'bar', value: '4' }], condition: '%ID%.p [bar] > %1%' },
];

/** O componente da classe tem a variável (12.3). */
function hasVariable(classId: string, name: string): boolean {
  const cls = getClass(classId);
  if (!cls) return false;
  if (name === 'pos') return isConfigurableValve(classId);
  return cls.outputs.some((o) => o.ident === name) || cls.parameters.some((p) => p.ident === name || p.varName === name);
}

export interface TemplateComponent {
  designation: string;
  title: string;
}

/** Componentes da página que servem ao modelo: com identificação do usuário e as variáveis pedidas. */
export function templateComponents(scene: Scene, t: ConditionTemplate): TemplateComponent[] {
  const out: TemplateComponent[] = [];
  for (const c of scene.components.values()) {
    const classId = c.object.objectRef;
    if (c.graphic || !classId || classId.startsWith(GRAFCET_PREFIX)) continue;
    const designation = userDesignation(c.object);
    if (!designation || !t.needs.every((n) => hasVariable(classId, n))) continue;
    out.push({ designation, title: getClass(classId)?.title ?? classId });
  }
  return out.sort((a, b) => a.designation.localeCompare(b.designation, undefined, { numeric: true }));
}

/** A fórmula do modelo para o componente, com os parâmetros (vírgula decimal vira ponto). */
export function fillTemplate(t: ConditionTemplate, designation: string, values: readonly string[]): string {
  return t.condition
    .replaceAll('%ID%', designation)
    .replace(/%(\d)%/g, (_, k: string) => (values[Number(k) - 1] ?? t.params[Number(k) - 1]?.value ?? '0').trim().replace(',', '.'));
}

/** Variáveis de circuito usadas na fórmula, com a unidade (para conferir antes de usar). */
export function templateVariables(formula: string): string[] {
  try {
    return [...new Set(namesOf(parseExpression(formula)).map((n) => (n.unit ? `${n.name} [${n.unit}]` : n.name)))];
  } catch {
    return [];
  }
}
