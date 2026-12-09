/**
 * Verificar desenho (5.14, F6). Cada família de verificações fica num
 * arquivo; aqui só o registro, a escolha pelas opções e a seleção dos
 * objetos envolvidos. Todas as 25 verificam; a nº 20 vem dos rótulos com
 * duas origens e das saídas digitais no mesmo nó pelas linhas.
 */
import { type CircuitPage, identOf, walkObjects } from '@sf/document';
import type { Scene } from '../scene.ts';
import { cableChecks, crossRefChecks, stripChecks } from './cad.ts';
import { incompatibleConnections, openConnectors } from './connections.ts';
import { duplicateDesignations, unresolvedLinks } from './designations.ts';
import { grafcetChecks } from './grafcet.ts';
import { cyclicReferences, digitalLoops, joinedDigitalOutputs, translationChecks } from './loops.ts';
import { labelChecks } from './labels.ts';
import { linesThroughConnectors, outsideSheet, overlappingLines, overlappingObjects } from './layout.ts';
import { correctedParameters, invalidParameterSets } from './parameters.ts';
import { type Check, CHECK_INFO, type CheckCode, type CheckContext, type CheckMessage } from './types.ts';

export * from './types.ts';
export { OVERLAP_SHARE } from './layout.ts';

const RUNS: readonly { codes: readonly CheckCode[]; run: Check }[] = [
  { codes: ['duplicate-designation'], run: duplicateDesignations },
  { codes: ['duplicate-label'], run: crossRefChecks },
  { codes: ['ambiguous-strip', 'unassigned-terminal', 'duplicate-terminal'], run: stripChecks },
  { codes: ['unassigned-wire'], run: cableChecks },
  { codes: ['unresolved-link'], run: unresolvedLinks },
  { codes: ['overlapping-objects'], run: overlappingObjects },
  { codes: ['overlapping-lines'], run: overlappingLines },
  { codes: ['line-through-connector'], run: linesThroughConnectors },
  { codes: ['open-pneumatic', 'open-hydraulic', 'open-electric', 'open-digital'], run: openConnectors },
  { codes: ['outside-sheet'], run: outsideSheet },
  { codes: ['incompatible-connection'], run: incompatibleConnections },
  { codes: ['unresolved-link', 'incompatible-connection', 'joined-digital-outputs'], run: labelChecks },
  { codes: ['invalid-parameter-set'], run: invalidParameterSets },
  { codes: ['corrected-parameters'], run: correctedParameters },
  { codes: ['grafcet-connection', 'grafcet-syntax'], run: grafcetChecks },
  { codes: ['cyclic-reference'], run: cyclicReferences },
  { codes: ['missing-translation', 'translated-number'], run: translationChecks },
  { codes: ['joined-digital-outputs'], run: joinedDigitalOutputs },
  { codes: ['digital-loop'], run: digitalLoops },
];

/** Mensagens que esta versão sabe verificar. */
export { objectName, shortName, userDesignation } from './names.ts';

export const CHECKED_CODES: ReadonlySet<CheckCode> = new Set(RUNS.flatMap((r) => r.codes));

/** As mensagens da página, na ordem de 5.14; `enabled` são as ligadas nas opções (todas, sem ela). */
export function checkDrawing(ctx: CheckContext, enabled?: ReadonlySet<CheckCode>): CheckMessage[] {
  const active = (code: CheckCode) => (!enabled || enabled.has(code)) && (!ctx.physicalOnly || CHECK_INFO.get(code)?.physical === true);
  const out: CheckMessage[] = [];
  for (const r of RUNS) if (r.codes.some(active)) out.push(...r.run(ctx).filter((m) => active(m.code)));
  const order = (m: CheckMessage) => CHECK_INFO.get(m.code)?.number ?? 0;
  return out.sort((a, b) => order(a) - order(b));
}

/**
 * Itens selecionáveis para os objetos das mensagens: o grupo de fora para
 * objetos de dentro de grupos, a linha para o objeto `<line>` dela.
 */
export function selectableOf(page: CircuitPage, scene: Scene, objects: Iterable<string>): string[] {
  const owner = new Map<string, string>();
  for (const o of page.objects) {
    const id = identOf(o);
    if (o.kind !== 'group' || !id) continue;
    for (const c of walkObjects(o.children)) {
      const inner = identOf(c);
      if (inner) owner.set(inner, id);
    }
  }
  for (const item of scene.items) if (item.kind === 'line' && item.object.lineRef) owner.set(item.object.lineRef, item.ident);
  const out = new Set<string>();
  for (const id of objects) {
    const s = scene.byIdent.has(id) ? id : owner.get(id);
    if (s) out.add(s);
  }
  return [...out];
}
