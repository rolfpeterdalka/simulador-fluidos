/** Comandos de arquivo (4.2, página Arquivo) e das opções (página Gerenciar, 4.8). */
import {
  ArrowResetRegular,
  DismissRegular,
  DocumentAddRegular,
  FolderOpenRegular,
  FolderProhibitedRegular,
  PrintRegular,
  ShareRegular,
  SaveArrowRightRegular,
  SaveMultipleRegular,
  SaveRegular,
  SettingsRegular,
} from '@fluentui/react-icons';
import type { Command } from '../app/commands.ts';

export const fileCommands: Command[] = [
  {
    id: 'file.print',
    label: 'Imprimir',
    kind: 'file',
    shortcut: 'Ctrl+P',
    icon: PrintRegular,
    enabled: (app) => app.editor !== undefined,
    run: (app) => {
      const editor = app.editor;
      if (editor) app.dialog.set({ kind: 'print', editor });
    },
  },
  {
    id: 'file.export',
    label: 'Exportar',
    kind: 'file',
    icon: ShareRegular,
    enabled: (app) => app.editor !== undefined,
    run: (app) => {
      const editor = app.editor;
      if (editor) app.dialog.set({ kind: 'export', editor });
    },
  },
  {
    id: 'file.new',
    label: 'Novo',
    kind: 'file',
    shortcut: 'Ctrl+N',
    icon: DocumentAddRegular,
    run: (app) => app.files.newProject(),
  },
  {
    id: 'file.open',
    label: 'Abrir',
    kind: 'file',
    shortcut: 'Ctrl+O',
    icon: FolderOpenRegular,
    run: (app) => void app.files.open(),
  },
  {
    id: 'file.save',
    label: 'Salvar',
    kind: 'file',
    shortcut: 'Ctrl+S',
    icon: SaveRegular,
    enabled: (app) => app.project.project !== undefined || (app.editor !== undefined && app.files.loose.state.has(app.editor)),
    run: (app) => void app.files.save(),
  },
  {
    id: 'file.saveAll',
    label: 'Salvar tudo',
    kind: 'file',
    icon: SaveMultipleRegular,
    enabled: (app) => app.project.project !== undefined || app.files.loose.state.size > 0,
    run: (app) => void app.files.saveAll(),
  },
  {
    id: 'file.saveAs',
    label: 'Salvar como',
    kind: 'file',
    icon: SaveArrowRightRegular,
    enabled: (app) => app.project.project !== undefined || (app.editor !== undefined && app.files.loose.state.has(app.editor)),
    run: (app) => void app.files.saveAs(),
  },
  {
    id: 'file.close',
    label: 'Fechar arquivo',
    kind: 'file',
    shortcut: 'Ctrl+W',
    icon: DismissRegular,
    enabled: (app) => app.editor !== undefined,
    run: (app) => {
      const editor = app.editor;
      const id = app.documents.activeId ?? (editor && app.documents.windowOf(editor)?.id);
      if (id !== undefined) app.files.closeWindow(id);
    },
  },
  {
    id: 'file.closeProject',
    label: 'Fechar projeto',
    kind: 'file',
    icon: FolderProhibitedRegular,
    enabled: (app) => app.project.project !== undefined,
    run: (app) => app.files.closeProject(),
  },
  {
    id: 'manage.options',
    label: 'Opções',
    kind: 'view',
    icon: SettingsRegular,
    run: (app) => app.dialog.set({ kind: 'options' }),
  },
  {
    id: 'manage.resetOptions',
    label: 'Restaurar configurações padrão',
    kind: 'view',
    icon: ArrowResetRegular,
    run: (app) =>
      app.dialog.set({
        kind: 'confirm',
        title: 'Restaurar configurações padrão',
        message: 'Todas as opções e os perfis voltam aos de fábrica (os perfis criados são apagados). Continuar?',
        onYes: () => {
          app.settings.resetAll();
          app.profiles.resetAll();
          app.templates.resetAll();
          app.display.set(app.settings.value.internal);
        },
      }),
  },
];
