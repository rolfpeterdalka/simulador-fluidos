/** Zoom e auxílios de desenho da página ativa (4.2, 4.7, 5.10). */
import { ArrowHookUpLeftRegular, BorderOutsideRegular, GridDotsRegular, RatioOneToOneRegular, RulerRegular, TableSimpleRegular, ZoomFitRegular, ZoomInRegular } from '@fluentui/react-icons';
import type { App } from '../app/app.ts';
import type { Command } from '../app/commands.ts';

const hasEditor = (app: App) => app.editor !== undefined;

export const zoomCommands: Command[] = [
  {
    id: 'view.zoomAll',
    label: 'Mostrar tudo',
    kind: 'view',
    shortcut: 'End',
    icon: ZoomFitRegular,
    enabled: hasEditor,
    run: (app) => app.editor?.zoomAll(),
  },
  {
    id: 'view.zoom100',
    label: '100 %',
    kind: 'view',
    shortcut: 'Home',
    icon: RatioOneToOneRegular,
    enabled: hasEditor,
    run: (app) => app.editor?.zoomPercent(100),
  },
  {
    id: 'view.zoomArea',
    label: 'Zoom por área',
    kind: 'view',
    icon: ZoomInRegular,
    enabled: hasEditor,
    run: (app) => app.editor?.startZoomArea(),
  },
  {
    id: 'view.lastView',
    label: 'Última vista',
    kind: 'view',
    shortcut: 'Backspace',
    icon: ArrowHookUpLeftRegular,
    enabled: (app) => app.editor?.hasLastView ?? false,
    run: (app) => app.editor?.lastView(),
  },
  {
    id: 'view.pageBorders',
    label: 'Bordas de página',
    kind: 'view',
    icon: BorderOutsideRegular,
    checked: (app) => app.display.state.pageBorders,
    run: (app) => app.display.update({ pageBorders: !app.display.state.pageBorders }),
  },
  {
    id: 'view.rulers',
    label: 'Réguas',
    kind: 'view',
    shortcut: 'Shift+U',
    icon: RulerRegular,
    checked: (app) => app.display.state.rulers,
    run: (app) => app.display.update({ rulers: !app.display.state.rulers }),
  },
  {
    id: 'view.divisions',
    label: 'Divisões de página',
    kind: 'view',
    shortcut: 'Shift+D',
    icon: TableSimpleRegular,
    checked: (app) => app.display.state.divisions,
    run: (app) => app.display.update({ divisions: !app.display.state.divisions }),
  },
  {
    id: 'view.grid',
    label: 'Grade',
    kind: 'view',
    shortcut: 'G',
    icon: GridDotsRegular,
    checked: (app) => app.display.state.grid,
    run: (app) => app.display.update({ grid: !app.display.state.grid }),
  },
];
