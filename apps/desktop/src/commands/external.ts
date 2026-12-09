/** Comunicação externa e edição (13.4, 13.5, 1.4): módulo de E/S, mouse 3D e tecnologias ativas. */
import { BranchRegular, CubeRegular, PlugConnectedRegular, SlideTextRegular, TaskListSquareLtrRegular } from '@fluentui/react-icons';
import type { Command } from '../app/commands.ts';

export const externalCommands: Command[] = [
  {
    id: 'io.module',
    label: 'Módulo de E/S',
    kind: 'simulation',
    icon: PlugConnectedRegular,
    checked: (app) => app.io.status.state.state === 'on',
    enabled: (app) => app.io.available,
    run: (app) => {
      void app.io.choosePort().then((ok) => {
        const id = app.io.status.state.identity;
        app.ui.update({ message: ok && id ? `Módulo de E/S ligado: ${id.modules} módulo(s), protocolo SFIO ${id.version}.` : 'Nenhum módulo de E/S respondeu na porta escolhida.' });
      });
    },
  },
  {
    id: 'view.mouse3d',
    label: 'Mouse 3D',
    kind: 'view',
    icon: CubeRegular,
    checked: (app) => app.mouse3d.device.state !== undefined,
    enabled: (app) => app.mouse3d.available,
    run: (app) => {
      void app.mouse3d.connect().then((ok) => app.ui.update({ message: ok ? `Mouse 3D ligado: ${app.mouse3d.device.state ?? ''}.` : 'Nenhum mouse 3D escolhido.' }));
    },
  },
  {
    id: 'file.exercises',
    label: 'Circuitos de exercício',
    kind: 'file',
    icon: TaskListSquareLtrRegular,
    run: (app) => app.dialog.set({ kind: 'exercises' }),
  },
  {
    id: 'didactic.presentation',
    label: 'Apresentação',
    kind: 'file',
    icon: SlideTextRegular,
    run: (app) => app.dialog.set({ kind: 'presentation' }),
  },
  {
    id: 'manage.technologies',
    label: 'Tecnologias ativas',
    kind: 'file',
    icon: BranchRegular,
    run: (app) => app.dialog.set({ kind: 'technologies' }),
  },
];
