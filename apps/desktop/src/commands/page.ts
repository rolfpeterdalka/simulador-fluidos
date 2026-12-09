/** Comandos da página Página (4.2): verificar desenho (5.14), quadro, tamanho e propriedades da página ativa (5.12, 6.1, 6.2). */
import { DocumentCheckmarkRegular, DocumentSettingsRegular, PageFitRegular, TableRegular } from '@fluentui/react-icons';
import type { Command } from '../app/commands.ts';

export const pageCommands: Command[] = [
  {
    id: 'page.check',
    label: 'Verificar desenho',
    kind: 'view',
    shortcut: 'F6',
    icon: DocumentCheckmarkRegular,
    enabled: (app) => app.editor !== undefined,
    run: (app) => {
      const editor = app.editor;
      if (editor) app.dialog.set({ kind: 'check', editor });
    },
  },
  {
    id: 'page.frame',
    label: 'Quadro de desenho',
    kind: 'edit',
    icon: TableRegular,
    enabled: (app) => app.editor !== undefined,
    run: (app) => {
      const editor = app.editor;
      if (editor) app.dialog.set({ kind: 'page', editor, tab: 'frame' });
    },
  },
  {
    id: 'page.size',
    label: 'Tamanho do desenho',
    kind: 'edit',
    icon: PageFitRegular,
    enabled: (app) => app.editor !== undefined,
    run: (app) => {
      const editor = app.editor;
      if (editor) app.dialog.set({ kind: 'page', editor, tab: 'size' });
    },
  },
  {
    id: 'page.properties',
    label: 'Propriedades da página',
    kind: 'edit',
    icon: DocumentSettingsRegular,
    enabled: (app) => app.editor !== undefined,
    run: (app) => {
      const editor = app.editor;
      if (editor) app.dialog.set({ kind: 'page', editor });
    },
  },
];
