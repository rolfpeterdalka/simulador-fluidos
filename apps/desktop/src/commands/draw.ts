/**
 * Elementos gráficos (5.11): comandos de desenho (com Shift, o modo fica até
 * Esc), edição de polilinha e atributos de traço da faixa. Os atributos
 * valem para os próximos elementos e, com confirmação, para os elementos
 * gráficos selecionados.
 */
import {
  ArrowStepInLeftRegular,
  ArrowStepInRightRegular,
  CircleRegular,
  ColorRegular,
  DrawShapeRegular,
  ImageAddRegular,
  LineRegular,
  LineStyleRegular,
  LineThicknessRegular,
  OvalRegular,
  RectangleLandscapeRegular,
  ShapesRegular,
  TextTRegular,
  CircleSmallRegular,
  DismissRegular,
  GridDotsRegular,
  PlugConnectedRegular,
  SquareRegular,
  TriangleRegular,
} from '@fluentui/react-icons';
import { type GraphicKind, type SnapKind, type StrokeStyle } from '@sf/editor';
import type { Cap, Dash } from '@sf/symbols';
import type { App } from '../app/app.ts';
import type { Choice, Command } from '../app/commands.ts';
import { pickImage } from '../dialogs/graphic/image-file.ts';
import { CAP_OPTIONS, COLOR_OPTIONS, DASH_OPTIONS, WIDTH_OPTIONS } from '../dialogs/graphic/stroke-options.ts';

const hasEditor = (app: App) => app.editor !== undefined;

function drawing(id: string, label: string, kind: GraphicKind | 'text', icon: Command['icon']): Command {
  return {
    id,
    label,
    kind: 'edit',
    icon,
    enabled: hasEditor,
    run: (app, ctx) => app.editor?.startDrawing(kind, { sticky: ctx.shift }),
  };
}

/** Muda um atributo de traço; com elementos gráficos selecionados, pergunta se vale para eles também. */
function setStroke(app: App, change: Partial<StrokeStyle>, what: string): void {
  app.stroke.set((s) => {
    const next = { ...s, ...change };
    for (const k of Object.keys(change) as (keyof StrokeStyle)[]) if (change[k] === undefined) delete next[k];
    return next as StrokeStyle;
  });
  const editor = app.editor;
  const selected = editor?.selectedGraphics() ?? [];
  if (!editor || !selected.length) return;
  app.dialog.set({
    kind: 'confirm',
    title: 'Atributos de traço',
    message: `Aplicar ${what} também ${selected.length === 1 ? 'ao elemento gráfico selecionado' : `aos ${selected.length} elementos gráficos selecionados`}?`,
    yes: 'Aplicar',
    onYes: () => editor.applyStroke(selected, change),
  });
}

function strokeChoice(id: string, label: string, icon: Command['icon'], options: readonly Choice[], value: (s: StrokeStyle) => string, change: (v: string) => Partial<StrokeStyle>, what: string): Command {
  return {
    id,
    label,
    kind: 'edit',
    icon,
    choices: {
      options: () => options,
      value: (app) => value(app.stroke.state),
      choose: (app, v) => setStroke(app, change(v), what),
    },
    run: () => {},
  };
}

export const drawCommands: Command[] = [
  drawing('insert.text', 'Texto', 'text', TextTRegular),
  {
    id: 'insert.image',
    label: 'Imagem',
    kind: 'edit',
    icon: ImageAddRegular,
    enabled: hasEditor,
    run: (app, ctx) => {
      void pickImage().then((src) => {
        if (src) app.editor?.startDrawing('image', { sticky: ctx.shift, src });
      });
    },
  },
  drawing('insert.line', 'Linha', 'line', LineRegular),
  drawing('insert.rect', 'Retângulo', 'rect', RectangleLandscapeRegular),
  drawing('insert.circle', 'Círculo', 'circle', CircleRegular),
  drawing('insert.ellipse', 'Elipse', 'ellipse', OvalRegular),
  drawing('insert.polyline', 'Polilinha', 'polyline', ShapesRegular),
  {
    id: 'edit.autoConnect',
    label: 'Conectar automaticamente',
    kind: 'edit',
    shortcut: 'Shift+A',
    icon: PlugConnectedRegular,
    checked: (app) => app.display.state.autoConnect,
    run: (app) => app.display.update({ autoConnect: !app.display.state.autoConnect }),
  },
  {
    id: 'edit.polyline',
    label: 'Editar polilinha',
    kind: 'edit',
    icon: DrawShapeRegular,
    enabled: (app) => {
      const e = app.editor;
      const only = e && e.state.selection.size === 1 ? e.itemOf([...e.state.selection][0] as string) : undefined;
      return only?.kind === 'component' && (only.graphic?.kind === 'line' || only.graphic?.kind === 'polyline');
    },
    run: (app) => app.editor?.editVertices(),
  },
  strokeChoice('style.color', 'Cor', ColorRegular, COLOR_OPTIONS, (s) => s.color ?? '', (v) => ({ color: v || undefined }), 'a cor'),
  strokeChoice('style.line', 'Estilo', LineStyleRegular, DASH_OPTIONS, (s) => s.dash ?? '', (v) => ({ dash: (v || undefined) as Dash | undefined }), 'o estilo'),
  strokeChoice('style.width', 'Espessura', LineThicknessRegular, WIDTH_OPTIONS, (s) => String(s.width), (v) => ({ width: Number(v) }), 'a espessura'),
  strokeChoice('style.start', 'Início', ArrowStepInLeftRegular, CAP_OPTIONS, (s) => s.start ?? '', (v) => ({ start: (v || undefined) as Cap | undefined }), 'a ponta inicial'),
  strokeChoice('style.end', 'Fim', ArrowStepInRightRegular, CAP_OPTIONS, (s) => s.end ?? '', (v) => ({ end: (v || undefined) as Cap | undefined }), 'a ponta final'),
];

/** Encaixe de objeto (5.10): liga e desliga; gravado com as opções internas. */
function snapCommand(kind: SnapKind, label: string, icon: Command['icon']): Command {
  return {
    id: `snap.${kind}`,
    label,
    kind: 'view',
    icon,
    checked: (app) => app.display.state.snaps[kind],
    run: (app) => app.display.update({ snaps: { ...app.display.state.snaps, [kind]: !app.display.state.snaps[kind] } }),
  };
}

export const snapCommands: Command[] = [
  snapCommand('end', 'Extremidade', SquareRegular),
  snapCommand('middle', 'Ponto médio de linha', TriangleRegular),
  snapCommand('intersection', 'Interseção', DismissRegular),
  snapCommand('center', 'Centro', CircleSmallRegular),
  snapCommand('grid', 'Grade', GridDotsRegular),
  snapCommand('connector', 'Conector', PlugConnectedRegular),
];
