/**
 * Erros de ligação (5.14 nº 22) e de sintaxe (nº 23) do GRAFCET: os da
 * compilação da página (12.2 a 12.4). Os avisos (atribuição contínua e
 * alocação na mesma variável, 12.5 regra 8) vão com os de ligação: não
 * impedem simular.
 */
import { readStepFlags, stepLabel } from '@sf/grafcet';
import { compilePage, STEP } from '../grafcet/index.ts';
import { objectName } from './names.ts';
import type { Check, CheckMessage } from './types.ts';

const FIELD: Record<string, string> = { condition: 'condição', variable: 'variável', allocation: 'alocação', monitoring: 'condição de monitoramento', forcing: 'ordem de forçamento', name: 'nome', link: '' };

export const grafcetChecks: Check = ({ scene }) => {
  const { issues } = compilePage(scene);
  const out: CheckMessage[] = [];
  for (const i of issues) {
    const c = scene.components.get(i.element);
    const param = (p: string) => c?.object.parameters.find((x) => x.ident === p)?.value ?? '';
    const name = c?.object.objectRef === STEP ? `Etapa ${stepLabel(param('name'), readStepFlags(param('flags')).kind) || i.element}` : objectName(c?.object, i.element);
    const field = FIELD[i.field] ? ` (${FIELD[i.field]})` : '';
    out.push({ code: i.kind === 'syntax' ? 'grafcet-syntax' : 'grafcet-connection', text: `GRAFCET, ${name}${field}: ${i.message}.`, objects: [i.element] });
  }
  return out;
};
