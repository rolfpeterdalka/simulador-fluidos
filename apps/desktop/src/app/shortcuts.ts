/** Atalhos de teclado dos comandos (4.2). */
import type { App } from './app.ts';
import { drawingOnly, shortcutOf, textFieldOwns } from './commands.ts';
import { contextTopic } from '../help/HelpWindow.tsx';
import { DIALOG_TOPICS } from '../help/topics.ts';

/** Atributo que marca a área de desenho (as vistas das páginas). */
export const DRAWING_AREA = 'data-drawing-area';

function isEditing(target: Element | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

export function handleKeyDown(app: App, e: KeyboardEvent): void {
  // F1 (7.5): ajuda do diálogo aberto ou do componente escolhido, mesmo com um diálogo aberto.
  if (e.key === 'F1' && !e.ctrlKey && !e.altKey && !e.shiftKey) {
    e.preventDefault();
    app.help.set(contextTopic(app, DIALOG_TOPICS));
    return;
  }
  const shortcut = shortcutOf(e);
  if (!shortcut || app.dialog.state) return;
  const target = e.target instanceof Element ? e.target : null;
  if (isEditing(target) && textFieldOwns(shortcut)) return;
  if (drawingOnly(shortcut) && !target?.closest(`[${DRAWING_AREA}]`)) return;
  const command = app.commands.byShortcut(shortcut);
  if (!command) return;
  // Mesmo desabilitado, o atalho não cai no navegador (F5 recarregaria a página).
  e.preventDefault();
  app.execute(command.id);
}
