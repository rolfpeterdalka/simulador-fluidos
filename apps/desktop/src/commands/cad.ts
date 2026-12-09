/**
 * CAD elétrico (6.4, 6.6): referências cruzadas, gerenciar referências do
 * projeto, interrupções ou potenciais em série, linhas de condução (6.5)
 * e de potencial.
 */
import { ArrowImportRegular, BranchForkRegular, DataHistogramRegular, DocumentTableRegular, TableAddRegular, TranslateRegular, TextBulletListSquareRegular, LinkDismissRegular, LinkMultipleRegular, DataLineRegular, LineDashesRegular, SlashForwardRegular, CircleLineRegular, LineHorizontal3Regular, LineRegular, LinkSquareRegular, PlugDisconnectedRegular, TextBulletListLtrRegular } from '@fluentui/react-icons';
import type { App } from '../app/app.ts';
import type { Command } from '../app/commands.ts';

const hasEditor = (app: App) => app.editor !== undefined;
const hasSelection = (app: App) => (app.editor?.state.selection.size ?? 0) > 0;

/** Ligação mecânica (10.5): com o principal selecionado (origem do rótulo mecânico), liga direto; senão, pergunta. */
function mechanicalLink(app: App): void {
  const editor = app.editor;
  if (!editor) return;
  const { scene, selection } = editor.state;
  const items = [...selection].flatMap((id) => {
    const c = scene.components.get(id);
    const k = c?.connectors.find((x) => x.type === 'electric-label' || x.type === 'mechanical-label');
    return c && k ? [{ c, k }] : [];
  });
  const origin = app.core.signalOut;
  const main = items.find(({ c, k }) => (c.object.objectRef && origin?.(c.object.objectRef, k.name)) || (!c.object.connectors.some((b) => b.labelLink) && items.some((o) => o.c !== c && o.c.object.connectors.some((b) => b.labelLink?.startsWith(`${c.ident}.`)))));
  const contacts = items.filter((i) => i !== main).map((i) => i.c.ident);
  if (main && contacts.length) editor.createMechanicalLink({ ident: main.c.ident, key: main.k.key }, contacts);
  else if (contacts.length) app.dialog.set({ kind: 'mechanical-link', editor, contacts });
}

/** Bobinas (principais de rótulo elétrico) da seleção, ou da página sem seleção (imagem de contatos, 6.6). */
function coilsOf(app: App): string[] {
  const editor = app.editor;
  if (!editor) return [];
  const { scene, selection } = editor.state;
  const isMain = (classId: string | undefined, name: string) => !!classId && (app.core.signalOut?.(classId, name) ?? false);
  const pool = selection.size ? [...selection].flatMap((id) => scene.components.get(id) ?? []) : [...scene.components.values()];
  return pool.filter((c) => !c.graphic && c.connectors.some((k) => k.type === 'electric-label' && isMain(c.object.objectRef, k.name))).map((c) => c.ident);
}

const hasMechanical = (app: App) => [...(app.editor?.state.selection ?? [])].some((id) => app.editor?.state.scene.components.get(id)?.connectors.some((k) => k.type === 'electric-label' || k.type === 'mechanical-label'));

export const cadCommands: Command[] = [
  {
    id: 'display.contactImages',
    label: 'Imagens de contatos',
    kind: 'edit',
    shortcut: 'Shift+I',
    icon: TextBulletListSquareRegular,
    enabled: (app) => coilsOf(app).length > 0,
    checked: (app) => {
      const coils = coilsOf(app);
      return coils.length > 0 && coils.every((c) => app.editor?.contactImageOf(c));
    },
    // Liga em todas as bobinas da seleção (ou da página) se faltar em alguma; senão, desliga.
    run: (app) => {
      const coils = coilsOf(app);
      app.editor?.setContactImages(coils, !coils.every((c) => app.editor?.contactImageOf(c)));
    },
  },
  {
    id: 'insert.mechanicalLink',
    label: 'Criar ligação mecânica',
    kind: 'edit',
    icon: LinkMultipleRegular,
    enabled: hasMechanical,
    run: mechanicalLink,
  },
  {
    id: 'insert.removeMechanicalLink',
    label: 'Ocultar ligação mecânica',
    kind: 'edit',
    icon: LinkDismissRegular,
    enabled: (app) => (app.editor?.state.selection.size ?? 0) > 0,
    run: (app) => void app.editor?.removeMechanicalLinks(app.editor.state.selection),
  },
  {
    id: 'insert.conductionLine',
    label: 'Linha de condução',
    kind: 'edit',
    icon: LineRegular,
    enabled: hasEditor,
    run: (app) => {
      const editor = app.editor;
      if (editor) app.dialog.set({ kind: 'conduction', editor, potential: false });
    },
  },
  {
    id: 'insert.potential',
    label: 'Linhas de potencial',
    kind: 'edit',
    icon: LineHorizontal3Regular,
    enabled: hasEditor,
    run: (app) => {
      const editor = app.editor;
      if (editor) app.dialog.set({ kind: 'conduction', editor, potential: true });
    },
  },
  {
    id: 'edit.crossReference',
    label: 'Criar referência cruzada',
    kind: 'edit',
    icon: LinkSquareRegular,
    enabled: hasSelection,
    run: (app) => {
      const editor = app.editor;
      if (editor) app.dialog.set({ kind: 'cross-ref', editor });
    },
  },
  {
    id: 'insert.terminals',
    label: 'Bornes',
    kind: 'edit',
    icon: CircleLineRegular,
    enabled: hasEditor,
    run: (app) => {
      const editor = app.editor;
      if (editor) app.dialog.set({ kind: 'insert-terminals', editor });
    },
  },
  {
    id: 'project.strips',
    label: 'Réguas de bornes',
    kind: 'view',
    icon: BranchForkRegular,
    enabled: hasEditor,
    run: (app) => {
      const editor = app.editor;
      if (editor) app.dialog.set({ kind: 'strips', editor });
    },
  },
  {
    id: 'insert.cable',
    label: 'Cabo',
    kind: 'edit',
    icon: SlashForwardRegular,
    enabled: hasEditor,
    // Dois cliques sobre as linhas; depois, as propriedades na aba Fios para escolher o cabo do projeto.
    run: (app) => app.editor?.startCable({ harness: 'false' }, undefined, (ident) => {
      const editor = app.editor;
      if (editor) app.dialog.set({ kind: 'component', editor, idents: [ident] });
    }),
  },
  {
    id: 'insert.harness',
    label: 'Chicote',
    kind: 'edit',
    icon: LineDashesRegular,
    enabled: hasEditor,
    run: (app) => app.editor?.startCable({ harness: 'true' }),
  },
  {
    id: 'insert.table',
    label: 'Tabela',
    kind: 'edit',
    icon: TableAddRegular,
    enabled: hasEditor,
    // Um clique na página dá o canto; o diálogo da planilha abre em seguida.
    run: (app) =>
      app.editor?.startClicks((at) => {
        const editor = app.editor;
        if (editor) app.dialog.set({ kind: 'table', editor, at });
        return true;
      }),
  },
  {
    id: 'insert.report',
    label: 'Relatório',
    kind: 'edit',
    icon: DocumentTableRegular,
    enabled: hasEditor,
    // Um clique dá o canto; o diálogo escolhe o modelo e as propriedades antes de inserir.
    run: (app) =>
      app.editor?.startClicks((at) => {
        const editor = app.editor;
        if (editor) app.dialog.set({ kind: 'report', editor, at });
        return true;
      }),
  },
  {
    id: 'insert.functionDiagram',
    label: 'Diagrama funcional',
    kind: 'edit',
    icon: DataHistogramRegular,
    enabled: hasEditor,
    run: (app) =>
      app.editor?.startClicks((at) => {
        const editor = app.editor;
        if (editor) app.dialog.set({ kind: 'function-diagram', editor, at });
        return true;
      }),
  },
  {
    id: 'file.importDxf',
    label: 'Importar DXF',
    kind: 'edit',
    icon: ArrowImportRegular,
    enabled: hasEditor,
    run: (app) => {
      const editor = app.editor;
      if (editor) app.dialog.set({ kind: 'dxf', editor });
    },
  },
  {
    id: 'project.translations',
    label: 'Traduções',
    kind: 'view',
    icon: TranslateRegular,
    enabled: hasEditor,
    run: (app) => {
      const editor = app.editor;
      if (editor) app.dialog.set({ kind: 'translations', editor });
    },
  },
  {
    id: 'project.cables',
    label: 'Cabos',
    kind: 'view',
    icon: DataLineRegular,
    enabled: hasEditor,
    run: (app) => {
      const editor = app.editor;
      if (editor) app.dialog.set({ kind: 'cables', editor });
    },
  },
  {
    id: 'project.references',
    label: 'Gerenciar referências',
    kind: 'view',
    icon: TextBulletListLtrRegular,
    enabled: hasEditor,
    run: (app) => {
      const editor = app.editor;
      if (editor) app.dialog.set({ kind: 'references', editor });
    },
  },
  {
    id: 'insert.interruption',
    label: 'Interrupção ou potencial',
    kind: 'edit',
    icon: PlugDisconnectedRegular,
    enabled: hasEditor,
    run: (app) => {
      const editor = app.editor;
      if (editor) app.dialog.set({ kind: 'insert-interruption', editor });
    },
  },
];
