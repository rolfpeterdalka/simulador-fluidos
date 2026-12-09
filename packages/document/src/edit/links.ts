/**
 * Elementos principais e secundários (5.12): o conector lógico de um
 * secundário vinculado (`labelLink` = "ident.conector" do principal) tem o
 * rótulo do conector do principal, e o secundário recebe a identificação
 * dada pelo usuário ao principal. Roda depois de cada edição, na mesma
 * entrada de desfazer; com o principal apagado, o rótulo fica como estava
 * (a verificação do desenho avisa).
 */
import type { Draft } from 'immer';
import { bindingIndex, findObject, walkObjects } from '../model/objects.ts';
import type { CircuitObject, CircuitPage, ComponentObject, ConnectorBinding } from '../model/types.ts';

/** "O5.E1" -> principal O5, conector E1. */
export function parseLabelLink(link: string): { ident: string; key: string } | undefined {
  const i = link.indexOf('.');
  return i > 0 && i < link.length - 1 ? { ident: link.slice(0, i), key: link.slice(i + 1) } : undefined;
}

/** O principal de um vínculo e a ligação do conector dele, se o principal existe. */
export function linkedMain(objects: readonly CircuitObject[], link: string): { main: ComponentObject; binding?: ConnectorBinding } | undefined {
  const at = parseLabelLink(link);
  const main = at ? findObject(objects, at.ident) : undefined;
  if (!at || main?.kind !== 'component') return undefined;
  const binding = main.connectors[bindingIndex(main.connectors, at.key)];
  return binding ? { main, binding } : { main };
}

/** Faz os secundários vinculados seguirem o principal: rótulo e identificação. */
export function syncLinkedLabels(page: Draft<CircuitPage>): void {
  const objects = page.objects as CircuitObject[];
  for (const o of walkObjects(objects)) {
    if (o.kind !== 'component') continue;
    for (const b of o.connectors) {
      if (!b.labelLink) continue;
      const found = linkedMain(objects, b.labelLink);
      if (!found || found.main === o) continue;
      const label = found.binding?.label?.trim();
      if (label && b.label !== label) b.label = label;
      else if (!label && b.label !== undefined) delete b.label;
      const d = found.main.dki?.designation;
      const own = o.dki?.designation;
      if (d?.value && !d.auto && (own?.value !== d.value || own.auto)) {
        o.dki ??= {};
        o.dki.designation = { value: d.value, ...(own?.displayRef ? { displayRef: own.displayRef } : {}) };
      }
    }
  }
}
