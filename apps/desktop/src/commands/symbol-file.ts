/** Arquivo de símbolo avulso (19.1): inserir um e gravar a seleção como um. */
import { type CircuitObject, type ComponentObject } from '@sf/document';
import { graphicsShapes, readSymbolFile, SYMBOL_FILE_EXTENSION, SYMBOL_FILE_KEY, symbolFileObjects, symbolFileText } from '@sf/editor';
import { ShapesRegular, ShapeSubtractRegular } from '@fluentui/react-icons';
import type { App } from '../app/app.ts';
import type { Command } from '../app/commands.ts';
import { openAnyFile, saveAnyFile } from '../files/any.ts';

const FILTER = { name: 'Símbolo', extension: SYMBOL_FILE_EXTENSION };

const warn = (app: App, title: string, message: string) => app.dialog.set({ kind: 'confirm', title, message });

/** Componentes gráficos escolhidos, também os de dentro de grupos. */
function selectedGraphics(app: App): ComponentObject[] {
  const editor = app.editor;
  if (!editor) return [];
  const out: ComponentObject[] = [];
  const walk = (o: CircuitObject) => {
    if (o.kind === 'component' && o.graphic) out.push(o);
    else if (o.kind === 'group') o.children.forEach(walk);
  };
  for (const id of editor.state.selection) {
    const item = editor.itemOf(id);
    if (item) walk(item.object as CircuitObject);
  }
  return out;
}

export const symbolFileCommands: Command[] = [
  {
    id: 'insert.symbolFile',
    label: 'Arquivo de símbolo',
    kind: 'edit',
    icon: ShapesRegular,
    enabled: (app) => app.editor !== undefined,
    run: (app) => {
      void openAnyFile(FILTER).then((f) => {
        if (!f) return;
        const def = readSymbolFile(new TextDecoder().decode(f.bytes));
        if (typeof def === 'string') return warn(app, 'Arquivo de símbolo', `${f.name}: ${def}`);
        app.ui.update({ message: 'Clique onde fica o canto do símbolo.' });
        app.editor?.startClicks((at) => {
          app.editor?.setBlock(SYMBOL_FILE_KEY, { arquivo: f.name }, (id) => symbolFileObjects(def, { x: 0, y: 0 }, id), { at, label: 'Arquivo de símbolo' });
          return true;
        });
      });
    },
  },
  {
    id: 'file.exportSymbol',
    label: 'Salvar seleção como símbolo',
    kind: 'file',
    icon: ShapeSubtractRegular,
    enabled: (app) => (app.editor?.state.selection.size ?? 0) > 0,
    run: (app) => {
      const shapes = graphicsShapes(selectedGraphics(app));
      if (!shapes.length) return warn(app, 'Salvar como símbolo', 'Escolha elementos gráficos (linhas, retângulos, círculos, polilinhas, imagens) para o símbolo.');
      void saveAnyFile(new TextEncoder().encode(symbolFileText(shapes)), `simbolo${SYMBOL_FILE_EXTENSION}`, FILTER).then((ok) => ok && app.ui.update({ message: 'Símbolo gravado.' }));
    },
  },
];
