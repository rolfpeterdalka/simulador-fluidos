/** Comandos da página Projeto (4.2, 4.4): páginas, pastas, renumerar e propriedades do nó escolhido. */
import { DocumentAddRegular, DocumentArrowLeftRegular, DocumentDismissRegular, FolderAddRegular, NumberSymbolRegular, TableRegular, TextBulletListTreeRegular } from '@fluentui/react-icons';
import type { App } from '../app/app.ts';
import type { Command } from '../app/commands.ts';

const hasProject = (app: App) => app.project.project !== undefined;

export const projectCommands: Command[] = [
  {
    id: 'project.newPage',
    label: 'Nova página',
    kind: 'file',
    icon: DocumentAddRegular,
    enabled: hasProject,
    run: (app) => app.files.newProjectPage(),
  },
  {
    id: 'project.addPage',
    label: 'Adicionar página existente',
    kind: 'file',
    icon: DocumentArrowLeftRegular,
    enabled: hasProject,
    run: (app) => void app.files.addExistingPage(),
  },
  {
    id: 'project.newFolder',
    label: 'Nova pasta',
    kind: 'file',
    icon: FolderAddRegular,
    enabled: hasProject,
    run: (app) => {
      const folder = app.project.addFolder();
      if (folder) app.dialog.set({ kind: 'rename', item: folder });
    },
  },
  {
    id: 'project.removePage',
    label: 'Remover do projeto',
    kind: 'file',
    icon: DocumentDismissRegular,
    enabled: (app) => {
      const p = app.project.project;
      return !!p && p.selected !== p.tree.root;
    },
    run: (app) => {
      const p = app.project.project;
      if (p) app.files.removeNode(p.selected);
    },
  },
  {
    id: 'project.renumber',
    label: 'Renumerar páginas',
    kind: 'file',
    icon: NumberSymbolRegular,
    enabled: hasProject,
    run: (app) => {
      const folder = app.project.targetFolder();
      if (folder) app.dialog.set({ kind: 'renumber', folder });
    },
  },
  {
    id: 'project.frame',
    label: 'Quadro de desenho',
    kind: 'file',
    icon: TableRegular,
    enabled: hasProject,
    run: (app) => {
      const folder = app.project.targetFolder();
      if (folder) app.dialog.set({ kind: 'node', folder, tab: 'frame' });
    },
  },
  {
    id: 'project.properties',
    label: 'Propriedades do projeto',
    kind: 'file',
    icon: TextBulletListTreeRegular,
    enabled: hasProject,
    run: (app) => {
      const folder = app.project.targetFolder();
      if (folder) app.dialog.set({ kind: 'node', folder });
    },
  },
];
