/** Gerenciar modelos (7.3). */
import { DocumentCopyRegular } from '@fluentui/react-icons';
import type { Command } from '../app/commands.ts';

export const templateCommands: Command[] = [
  {
    id: 'manage.templates',
    label: 'Gerenciar modelos',
    kind: 'file',
    icon: DocumentCopyRegular,
    run: (app) => app.dialog.set({ kind: 'templates' }),
  },
];
