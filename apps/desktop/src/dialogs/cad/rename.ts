/**
 * Renomear interrupções e potenciais ligados (6.4, 6.6): depois de mudar a
 * identificação de um, as ligados a ele pelas linhas e as de mesmo nome
 * antigo no projeto mudam junto, conforme a opção (sempre, perguntar, nunca).
 */
import type { PageEditor } from '@sf/editor';
import type { App } from '../../app/app.ts';

export function renameLinked(app: App, editor: PageEditor, ident: string, oldLabel: string, newLabel: string, type: string): void {
  const mode = app.settings.value.connections.renameLinked;
  if (mode === 'never') return;
  const list = app.references.linked(editor, ident, oldLabel, newLabel, type);
  if (!list.length) return;
  const apply = () => {
    const by = new Map<PageEditor, string[]>();
    for (const o of list) by.set(o.editor, [...(by.get(o.editor) ?? []), o.ident]);
    for (const [e, ids] of by) e.applyComponentProperties(ids, { designation: newLabel });
  };
  if (mode === 'always') return apply();
  const what = type === 'electric' ? 'potenciais' : 'interrupções';
  app.dialog.set({
    kind: 'confirm',
    title: `Renomear ${what} ligados`,
    message: `${list.length} ${list.length === 1 ? (type === 'electric' ? 'potencial ligado' : 'interrupção ligada') : `${what} ligados`} a ${oldLabel} ainda ${list.length === 1 ? 'tem' : 'têm'} o nome antigo. Renomear para ${newLabel}?`,
    yes: 'Renomear',
    onYes: apply,
    no: 'Não',
  });
}
