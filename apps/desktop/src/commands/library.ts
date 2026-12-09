/**
 * Comandos da página Biblioteca (4.2): bibliotecas do usuário e pastas de
 * símbolos (4.3), unidades de exibição (4.9); Localizar símbolo (F3) e
 * Salvar como biblioteca de símbolos (4.3).
 */
import {
  ArrowSortDownLinesRegular,
  BookAddRegular,
  BookOpenRegular,
  DismissRegular,
  FolderAddRegular,
  LibraryRegular,
  RenameRegular,
  RulerRegular,
  SearchRegular,
} from '@fluentui/react-icons';
import type { App } from '../app/app.ts';
import type { Command } from '../app/commands.ts';
import { canInsert, promptRenameLibrary } from '../library/actions.ts';
import { libraryTitle } from '../library/libraries.ts';

const activeFile = (app: App) => {
  const lib = app.libraries.active;
  return lib?.kind === 'file' && !lib.readOnly ? lib : undefined;
};

export const libraryCommands: Command[] = [
  {
    id: 'library.new',
    label: 'Nova biblioteca',
    kind: 'file',
    icon: BookAddRegular,
    run: (app) => {
      app.workspace.showLibrary(true);
      void app.libraries.create();
    },
  },
  {
    id: 'library.open',
    label: 'Adicionar biblioteca existente',
    kind: 'file',
    icon: BookOpenRegular,
    run: (app) => {
      app.workspace.showLibrary(true);
      void app.libraries.openFile();
    },
  },
  {
    id: 'library.addFolder',
    label: 'Adicionar pasta de símbolos',
    kind: 'file',
    icon: FolderAddRegular,
    enabled: (app) => app.files.host.openFolder !== undefined,
    run: (app) => {
      app.workspace.showLibrary(true);
      void app.libraries.openFolder();
    },
  },
  {
    id: 'library.sort',
    label: 'Ordenar alfabeticamente',
    kind: 'file',
    icon: ArrowSortDownLinesRegular,
    enabled: (app) => activeFile(app) !== undefined,
    run: (app) => {
      const lib = activeFile(app);
      if (lib) app.libraries.sort(lib.id);
    },
  },
  {
    id: 'library.rename',
    label: 'Renomear',
    kind: 'file',
    icon: RenameRegular,
    enabled: (app) => activeFile(app) !== undefined,
    run: (app) => {
      const lib = activeFile(app);
      if (lib) promptRenameLibrary(app, lib, libraryTitle(lib));
    },
  },
  {
    id: 'library.close',
    label: 'Fechar',
    kind: 'file',
    icon: DismissRegular,
    enabled: (app) => app.libraries.active !== undefined,
    run: (app) => {
      const lib = app.libraries.active;
      if (lib) app.libraries.close(lib.id);
    },
  },
  {
    id: 'library.units',
    label: 'Unidades',
    kind: 'view',
    icon: RulerRegular,
    run: (app) => app.dialog.set({ kind: 'units' }),
  },
  {
    id: 'insert.findSymbol',
    label: 'Localizar símbolo',
    kind: 'edit',
    shortcut: 'F3',
    icon: SearchRegular,
    enabled: (app) => canInsert(app),
    run: (app) => app.dialog.set({ kind: 'find-symbol' }),
  },
  {
    id: 'file.saveAsLibrary',
    label: 'Salvar como biblioteca de símbolos',
    kind: 'file',
    icon: LibraryRegular,
    enabled: (app) => app.editor !== undefined,
    run: (app) => {
      const ed = app.editor;
      if (ed) void app.libraries.saveAsLibrary(ed);
    },
  },
];
