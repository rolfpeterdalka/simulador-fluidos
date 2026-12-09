/**
 * Comandos da página Simulação (8.1). Na edição, Iniciar, Pausar e Passo
 * único constroem o modelo; os outros pedem uma simulação aberta.
 */
import { ArrowResetRegular, ArrowStepOverRegular, FastForwardRegular, JoystickRegular, NextRegular, PauseRegular, PlayRegular, RewindRegular, StopRegular } from '@fluentui/react-icons';
import type { App } from '../app/app.ts';
import type { Command } from '../app/commands.ts';
import type { SimulationSession } from '../sim/session.ts';

const sessionOf = (app: App): SimulationSession | undefined => app.simulation.sessionOf(app.editor);
const statusOf = (app: App) => sessionOf(app)?.state.state.status;
/** Simulação aberta e já construída. */
const built = (app: App) => {
  const s = statusOf(app);
  return s !== undefined && s !== 'building';
};

type Time = 'reset' | 'rewind' | 'untilChange' | 'forward';

const time = (id: string, label: string, type: Time, icon: Command['icon']): Command => ({
  id,
  label,
  kind: 'simulation',
  ...(icon ? { icon } : {}),
  enabled: built,
  run: (app) => sessionOf(app)?.command(type),
});

export const simulationCommands: Command[] = [
  {
    id: 'sim.start',
    label: 'Iniciar',
    kind: 'simulation',
    shortcut: 'F9',
    icon: PlayRegular,
    enabled: (app) => app.editor !== undefined && (statusOf(app) === undefined || statusOf(app) === 'paused'),
    checked: (app) => statusOf(app) === 'running',
    run: (app) => {
      const s = sessionOf(app);
      if (s) s.command('run');
      else if (app.editor) app.simulation.begin(app.editor, 'run');
    },
  },
  {
    id: 'sim.pause',
    label: 'Pausar',
    kind: 'simulation',
    shortcut: 'F8',
    icon: PauseRegular,
    enabled: (app) => app.editor !== undefined && (statusOf(app) === undefined || statusOf(app) === 'running'),
    checked: (app) => statusOf(app) === 'paused',
    run: (app) => {
      const s = sessionOf(app);
      if (s) s.command('pause');
      else if (app.editor) app.simulation.begin(app.editor, 'pause');
    },
  },
  {
    id: 'sim.stop',
    label: 'Parar',
    kind: 'simulation',
    shortcut: 'F5',
    icon: StopRegular,
    enabled: (app) => sessionOf(app) !== undefined,
    run: (app) => app.simulation.stop(app.editor),
  },
  time('sim.reset', 'Redefinir', 'reset', ArrowResetRegular),
  time('sim.rewind', 'Retroceder', 'rewind', RewindRegular),
  {
    id: 'sim.step',
    label: 'Passo único',
    kind: 'simulation',
    icon: NextRegular,
    enabled: (app) => app.editor !== undefined && statusOf(app) !== 'building',
    run: (app) => {
      const s = sessionOf(app);
      if (s) s.command('step');
      else if (app.editor) app.simulation.begin(app.editor, 'step');
    },
  },
  time('sim.untilChange', 'Simular até mudança de estado', 'untilChange', ArrowStepOverRegular),
  time('sim.forward', 'Avançar', 'forward', FastForwardRegular),
  {
    id: 'sim.gamepad',
    label: 'Controle de jogo…',
    kind: 'simulation',
    icon: JoystickRegular,
    run: (app) => app.dialog.set({ kind: 'gamepad', ...(app.editor ? { editor: app.editor } : {}) }),
  },
];
