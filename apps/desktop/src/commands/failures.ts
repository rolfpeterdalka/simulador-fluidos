/**
 * Falhas e reparo (11.2, 11.3) na página Simulação: a configuração escolhida
 * (lista da faixa, se o gerenciamento a mostra), Gerenciar falhas (com a
 * senha, se houver) e o modo de reparo da simulação aberta.
 */
import { BugRegular, HistoryRegular, ListRegular, WrenchRegular } from '@fluentui/react-icons';
import { allowsIntact, showsList } from '@sf/document';
import type { App } from '../app/app.ts';
import type { Choice, Command } from '../app/commands.ts';
import { failureChoices, repairLog } from '../sim/faults.ts';

const sessionOf = (app: App) => app.simulation.sessionOf(app.editor);

function options(app: App): Choice[] {
  const page = app.editor?.state.page;
  if (!page) return [];
  return [...(allowsIntact(page) ? [{ value: '', label: '-' }] : []), ...page.failureConfigurations.map((f) => ({ value: f.title, label: f.title }))];
}

export const failureCommands: Command[] = [
  {
    id: 'failure.select',
    label: 'Configuração de falha',
    kind: 'simulation',
    icon: BugRegular,
    // A escolha vale ao iniciar: durante a simulação fica fixa.
    enabled: (app) => !!app.editor && !app.isSimulating() && showsList(app.editor.state.page) && options(app).length > 1,
    choices: {
      options,
      value: (app) => (app.editor ? app.failures.choice(app.editor) : ''),
      choose: (app, value) => app.editor && app.failures.choose(app.editor, value),
    },
    run: () => {},
  },
  {
    id: 'failure.manage',
    label: 'Gerenciar falhas',
    kind: 'simulation',
    icon: ListRegular,
    enabled: (app) => !!app.editor && !app.isSimulating(),
    run: (app) => app.editor && app.failures.manage(app.editor),
  },
  {
    id: 'repair.mode',
    label: 'Reparar',
    kind: 'simulation',
    icon: WrenchRegular,
    enabled: (app) => {
      const s = sessionOf(app);
      return !!s && !!app.editor && s.state.state.status !== 'building' && s.faults.canRepair(s.pageOf(app.editor));
    },
    checked: (app) => sessionOf(app)?.faults.state.state.armed ?? false,
    run: (app) => {
      const s = sessionOf(app);
      s?.faults.arm(!s.faults.state.state.armed);
    },
  },
  {
    id: 'repair.log',
    label: 'Registro do reparo',
    kind: 'simulation',
    icon: HistoryRegular,
    enabled: (app) => !!sessionOf(app)?.faults.configs.some(Boolean),
    run: (app) => {
      const s = sessionOf(app);
      if (!s) return;
      const text = repairLog(
        s.faults,
        s.faults.state.state,
        (page) => (s.pages.length > 1 ? `Página ${page + 1}` : 'Página'),
        (page, ident, index) => {
          const classId = s.pages[page]?.state.scene.components.get(ident)?.object.objectRef;
          return classId ? failureChoices(classId).find((m) => m.index === index)?.label : undefined;
        },
      );
      app.dialog.set({ kind: 'confirm', title: 'Registro do reparo', message: text });
    },
  },
];
