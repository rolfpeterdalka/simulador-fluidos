/** Página Ajuda (4.2, 7.5): conteúdo (F1), histórico de versões e Sobre. */
import { BookInformationRegular, HistoryRegular, InfoRegular, QuestionCircleRegular } from '@fluentui/react-icons';
import type { Command } from '../app/commands.ts';
import { contextTopic } from '../help/HelpWindow.tsx';
import { DIALOG_TOPICS } from '../help/topics.ts';

export const helpCommands: Command[] = [
  {
    id: 'help.contents',
    label: 'Conteúdo',
    kind: 'help',
    icon: QuestionCircleRegular,
    shortcut: 'F1',
    run: (app) => app.help.set(contextTopic(app, DIALOG_TOPICS)),
  },
  {
    id: 'help.description',
    label: 'Descrição do componente',
    kind: 'help',
    icon: BookInformationRegular,
    enabled: (app) => {
      const ed = app.editor;
      if (!ed || ed.state.selection.size !== 1) return false;
      return ed.state.scene.components.get([...ed.state.selection][0] as string)?.object.objectRef !== undefined;
    },
    run: (app) => {
      const ed = app.editor;
      const id = ed ? ([...ed.state.selection][0] as string) : undefined;
      const cls = id ? ed?.state.scene.components.get(id)?.object.objectRef : undefined;
      if (cls) app.help.set(`classe:${cls}`);
    },
  },
  {
    id: 'help.versions',
    label: 'Histórico de versões',
    kind: 'help',
    icon: HistoryRegular,
    run: (app) => app.help.set('versoes'),
  },
  {
    id: 'help.about',
    label: 'Sobre',
    kind: 'help',
    icon: InfoRegular,
    run: (app) => app.dialog.set({ kind: 'about' }),
  },
];
