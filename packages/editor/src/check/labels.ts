/**
 * Rótulos e acoplamentos (3.5, 10.1) na verificação do desenho:
 * - nº 3: rótulo sem par; régua de distância com marcas fora de cilindro;
 *   vínculo a um principal que não existe (5.12); canal 2 a 4 de
 *   osciloscópio sem o osciloscópio correspondente (9.4);
 * - nº 13: rótulo que liga uma válvula comum a um solenoide proporcional,
 *   ou o contrário;
 * - nº 20: duas origens no mesmo rótulo (10.1), com a tabela de saídas de
 *   sinal do núcleo; sem ela, o núcleo recusa ao simular.
 * Os rótulos sem par e as réguas soltas mudam a simulação: contam como
 * físicos; os outros, não.
 */
import { DISTANCE_RULE, normalizeLabel } from '@sf/circuit';
import { linkedMain } from '@sf/document';
import { labelUses, type LabelUse } from '../couplings/labels.ts';
import { OSCILLOSCOPE_CLASS } from '../simulation/actuation.ts';
import { listing, shortName } from './names.ts';
import type { Check, CheckMessage } from './types.ts';

/** Rótulos elétricos comuns e proporcionais: mesmo texto nos dois é engano (3.5). */
const ELECTRIC = new Set(['electric-label', 'prop-electric-label']);

export const labelChecks: Check = ({ page, scene, physicalOnly, signalOut }) => {
  const out: CheckMessage[] = [];
  const uses = labelUses(scene).filter((u) => u.text);
  const byText = new Map<string, LabelUse[]>();
  for (const u of uses) {
    const key = `${ELECTRIC.has(u.type) ? 'electric' : u.type}:${normalizeLabel(u.text)}`;
    byText.set(key, [...(byText.get(key) ?? []), u]);
  }
  const owners = (list: readonly LabelUse[]) => listing([...new Set(list.map((u) => u.owner))]);
  const idents = (list: readonly LabelUse[]) => [...new Set(list.map((u) => u.ident))];
  for (const list of byText.values()) {
    const text = (list[0] as LabelUse).text;
    const types = new Set(list.map((u) => u.type));
    if (types.size > 1) {
      out.push({ code: 'incompatible-connection', text: `O rótulo ${text} liga uma válvula comum a um solenoide proporcional (ou o contrário): ${owners(list)}.`, objects: idents(list) });
      continue;
    }
    if (list.length === 1) {
      const u = list[0] as LabelUse;
      const ruler = scene.components.get(u.ident)?.object.objectRef === DISTANCE_RULE;
      out.push({ code: 'unresolved-link', text: ruler ? `A marca ${text} da régua ${u.owner} não aciona nenhuma chave.` : `O rótulo ${text} de ${u.owner} não tem par.`, objects: [u.ident] });
      continue;
    }
    if (!signalOut) continue;
    const origins = list.filter((u) => {
      const ref = scene.components.get(u.ident)?.object.objectRef;
      return ref ? signalOut(ref, u.key.split('#')[0] as string) : false;
    });
    if (origins.length > 1) out.push({ code: 'joined-digital-outputs', text: `O rótulo ${text} tem ${origins.length} origens: ${owners(origins)}.`, objects: idents(origins) });
  }

  for (const [ident, r] of scene.rulers) {
    if (!r.cylinder && r.marks.length) out.push({ code: 'unresolved-link', text: `A régua ${shortName(scene.components.get(ident)?.object, ident)} não está sobre um cilindro.`, objects: [ident] });
  }
  if (physicalOnly) return out;

  for (const u of labelUses(scene)) {
    if (u.link && !linkedMain(page.objects, u.link)) out.push({ code: 'unresolved-link', text: `O conector ${u.key} de ${u.owner} está vinculado a ${u.link}, que não existe na página.`, objects: [u.ident] });
  }

  const scopes = [...scene.components.values()].filter((c) => c.object.objectRef === OSCILLOSCOPE_CLASS);
  const names = new Set(scopes.flatMap((c) => [c.ident.toLowerCase(), shortName(c.object, c.ident).toLowerCase()]));
  for (const c of scopes) {
    for (const k of [2, 3, 4]) {
      const ref = c.object.parameters.find((p) => p.ident === `CH${k}`)?.value.trim();
      if (ref && !names.has(ref.toLowerCase())) out.push({ code: 'unresolved-link', text: `O canal ${k} de ${shortName(c.object, c.ident)} mostra o osciloscópio ${ref}, que não existe na página.`, objects: [c.ident] });
    }
  }
  return out;
};
