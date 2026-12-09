/** Identificações duplicadas (5.14 nº 1) e alvos de ligação não resolvidos (nº 3). */
import { INTERRUPTION, TERMINAL } from '@sf/catalog';
import { findObject, identOf, walkObjects } from '@sf/document';
import { linkTargets } from '../text/textbox.ts';
import { listing, userDesignation } from './names.ts';
import type { Check, CheckMessage } from './types.ts';

/**
 * Componentes, objetos macro e linhas com a mesma identificação dada pelo
 * usuário. Os elementos secundários vinculados ao principal (contatos de um
 * relé, 5.12) repetem a identificação dele de propósito: ficam de fora.
 */
export const duplicateDesignations: Check = ({ page }) => {
  const by = new Map<string, string[]>();
  for (const o of walkObjects(page.objects)) {
    if (o.kind === 'component' && o.connectors.some((b) => b.labelLink)) continue;
    // Interrupções pareiam pela identificação; bornes têm a régua e a posição (verificação 17).
    if (o.kind === 'component' && (o.objectRef === INTERRUPTION || o.objectRef === TERMINAL)) continue;
    const d = userDesignation(o);
    const ident = identOf(o);
    if (d && ident) by.set(d, [...(by.get(d) ?? []), ident]);
  }
  const out: CheckMessage[] = [];
  for (const [d, objects] of by) if (objects.length > 1) out.push({ code: 'duplicate-designation', text: `A identificação ${d} aparece ${objects.length} vezes.`, objects });
  return out;
};

/** Textos ligados (5.12) cujo objeto não existe mais na página. Os rótulos sem par entram aqui com o passo 9. */
export const unresolvedLinks: Check = ({ page, physicalOnly }) => {
  if (physicalOnly) return [];
  const out: CheckMessage[] = [];
  for (const o of walkObjects(page.objects)) {
    if (o.kind !== 'text-box') continue;
    const missing = linkTargets(o).filter((t) => !findObject(page.objects, t));
    if (missing.length) out.push({ code: 'unresolved-link', text: `O texto ligado ${o.ident} aponta para ${listing(missing)}, que não ${missing.length > 1 ? 'existem' : 'existe'} na página.`, objects: [o.ident] });
  }
  return out;
};
