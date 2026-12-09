/** OPC UA (13.1, 13.2): servidor e ligações do cliente, na página Simulação. */
import { LinkMultipleRegular, ServerRegular } from '@fluentui/react-icons';
import type { Command } from '../app/commands.ts';

export const opcCommands: Command[] = [
  {
    id: 'opc.server',
    label: 'Servidor OPC UA',
    kind: 'simulation',
    icon: ServerRegular,
    checked: (app) => app.settings.value.opc.server,
    enabled: (app) => app.opc.available,
    run: (app) => {
      const on = !app.settings.value.opc.server;
      app.settings.update((s) => ({ ...s, opc: { ...s.opc, server: on } }));
      if (!on) return app.ui.update({ message: 'Servidor OPC UA desligado.' });
      const off = app.opc.status.subscribe(() => {
        const st = app.opc.status.state;
        if (st.state === 'starting') return;
        off();
        if (st.state === 'on') app.ui.update({ message: `Servidor OPC UA ligado em ${st.url ?? ''}; as variáveis aparecem ao iniciar a simulação.` });
      });
    },
  },
  {
    id: 'opc.variables',
    label: 'Variáveis OPC',
    kind: 'edit',
    icon: LinkMultipleRegular,
    enabled: (app) => app.editor !== undefined,
    run: (app) => app.dialog.set({ kind: 'opc-links' }),
  },
];
