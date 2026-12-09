/**
 * Objetos que podem ter defeito numa configuração (11.2): componentes e
 * linhas cuja classe tem modelos de falha. A linha ideal usa a classe do
 * domínio dela; a com modelo, a do modelo (e a configuração pode citá-la
 * pelo ident da linha).
 */
import { FAULT_LINE_CLASS } from '@sf/circuit';
import { findObject, walkObjects } from '@sf/document';
import { objectName, type PageEditor, shortName, userDesignation } from '@sf/editor';
import { failureChoices } from '../../sim/faults.ts';

export interface Candidate {
  /** Ident na configuração: o do componente ou o da ligação. */
  ident: string;
  /** Outros idents que a configuração pode usar para o mesmo objeto (a linha com modelo). */
  aliases: readonly string[];
  name: string;
  classId: string;
  /** Sem identificação dada pelo usuário: só aparece com "listar objetos sem identificação". */
  unnamed: boolean;
}

export function failureCandidates(editor: PageEditor): Candidate[] {
  const objects = editor.state.page.objects;
  const end = (e: string) => {
    const at = e.indexOf('.');
    const c = at < 0 ? e : e.slice(0, at);
    return `${shortName(findObject(objects, c), c)}${at < 0 ? '' : e.slice(at)}`;
  };
  const out: Candidate[] = [];
  for (const o of walkObjects(objects)) {
    if (o.kind === 'component' && !o.graphic && o.objectRef && failureChoices(o.objectRef).length) {
      out.push({ ident: o.ident, aliases: [], name: objectName(o, o.ident), classId: o.objectRef, unnamed: !userDesignation(o) });
    } else if (o.kind === 'connect' && o.ident) {
      const model = o.lineRef ? findObject(objects, o.lineRef) : undefined;
      const classId = model?.kind === 'line' && model.objectRef ? model.objectRef : FAULT_LINE_CLASS[editor.lineItem(o.ident)?.type ?? ''];
      if (!classId || !failureChoices(classId).length) continue;
      out.push({ ident: o.ident, aliases: o.lineRef ? [o.lineRef] : [], name: `Linha ${end(o.con1)} – ${end(o.con2)}`, classId, unnamed: true });
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true }));
}

/** Candidato citado pelo ident de uma falha da configuração. */
export function candidateOf(list: readonly Candidate[], ident: string): Candidate | undefined {
  return list.find((c) => c.ident === ident || c.aliases.includes(ident));
}
