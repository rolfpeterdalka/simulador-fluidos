/** Página Exibir (4.2): o que a área de desenho mostra além do desenho. */
import {
  NumberSymbolSquareRegular, ArrowCurveDownLeftRegular, ArrowRepeatAllRegular, ArrowRightRegular, BorderOutsideRegular, GaugeRegular, MathFormulaRegular, NumberSymbolRegular, OptionsRegular, TagDismissRegular, TagMultipleRegular, TagRegular, TextDescriptionRegular } from '@fluentui/react-icons';
import { type ConnectorLabels, nextMode, QUANTITIES, type QuantityDef } from '@sf/editor';
import { GrafcetText } from '@sf/grafcet';
import type { App } from '../app/app.ts';
import type { Command } from '../app/commands.ts';
import { MODE_LABEL } from '../dialogs/quantities/QuantitiesDialog.tsx';

/** Descrições de conectores (5.6): uma opção de três, como botões de estado. */
const labels = (id: string, label: string, value: ConnectorLabels, icon: Command['icon']): Command => ({
  id,
  label,
  kind: 'view',
  ...(icon ? { icon } : {}),
  checked: (app: App) => app.display.state.connectorLabels === value,
  run: (app: App) => app.display.update({ connectorLabels: value }),
});

/** Texto do GRAFCET (12.2): uma opção de três, como botões de estado. */
const grafcetText = (id: string, label: string, value: GrafcetText, icon: Command['icon']): Command => ({
  id,
  label,
  kind: 'view',
  ...(icon ? { icon } : {}),
  checked: (app: App) => app.display.state.grafcetText === value,
  run: (app: App) => app.display.update({ grafcetText: value }),
});

/** Opção de exibição que liga e desliga (8.7). */
const toggle = (id: string, label: string, key: 'flowDirection' | 'flowAnimation' | 'referenceArrows' | 'pathNumbers', icon: Command['icon'], shortcut?: string): Command => ({
  id,
  label,
  kind: 'view',
  ...(icon ? { icon } : {}),
  ...(shortcut ? { shortcut } : {}),
  checked: (app: App) => app.display.state[key],
  run: (app: App) => app.display.update({ [key]: !app.display.state[key] }),
});

/** Tecla de uma grandeza (8.7): alterna nenhum, individual e todos. */
const toggleQuantity = (q: QuantityDef): Command => ({
  id: `display.value.${q.key}`,
  label: `${q.label}: alternar valores`,
  kind: 'view',
  shortcut: q.shortcut,
  run: (app: App) => {
    const all = app.display.state.quantities;
    const mode = nextMode(all[q.key].mode);
    app.display.update({ quantities: { ...all, [q.key]: { ...all[q.key], mode } } });
    app.ui.update({ message: `${q.label}: ${MODE_LABEL[mode].toLowerCase()}` });
  },
});

export const displayCommands: Command[] = [
  labels('display.connectorsNone', 'Nenhuma', 'none', TagDismissRegular),
  labels('display.connectorsSelected', 'Dos selecionados', 'selected', TagRegular),
  labels('display.connectorsAll', 'Todas', 'all', TagMultipleRegular),
  {
    id: 'display.designations',
    label: 'Designações internas',
    kind: 'view',
    icon: NumberSymbolRegular,
    checked: (app: App) => app.display.state.designations,
    run: (app: App) => app.display.update({ designations: !app.display.state.designations }),
  },
  {
    id: 'display.linkFrames',
    label: 'Moldura nos rótulos',
    kind: 'view',
    icon: BorderOutsideRegular,
    checked: (app: App) => app.display.state.linkFrames,
    run: (app: App) => app.display.update({ linkFrames: !app.display.state.linkFrames }),
  },
  {
    id: 'display.values',
    label: 'Valores de grandezas',
    kind: 'view',
    icon: GaugeRegular,
    checked: (app: App) => QUANTITIES.some((q) => app.display.state.quantities[q.key].mode !== 'none'),
    run: (app: App) => app.dialog.set({ kind: 'quantities' }),
  },
  ...QUANTITIES.map(toggleQuantity),
  toggle('display.flowDirection', 'Sentido do fluxo', 'flowDirection', ArrowRightRegular),
  toggle('display.flowAnimation', 'Animação do fluxo', 'flowAnimation', ArrowRepeatAllRegular),
  toggle('display.referenceArrows', 'Setas de referência', 'referenceArrows', ArrowCurveDownLeftRegular),
  toggle('display.pathNumbers', 'Numeração de caminhos de corrente', 'pathNumbers', NumberSymbolSquareRegular, 'N'),
  grafcetText('display.grafcetPerElement', 'Opções por elemento', GrafcetText.PerElement, OptionsRegular),
  grafcetText('display.grafcetDesignation', 'Usar designação quando existir', GrafcetText.Description, TextDescriptionRegular),
  grafcetText('display.grafcetFormula', 'Sempre mostrar fórmula', GrafcetText.Formula, MathFormulaRegular),
];
