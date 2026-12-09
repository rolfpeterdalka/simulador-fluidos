/** Agrupamento (5.9): grupo, objeto macro e desagrupar. */
import { CubeRegular, GroupDismissRegular, GroupRegular } from '@fluentui/react-icons';
import type { App } from '../app/app.ts';
import type { Command } from '../app/commands.ts';

const selected = (app: App, min: number) => (app.editor?.state.selection.size ?? 0) >= min;
const hasGroup = (app: App) => [...(app.editor?.state.selection ?? [])].some((id) => app.editor?.state.scene.byIdent.get(id)?.kind === 'group');

export const groupCommands: Command[] = [
  { id: 'edit.group', label: 'Agrupar', kind: 'edit', shortcut: 'Ctrl+G', icon: GroupRegular, enabled: (app) => selected(app, 2), run: (app) => app.editor?.groupSelection(false) },
  { id: 'edit.macro', label: 'Criar objeto macro', kind: 'edit', shortcut: 'Ctrl+M', icon: CubeRegular, enabled: (app) => selected(app, 1), run: (app) => app.editor?.groupSelection(true) },
  { id: 'edit.ungroup', label: 'Desagrupar', kind: 'edit', shortcut: 'Ctrl+U', icon: GroupDismissRegular, enabled: hasGroup, run: (app) => app.editor?.ungroupSelection() },
];
