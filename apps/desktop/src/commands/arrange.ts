/** Girar, escalar, espelhar e alinhar (5.8). */
import {
  AlignBottomRegular,
  AlignCenterHorizontalRegular,
  AlignCenterVerticalRegular,
  AlignLeftRegular,
  AlignRightRegular,
  AlignTopRegular,
  FlipHorizontalRegular,
  FlipVerticalRegular,
  ResizeRegular,
  RotateRightRegular,
} from '@fluentui/react-icons';
import type { AlignMode } from '@sf/editor';
import type { App } from '../app/app.ts';
import type { Command } from '../app/commands.ts';

const selected = (app: App) => app.editor?.state.selection.size ?? 0;

function align(id: string, label: string, mode: AlignMode, icon: Command['icon']): Command {
  return { id, label, kind: 'edit', ...(icon ? { icon } : {}), enabled: (app) => selected(app) > 1, run: (app) => app.editor?.alignSelection(mode) };
}

export const arrangeCommands: Command[] = [
  {
    id: 'edit.rotateMode',
    label: 'Modo de rotação',
    kind: 'edit',
    shortcut: 'R',
    icon: RotateRightRegular,
    enabled: (app) => app.editor !== undefined,
    checked: (app) => app.editor?.state.poseMode === 'rotate',
    run: (app) => app.editor?.togglePoseMode('rotate'),
  },
  {
    id: 'edit.scaleMode',
    label: 'Modo de escala',
    kind: 'edit',
    shortcut: 'S',
    icon: ResizeRegular,
    enabled: (app) => app.editor !== undefined,
    checked: (app) => app.editor?.state.poseMode === 'scale',
    run: (app) => app.editor?.togglePoseMode('scale'),
  },
  {
    id: 'edit.mirrorH',
    label: 'Espelhar na horizontal',
    kind: 'edit',
    icon: FlipHorizontalRegular,
    enabled: (app) => selected(app) > 0,
    run: (app) => app.editor?.mirrorSelection('h'),
  },
  {
    id: 'edit.mirrorV',
    label: 'Espelhar na vertical',
    kind: 'edit',
    icon: FlipVerticalRegular,
    enabled: (app) => selected(app) > 0,
    run: (app) => app.editor?.mirrorSelection('v'),
  },
  align('edit.alignLeft', 'Alinhar à esquerda', 'left', AlignLeftRegular),
  align('edit.alignCenterH', 'Centralizar na horizontal', 'centerH', AlignCenterHorizontalRegular),
  align('edit.alignRight', 'Alinhar à direita', 'right', AlignRightRegular),
  align('edit.alignTop', 'Alinhar ao topo', 'top', AlignTopRegular),
  align('edit.alignCenterV', 'Centralizar na vertical', 'centerV', AlignCenterVerticalRegular),
  align('edit.alignBottom', 'Alinhar à base', 'bottom', AlignBottomRegular),
];
