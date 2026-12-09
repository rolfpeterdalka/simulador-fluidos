/** Comandos de vista e janelas (4.1, 4.2, página Vista). */
import { DismissSquareMultipleRegular, LibraryRegular, PanelRightRegular, PictureInPictureRegular, SplitHorizontalRegular, SplitVerticalRegular, TabDesktopMultipleRegular, WindowMultipleRegular, WindowNewRegular } from '@fluentui/react-icons';
import type { Command } from '../app/commands.ts';

export const viewCommands: Command[] = [
  {
    id: 'view.newWindow',
    label: 'Nova janela',
    kind: 'view',
    icon: WindowNewRegular,
    enabled: (app) => app.editor !== undefined,
    run: (app) => {
      if (app.editor) app.documents.openAnother(app.editor);
    },
  },
  {
    id: 'view.overview',
    label: 'Visão geral',
    kind: 'view',
    icon: PictureInPictureRegular,
    checked: (app) => app.workspace.visible.state.overview,
    run: (app) => app.workspace.toggle('overview'),
  },
  {
    id: 'view.cascade',
    label: 'Sobrepostas',
    kind: 'view',
    icon: TabDesktopMultipleRegular,
    enabled: (app) => app.documents.all().length > 1,
    run: (app) => app.workspace.arrange('stack'),
  },
  {
    id: 'view.tileVertical',
    label: 'Vertical',
    kind: 'view',
    icon: SplitVerticalRegular,
    enabled: (app) => app.documents.all().length > 1,
    run: (app) => app.workspace.arrange('columns'),
  },
  {
    id: 'view.tileHorizontal',
    label: 'Horizontal',
    kind: 'view',
    icon: SplitHorizontalRegular,
    enabled: (app) => app.documents.all().length > 1,
    run: (app) => app.workspace.arrange('rows'),
  },
  {
    id: 'view.windows',
    label: 'Lista de janelas',
    kind: 'view',
    icon: WindowMultipleRegular,
    enabled: (app) => app.documents.all().length > 0,
    choices: {
      options: (app) => app.documents.all().map((p) => ({ value: p.id, label: app.workspace.titleOf(p) })),
      value: (app) => app.documents.activeId ?? '',
      choose: (app, id) => app.workspace.focusWindow(id),
    },
    run: () => undefined,
  },
  {
    id: 'view.closeAll',
    label: 'Fechar todas',
    kind: 'view',
    icon: DismissSquareMultipleRegular,
    enabled: (app) => app.documents.all().length > 0,
    run: (app) => app.files.closeAllWindows(),
  },
  {
    id: 'view.library',
    label: 'Mostrar biblioteca',
    kind: 'view',
    icon: LibraryRegular,
    checked: (app) => app.workspace.visible.state.library,
    run: (app) => app.workspace.toggle('library'),
  },
  {
    id: 'view.project',
    label: 'Mostrar projeto',
    kind: 'view',
    icon: PanelRightRegular,
    checked: (app) => app.workspace.visible.state.project,
    run: (app) => app.workspace.toggle('project'),
  },
];
