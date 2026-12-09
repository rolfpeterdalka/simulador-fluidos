/** Ações da biblioteca comuns à janela e ao Localizar símbolo (4.3). */
import type { InsertSource } from '@sf/editor';
import type { App } from '../app/app.ts';
import { itemTitle, type ItemPath, type UserLibrary } from './libraries.ts';
import { itemAt } from '@sf/document';

/** A página ativa aceita inserção: há uma, não está em simulação nem protegida (11.2). */
export function canInsert(app: App): boolean {
  const ed = app.editor;
  return !!ed && !ed.locked && !app.isSimulating();
}

/** Duplo clique (4.3): insere no centro da vista. */
export function insertAtCenter(app: App, src: InsertSource): void {
  const ed = app.editor;
  if (!ed || !canInsert(app)) return;
  ed.insertSource(src, { x: ed.state.size.width / 2, y: ed.state.size.height / 2 });
}

/** Renomear o texto sob o símbolo ou a pasta (4.3). */
export function promptRenameItem(app: App, lib: UserLibrary, path: ItemPath): void {
  const item = itemAt(lib.tree.root, path);
  if (!item || !path.length) return;
  const page = item.kind === 'page';
  app.dialog.set({
    kind: 'prompt',
    title: page ? 'Renomear símbolo' : 'Renomear pasta',
    label: page ? 'Texto sob o símbolo' : 'Nome da pasta',
    value: page ? itemTitle(item) : item.name,
    onOk: (text) => void app.libraries.renameItem(lib, path, text),
  });
}

/** Excluir o símbolo ou a pasta, com confirmação (na pasta de símbolos, vai para a lixeira). */
export function confirmRemove(app: App, lib: UserLibrary, path: ItemPath): void {
  const item = itemAt(lib.tree.root, path);
  if (!item || !path.length) return;
  const what = item.kind === 'page' ? `o símbolo "${itemTitle(item)}"` : `a pasta "${item.name}" e o que há nela`;
  app.dialog.set({
    kind: 'confirm',
    title: 'Excluir',
    message: `Excluir ${what}?${lib.kind === 'folder' ? '\nO arquivo vai para a lixeira.' : ''}`,
    yes: 'Excluir',
    onYes: () => void app.libraries.remove(lib, path),
  });
}

export function promptNewFolder(app: App, lib: UserLibrary, parent: ItemPath): void {
  app.dialog.set({ kind: 'prompt', title: 'Nova subpasta', label: 'Nome da pasta', value: 'Nova pasta', onOk: (name) => void app.libraries.newFolder(lib, parent, name) });
}

export function promptRenameLibrary(app: App, lib: UserLibrary, title: string): void {
  app.dialog.set({ kind: 'prompt', title: 'Renomear biblioteca', label: 'Nome da biblioteca', value: title, onOk: (name) => app.libraries.rename(lib.id, name) });
}
