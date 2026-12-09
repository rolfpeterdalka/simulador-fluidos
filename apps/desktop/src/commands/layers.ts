/** Camadas de desenho (5.10): diálogo da página (Ctrl+L) e do nó do projeto, camada ativa e "somente a camada ativa". */
import { FilterRegular, LayerDiagonalRegular, LayerRegular, LockClosedRegular, TextboxRegular } from '@fluentui/react-icons';
import type { App } from '../app/app.ts';
import type { Command } from '../app/commands.ts';

const openPageLayers = (app: App) => {
  const editor = app.editor;
  if (editor) app.dialog.set({ kind: 'layers', editor });
};

export const layerCommands: Command[] = [
  {
    id: 'page.layers',
    label: 'Camadas',
    kind: 'edit',
    shortcut: 'Ctrl+L',
    icon: LayerRegular,
    enabled: (app) => app.editor !== undefined,
    run: openPageLayers,
  },
  {
    id: 'view.layers',
    label: 'Camadas de desenho',
    kind: 'view',
    icon: LayerRegular,
    enabled: (app) => app.editor !== undefined,
    run: openPageLayers,
  },
  {
    id: 'project.layers',
    label: 'Camadas',
    kind: 'file',
    icon: LayerRegular,
    enabled: (app) => app.project.project !== undefined,
    run: (app) => {
      const folder = app.project.targetFolder();
      if (folder) app.dialog.set({ kind: 'layers', folder });
    },
  },
  {
    id: 'select.activeLayer',
    label: 'Camada ativa da seleção',
    kind: 'edit',
    icon: LayerDiagonalRegular,
    enabled: (app) => app.editor !== undefined,
    choices: {
      options: (app) => (app.editor?.layers ?? []).filter((l) => l.visible && l.editable).map((l) => ({ value: l.ident, label: `${l.ident} – ${l.name}` })),
      value: (app) => app.editor?.layerView.active ?? '1',
      choose: (app, v) => app.editor?.setLayers({ active: v }),
    },
    run: () => undefined,
  },
  {
    id: 'select.activeLayerOnly',
    label: 'Somente a camada ativa',
    kind: 'edit',
    icon: LockClosedRegular,
    checked: (app) => app.display.state.activeLayerOnly,
    run: (app) => app.display.update({ activeLayerOnly: !app.display.state.activeLayerOnly }),
  },
  {
    id: 'select.protectConnectorTexts',
    label: 'Proteger textos de conectores',
    kind: 'edit',
    icon: TextboxRegular,
    checked: (app) => app.display.state.protectConnectorTexts,
    run: (app) => app.display.update({ protectConnectorTexts: !app.display.state.protectConnectorTexts }),
  },
  {
    id: 'select.filter',
    label: 'Filtro de seleção',
    kind: 'edit',
    icon: FilterRegular,
    checked: (app) => app.display.state.selectionFilter.on,
    run: (app) => app.dialog.set({ kind: 'selection-filter' }),
  },
];
