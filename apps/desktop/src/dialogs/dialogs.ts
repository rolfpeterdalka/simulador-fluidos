/**
 * Diálogos do aplicativo: um de cada vez, pedido no store `app.dialog` e
 * desenhado pelo `DialogHost`. Enquanto há um aberto, os atalhos param.
 */
import type { TreeFolder, TreeItem } from '@sf/document';
import { CONTACT_IMAGE, linkTargets, type PageEditor, type Point, readFunctionDiagram, readReport, readTable, readText, type ReportModel, type TableModel } from '@sf/editor';
import type { App } from '../app/app.ts';

/** Abas que um comando abre direto nas propriedades da página (6.1). */
export type PageTab = 'frame' | 'size';

export type DialogRequest =
  /** Propriedades de componentes e macros (`idents`), com textos e elementos gráficos na edição múltipla. */
  | { kind: 'component'; editor: PageEditor; idents: readonly string[]; texts?: readonly string[]; graphics?: readonly string[] }
  /** Diálogo do conector (5.6): componente e chave do conector na cena. */
  | { kind: 'connector'; editor: PageEditor; ident: string; key: string }
  /** Rótulo de ligação de um conector lógico (3.5, 10.6). */
  | { kind: 'link-label'; editor: PageEditor; ident: string; key: string }
  /** Propriedades de um elemento gráfico (5.11). */
  | { kind: 'graphic'; editor: PageEditor; ident: string }
  /** Texto (5.11, 5.12); `fresh`: a caixa acabou de ser posta e Cancelar a retira. */
  | { kind: 'text'; editor: PageEditor; ident: string; fresh: boolean }
  /** Propriedades de uma linha (5.5). */
  | { kind: 'line'; editor: PageEditor; ident: string }
  /** Propriedades de um instrumento virtual (9.2). */
  | { kind: 'instrument'; editor: PageEditor; ident: string }
  /** Propriedades de um diagrama de estados (9.3). */
  | { kind: 'diagram'; editor: PageEditor; ident: string }
  /** Grandezas de um componente solto sobre o diagrama (9.3). */
  | { kind: 'diagram-traces'; editor: PageEditor; diagram: string; component: string }
  /** Propriedades da página ativa (5.12, 6.1). */
  | { kind: 'page'; editor: PageEditor; tab?: PageTab }
  /** Verificar desenho (5.14, F6) na página ativa; com `onContinue`, a verificação antes de simular (8.2): só os avisos físicos, com Continuar e Cancelar. */
  | { kind: 'check'; editor: PageEditor; onContinue?: () => void }
  | { kind: 'quantities' }
  /** Unidades de exibição (4.9). */
  | { kind: 'units' }
  /** Localizar símbolo (4.3, F3). */
  | { kind: 'find-symbol' }
  /** Pergunta de um texto (nomes na biblioteca, 4.3). */
  | { kind: 'prompt'; title: string; label: string; value: string; password?: boolean; onOk: (value: string) => void }
  /** Referência cruzada (6.4): edita a do grupo `ident`, ou cria a partir da seleção. */
  | { kind: 'cross-ref'; editor: PageEditor; ident?: string }
  /** Gerenciar referências do projeto (6.4). */
  | { kind: 'references'; editor: PageEditor }
  /** Ligação mecânica com só contatos selecionados (10.5): escolher o principal. */
  | { kind: 'mechanical-link'; editor: PageEditor; contacts: readonly string[] }
  /** Imagem de contatos de uma bobina (6.6). */
  | { kind: 'contact-image'; editor: PageEditor; coil: string }
  /** Importar DXF (6.11). */
  | { kind: 'dxf'; editor: PageEditor }
  /** Diagrama funcional (6.9): novo em `at` ou o do grupo `ident`. */
  | { kind: 'function-diagram'; editor: PageEditor; ident?: string; at?: Point }
  /** Relatório (6.8): novo em `at` ou o do grupo `ident`. */
  | { kind: 'report'; editor: PageEditor; ident?: string; at?: Point; model?: ReportModel }
  /** Tabela na página (6.7): nova em `at` ou a do grupo `ident`. */
  | { kind: 'table'; editor: PageEditor; ident?: string; at?: Point; model?: TableModel }
  /** Gerenciar modelos (7.3). */
  | { kind: 'templates' }
  /** Tabela de traduções do projeto (D145). */
  | { kind: 'translations'; editor: PageEditor }
  /** Gerenciar cabos do projeto (6.6). */
  | { kind: 'cables'; editor: PageEditor }
  /** Modo de vários bornes (6.6). */
  | { kind: 'insert-terminals'; editor: PageEditor }
  /** Gerenciar réguas de bornes (6.6). */
  | { kind: 'strips'; editor: PageEditor }
  /** Linhas de condução (6.5) ou de potencial (6.6). */
  | { kind: 'conduction'; editor: PageEditor; potential: boolean }
  /** Inserir interrupção ou potencial em série (6.4). */
  | { kind: 'insert-interruption'; editor: PageEditor }
  /** Gerenciar as configurações de falha da página (11.2). */
  | { kind: 'failures'; editor: PageEditor }
  /** Senha antes de uma ação; `check` confere a digitada. */
  | { kind: 'password'; title: string; check: (password: string) => Promise<boolean>; onOk: () => void }
  /** Pergunta de sim ou não; sem `onYes`, só um aviso; com `onNo`, também Cancelar. */
  /** Perfis (7.2): a lista (ou só os da inicialização automática), criar ou editar um. */
  | { kind: 'profiles'; only?: string[] }
  | { kind: 'profile-choice'; ids: string[] }
  | { kind: 'profile'; mode: 'new' | 'edit'; id?: string }
  /** Sobre (7.5). */
  | { kind: 'about' }
  /** Variáveis OPC (13.2): ligações do cliente OPC UA. */
  | { kind: 'opc-links' }
  /** Circuitos de exercício (7.4). */
  | { kind: 'exercises' }
  /** Apresentação (7.4): editar e mostrar. */
  | { kind: 'presentation' }
  /** Tecnologias ativas (1.4); `startup`, a pergunta da partida. */
  | { kind: 'technologies'; startup?: boolean }
  /** Personalizar a faixa de opções (4.2). */
  | { kind: 'ribbon' }
  | { kind: 'confirm'; title: string; message: string; yes?: string; onYes?: () => void; no?: string; onNo?: () => void }
  /** Opções (4.8). */
  | { kind: 'options' }
  /** Propriedades do projeto ou de uma pasta (4.4, 6.1). */
  | { kind: 'node'; folder: TreeFolder; tab?: 'frame' }
  /** Filtro de seleção (5.10): tipos de objeto, antes ou depois de selecionar. */
  | { kind: 'selection-filter' }
  /** Camadas de desenho (5.10) da página ou do nó do projeto. */
  | { kind: 'layers'; editor: PageEditor }
  | { kind: 'layers'; folder: TreeFolder }
  /** Renumerar páginas a partir do nó (4.4). */
  | { kind: 'renumber'; folder: TreeFolder }
  /** Renomear o nó da árvore do projeto. */
  | { kind: 'rename'; item: TreeItem }
  /** Exportar página (6.11). */
  | { kind: 'export'; editor: PageEditor }
  /** Imprimir (6.10). */
  | { kind: 'print'; editor: PageEditor }
  /** Atribuições do controle de jogo (8.5); `preset`: variáveis do componente clicado. */
  | { kind: 'gamepad'; editor?: PageEditor; preset?: readonly string[] };

/** Componentes selecionados (também os de dentro de grupos selecionados). */
export function selectedComponents(editor: PageEditor): string[] {
  const { scene, selection } = editor.state;
  const out: string[] = [];
  const visit = (id: string) => {
    const item = scene.byIdent.get(id) ?? scene.components.get(id);
    // O objeto macro conta como um componente; os de dentro não se editam (5.9).
    if ((item?.kind === 'component' && !item.graphic) || (item?.kind === 'group' && item.object.macro)) out.push(id);
    else if (item?.kind === 'group') for (const c of item.children) visit(c.ident);
  };
  for (const id of selection) visit(id);
  return out;
}

/** Caixas de texto selecionadas (também as de dentro de grupos que não são macros). */
export function selectedTexts(editor: PageEditor): string[] {
  const { scene, selection } = editor.state;
  const out: string[] = [];
  const visit = (id: string) => {
    const item = scene.byIdent.get(id) ?? editor.itemOf(id);
    if (item?.kind === 'text') out.push(id);
    else if (item?.kind === 'group' && !item.object.macro) for (const c of item.children) visit(c.ident);
  };
  for (const id of selection) visit(id);
  return out;
}

/**
 * Propriedades dos objetos dados, ou dos selecionados: um texto, um
 * elemento gráfico ou uma linha sozinhos abrem o diálogo deles (5.11, 5.5); componentes e
 * objetos macro, o de componentes (5.12); vários objetos de tipos
 * diferentes, o de componentes com uma aba por tipo (edição múltipla).
 */
export function openProperties(app: App, idents?: readonly string[]): boolean {
  const editor = app.editor;
  if (!editor) return false;
  const only = idents?.length === 1 ? idents[0] : editor.state.selection.size === 1 && !idents ? [...editor.state.selection][0] : undefined;
  const item = only ? editor.itemOf(only) : undefined;
  if (only && editor.lineItem(only)) {
    app.dialog.set({ kind: 'line', editor, ident: only });
    return true;
  }
  if (only && editor.instrumentItem(only)) {
    app.dialog.set({ kind: 'instrument', editor, ident: only });
    return true;
  }
  if (only && editor.diagramItem(only)) {
    app.dialog.set({ kind: 'diagram', editor, ident: only });
    return true;
  }
  if (item?.kind === 'text' && item.object.isLink && readText(item.object).text === CONTACT_IMAGE && linkTargets(item.object)[0]) {
    app.dialog.set({ kind: 'contact-image', editor, coil: linkTargets(item.object)[0] as string });
    return true;
  }
  if (item?.kind === 'text') {
    app.dialog.set({ kind: 'text', editor, ident: item.ident, fresh: false });
    return true;
  }
  if (item?.kind === 'component' && item.graphic) {
    app.dialog.set({ kind: 'graphic', editor, ident: item.ident });
    return true;
  }
  if (item?.kind === 'group' && readFunctionDiagram(item.object)) {
    app.dialog.set({ kind: 'function-diagram', editor, ident: item.ident });
    return true;
  }
  if (item?.kind === 'group' && readReport(item.object)) {
    app.dialog.set({ kind: 'report', editor, ident: item.ident });
    return true;
  }
  if (item?.kind === 'group' && readTable(item.object)) {
    app.dialog.set({ kind: 'table', editor, ident: item.ident });
    return true;
  }
  if (item?.kind === 'group' && item.object.crossRef) {
    app.dialog.set({ kind: 'cross-ref', editor, ident: item.ident });
    return true;
  }
  const list = (idents ?? selectedComponents(editor)).filter((id) => {
    const i = editor.itemOf(id);
    return (i?.kind === 'component' && !i.graphic) || (i?.kind === 'group' && i.object.macro);
  });
  const texts = idents ? [] : selectedTexts(editor);
  const graphics = idents ? [] : editor.selectedGraphics();
  if (!list.length && !texts.length && !graphics.length) return false;
  if (!list.length && texts.length + graphics.length === 1) {
    const one = (texts[0] ?? graphics[0]) as string;
    app.dialog.set(texts.length ? { kind: 'text', editor, ident: one, fresh: false } : { kind: 'graphic', editor, ident: one });
    return true;
  }
  app.dialog.set({ kind: 'component', editor, idents: list, texts, graphics });
  return true;
}

/** Há algo selecionado com diálogo de propriedades. */
export function hasProperties(editor: PageEditor): boolean {
  const sel = [...editor.state.selection];
  if (sel.length === 1) {
    const item = editor.itemOf(sel[0] as string);
    if (item?.kind === 'text' || (item?.kind === 'component' && item.graphic) || editor.lineItem(sel[0] as string) || editor.instrumentItem(sel[0] as string) || editor.diagramItem(sel[0] as string))
      return true;
  }
  return selectedComponents(editor).length > 0 || selectedTexts(editor).length > 0 || editor.selectedGraphics().length > 0;
}
