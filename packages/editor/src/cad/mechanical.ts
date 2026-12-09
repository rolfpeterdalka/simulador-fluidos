/**
 * Ligação mecânica representada (10.5): uma linha tracejada (elemento
 * gráfico comum, que se move e apaga como linha) marcada com o atributo
 * `mechanical-link` = "principal contato1 contato2…". Enquanto ela existe,
 * os rótulos dos contatos não aparecem; o vínculo lógico fica.
 */
import type { Scene } from '../scene.ts';

export const MECHANICAL_LINK = 'mechanical-link';

/** Objetos ligados pela linha tracejada: o principal primeiro. */
export function mechanicalMembers(o: { userData: readonly { name: string; value: string }[] }): string[] {
  const v = o.userData.find((a) => a.name === MECHANICAL_LINK)?.value;
  return v ? v.split(/\s+/).filter(Boolean) : [];
}

/** Contatos cujos rótulos ficam ocultos (os de alguma ligação mecânica da página). */
export function mechanicalContacts(scene: Scene): Set<string> {
  const out = new Set<string>();
  for (const c of scene.components.values()) {
    if (!c.graphic) continue;
    const [, ...contacts] = mechanicalMembers(c.object);
    for (const id of contacts) out.add(id);
  }
  return out;
}

/** Linhas tracejadas de ligação mecânica que envolvem algum dos objetos (ou são eles). */
export function mechanicalLinksOf(scene: Scene, idents: ReadonlySet<string>): string[] {
  const out: string[] = [];
  for (const c of scene.components.values()) {
    const members = c.graphic ? mechanicalMembers(c.object) : [];
    if (members.length && (idents.has(c.ident) || members.some((m) => idents.has(m)))) out.push(c.ident);
  }
  return out;
}
