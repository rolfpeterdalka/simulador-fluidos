/** Comandos de edição da página ativa (4.2, páginas Início e Arquivo; 5.1, 5.8, 5.15). */
import {
  ArrowRedoRegular,
  ArrowRotateClockwiseRegular,
  ArrowRotateCounterclockwiseRegular,
  ArrowUndoRegular,
  BranchForkRegular,
  ClipboardPasteRegular,
  CopyRegular,
  CutRegular,
  DeleteRegular,
  DocumentEditRegular,
  SelectAllOnRegular,
} from '@fluentui/react-icons';
import type { PageEditor } from '@sf/editor';
import type { App } from '../app/app.ts';
import type { Command } from '../app/commands.ts';
import { hasProperties, openProperties } from '../dialogs/dialogs.ts';

const hasEditor = (app: App) => app.editor !== undefined;
const hasSelection = (app: App) => (app.editor?.state.selection.size ?? 0) > 0;

/** Cada colagem sai 2 M mais longe do original (5.1). */
const PASTE_STEP = 2;

function copy(app: App): void {
  const objects = app.editor?.copied() ?? [];
  if (objects.length) app.clipboard.set({ objects, pastes: 0 });
}

/** Teclas de seta: um passo da grade para a seleção (5.1) ou para o rótulo escolhido (10.6). */
function nudge(id: string, label: string, shortcut: string, dx: number, dy: number): Command {
  return {
    id,
    label,
    kind: 'edit',
    shortcut,
    enabled: (app) => hasSelection(app) || !!app.editor?.state.linkFocus,
    run: (app) => app.editor?.nudge(dx, dy),
  };
}

/** Desfazer comum (5.15): a edição desfeita pode ser de outra página, que vem à frente. */
function showPage(app: App, editor: PageEditor | undefined): void {
  const page = app.project.pageOf(editor);
  if (page && editor !== app.editor) app.files.openProjectPage(page);
}

export const editCommands: Command[] = [
  {
    id: 'edit.properties',
    label: 'Propriedades',
    kind: 'edit',
    shortcut: 'Alt+Enter',
    icon: DocumentEditRegular,
    enabled: (app) => (app.editor ? hasProperties(app.editor) : false),
    run: (app) => openProperties(app),
  },
  {
    id: 'edit.undo',
    label: 'Desfazer',
    kind: 'edit',
    shortcut: 'Ctrl+Z',
    icon: ArrowUndoRegular,
    enabled: (app) => (app.undo.appliesTo(app.editor) ? app.undo.canUndo : (app.editor?.state.canUndo ?? false)),
    run: (app) => (app.undo.appliesTo(app.editor) ? showPage(app, app.undo.undo()) : app.editor?.undo()),
  },
  {
    id: 'edit.redo',
    label: 'Refazer',
    kind: 'edit',
    shortcut: 'Ctrl+Y',
    icon: ArrowRedoRegular,
    enabled: (app) => (app.undo.appliesTo(app.editor) ? app.undo.canRedo : (app.editor?.state.canRedo ?? false)),
    run: (app) => (app.undo.appliesTo(app.editor) ? showPage(app, app.undo.redo()) : app.editor?.redo()),
  },
  {
    id: 'edit.copy',
    label: 'Copiar',
    kind: 'edit',
    shortcut: 'Ctrl+C',
    icon: CopyRegular,
    enabled: hasSelection,
    run: copy,
  },
  {
    id: 'edit.cut',
    label: 'Recortar',
    kind: 'edit',
    shortcut: 'Ctrl+X',
    icon: CutRegular,
    enabled: hasSelection,
    run: (app) => {
      copy(app);
      app.editor?.deleteSelection();
    },
  },
  {
    id: 'edit.paste',
    label: 'Colar',
    kind: 'edit',
    shortcut: 'Ctrl+V',
    icon: ClipboardPasteRegular,
    enabled: (app) => app.editor !== undefined && app.clipboard.state !== undefined,
    run: (app) => {
      const clip = app.clipboard.state;
      const ed = app.editor;
      if (!clip || !ed) return;
      const d = (clip.pastes + 1) * PASTE_STEP * ed.grid;
      ed.paste(clip.objects, d, d);
      app.clipboard.set({ ...clip, pastes: clip.pastes + 1 });
    },
  },
  {
    id: 'edit.selectAll',
    label: 'Selecionar tudo',
    kind: 'edit',
    shortcut: 'Ctrl+A',
    icon: SelectAllOnRegular,
    enabled: hasEditor,
    run: (app) => app.editor?.selectAll(),
  },
  {
    id: 'edit.delete',
    label: 'Excluir',
    kind: 'edit',
    shortcut: 'Del',
    icon: DeleteRegular,
    enabled: hasSelection,
    run: (app) => app.editor?.deleteSelection(),
  },
  {
    id: 'edit.rotateLeft',
    label: 'Girar 90° à esquerda',
    kind: 'edit',
    icon: ArrowRotateCounterclockwiseRegular,
    enabled: hasSelection,
    run: (app) => app.editor?.rotateSelection(-90),
  },
  {
    id: 'edit.rotateRight',
    label: 'Girar 90° à direita',
    kind: 'edit',
    icon: ArrowRotateClockwiseRegular,
    enabled: hasSelection,
    run: (app) => app.editor?.rotateSelection(90),
  },
  {
    id: 'edit.escape',
    label: 'Cancelar',
    kind: 'view',
    shortcut: 'Esc',
    enabled: hasEditor,
    run: (app) => app.editor?.escape(),
  },
  {
    id: 'insert.setConnector',
    label: 'Definir conector',
    kind: 'edit',
    icon: BranchForkRegular,
    enabled: hasEditor,
    run: (app) => app.editor?.startSetConnector(),
  },
  nudge('edit.nudgeLeft', 'Mover para a esquerda', 'ArrowLeft', -1, 0),
  nudge('edit.nudgeRight', 'Mover para a direita', 'ArrowRight', 1, 0),
  nudge('edit.nudgeUp', 'Mover para cima', 'ArrowUp', 0, -1),
  nudge('edit.nudgeDown', 'Mover para baixo', 'ArrowDown', 0, 1),
];
