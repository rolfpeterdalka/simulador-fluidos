/**
 * Instrumentos virtuais (9.2), na página Simulação: o universal (a primeira
 * ponta escolhe a grandeza) ou já configurado. Valem na edição e na
 * simulação, porque não mudam o circuito.
 */
import { FlashFlowRegular, FlashRegular, GaugeRegular, TopSpeedRegular, WaterRegular } from '@fluentui/react-icons';
import type { InstrumentQuantity } from '@sf/document';
import type { App } from '../app/app.ts';
import type { Command } from '../app/commands.ts';

const HINT = 'clique num ponto livre para o mostrador e depois no conector ou na linha (Esc cancela)';

const instrument = (id: string, label: string, quantity: InstrumentQuantity | undefined, icon: Command['icon']): Command => ({
  id,
  label,
  kind: 'simulation',
  ...(icon ? { icon } : {}),
  enabled: (app: App) => app.editor !== undefined,
  run: (app) => {
    app.editor?.startInstrument(quantity);
    app.ui.update({ message: `${label}: ${HINT}` });
  },
});

export const instrumentCommands: Command[] = [
  instrument('instrument.universal', 'Instrumento universal', undefined, TopSpeedRegular),
  instrument('instrument.voltage', 'Voltímetro', 'voltage', FlashRegular),
  instrument('instrument.current', 'Amperímetro', 'current', FlashFlowRegular),
  instrument('instrument.pressure', 'Manômetro', 'pressure', GaugeRegular),
  instrument('instrument.flow', 'Medidor de vazão', 'flow', WaterRegular),
];
