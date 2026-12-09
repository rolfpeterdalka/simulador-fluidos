/**
 * Texto do alvo das interrupções e referências cruzadas (6.4, D143): a cada
 * mudança de página, de projeto ou das opções (Referências cruzadas), o
 * índice do projeto é refeito e cada editor recebe o texto dos alvos dos
 * objetos dele. Páginas avulsas só se referem a si mesmas.
 */
import { identOf, pageNumber, walkObjects } from '@sf/document';
import { readReport, reportColumnTexts, reportObjects, reportTable, CONTACT_KEY, type ContactRow, contactImages, contactImageText, type PageEditor, type ProjectCable, type TerminalStrip, partnersOf, positionValues, type RefEntry, referenceEntries, type RefSource, referenceTargets, type RefValues } from '@sf/editor';
import { crossRefText } from '../settings/cross-references.ts';
import type { Settings } from '../settings/settings.ts';

export interface ReferenceHost {
  /** Editores das páginas do projeto, na ordem da árvore. */
  projectEditors(): PageEditor[];
  /** Editores das páginas avulsas. */
  looseEditors(): Iterable<PageEditor>;
  settings(): Settings;
  /** Mostra a página do editor numa janela. */
  open(editor: PageEditor): void;
  /** Réguas e cabos do projeto (6.6). */
  strips(): readonly TerminalStrip[];
  cables(): readonly ProjectCable[];
  /** Tabela de traduções do projeto (D145). */
  translations(): ReadonlyMap<string, string>;
  /** O conector de rótulo da classe é a origem do sinal (bobina, 6.6)? */
  isMain(classId: string, connector: string): boolean;
}

/** Linha das listas de referências: a entrada, a página e a posição formatada. */
export interface RefRow extends RefEntry {
  pageNumber: string;
  position: string;
  /** Quantos pares tem (0: livre). */
  partners: number;
}

/** Objeto que uma referência unidirecional pode apontar. */
export interface TargetChoice {
  key: string;
  label: string;
}

export class ReferenceSync {
  readonly #host: ReferenceHost;
  #pending = false;

  constructor(host: ReferenceHost) {
    this.#host = host;
  }

  /** Acompanha um editor: página mudada, índice refeito. */
  track(editor: PageEditor): () => void {
    let page = editor.state.page;
    this.schedule();
    return editor.subscribe(() => {
      if (editor.state.page === page) return;
      page = editor.state.page;
      this.schedule();
    });
  }

  /** Refaz o índice depois do que estiver em curso (várias mudanças seguidas contam uma vez). */
  schedule(): void {
    if (this.#pending) return;
    this.#pending = true;
    queueMicrotask(() => {
      this.#pending = false;
      this.run();
    });
  }

  /** Páginas do grupo do editor (o projeto, ou só ela) e a posição dela: verificações do projeto inteiro. */
  projectOf(editor: PageEditor): { sources: RefSource[]; index: number; strips: readonly TerminalStrip[]; cables: readonly ProjectCable[] } {
    const project = this.#host.projectEditors();
    const inProject = project.includes(editor);
    const editors = inProject ? project : [editor];
    return { sources: editors.map(sourceOf), index: editors.indexOf(editor), strips: inProject ? this.#host.strips() : [], cables: inProject ? this.#host.cables() : [] };
  }

  /** Editores do grupo do editor (o projeto, ou só ele), na ordem das páginas. */
  editorsOf(editor: PageEditor): PageEditor[] {
    const project = this.#host.projectEditors();
    return project.includes(editor) ? project : [editor];
  }

  /** Interrupções e referências do grupo do editor, com página e posição formatada. */
  rows(editor: PageEditor): RefRow[] {
    const { sources } = this.projectOf(editor);
    const format = this.#format();
    const entries = referenceEntries(sources);
    return entries.map((e) => {
      const source = sources[e.page] as RefSource;
      return { ...e, pageNumber: pageNumber(source.page.properties), position: format(positionValues(source, e.at)), partners: partnersOf(e, entries).length };
    });
  }

  /** Componentes e macros com identificação no grupo do editor, para o alvo unidirecional. */
  targets(editor: PageEditor): TargetChoice[] {
    const out: TargetChoice[] = [];
    for (const s of this.projectOf(editor).sources) {
      const number = pageNumber(s.page.properties);
      for (const o of walkObjects(s.page.objects)) {
        const d = o.kind === 'component' || (o.kind === 'group' && o.macro) ? o.dki?.designation?.value : undefined;
        const id = identOf(o);
        if (d && id && !d.startsWith('?')) out.push({ key: `${s.fileId}:${id}`, label: `${d} (página ${number || '?'})` });
      }
    }
    return out.sort((a, b) => a.label.localeCompare(b.label, 'pt-BR', { numeric: true }));
  }

  /** Abre a página da entrada, seleciona o objeto e pisca a seleção (6.4, saltar para o alvo). */
  jump(origin: PageEditor, page: number, ident: string): void {
    const project = this.#host.projectEditors();
    const editors = project.includes(origin) ? project : [origin];
    const editor = editors[page];
    if (!editor) return;
    this.#host.open(editor);
    editor.reveal(ident);
    let n = 0;
    const blink = () => {
      editor.setSelection(n % 2 ? [ident] : []);
      if (++n < 6) setTimeout(blink, 180);
    };
    setTimeout(blink, 180);
  }

  /** Alvo de uma referência unidirecional ("fileId:ident"): página e ident no grupo do editor. */
  locate(origin: PageEditor, target: string): { page: number; ident: string } | undefined {
    const cut = target.indexOf(':');
    const page = this.projectOf(origin).sources.findIndex((s) => s.fileId === target.slice(0, cut));
    return page < 0 ? undefined : { page, ident: target.slice(cut + 1) };
  }

  /**
   * Interrupções ligadas à renomeada (6.6): as presas a ela pelas linhas da
   * página e as que ainda têm o nome antigo e o mesmo tipo no projeto.
   */
  linked(editor: PageEditor, ident: string, oldLabel: string, newLabel: string, type: string): { editor: PageEditor; ident: string }[] {
    const out = editor.connectedInterruptions(ident).map((id) => ({ editor, ident: id }));
    const project = this.#host.projectEditors();
    const editors = project.includes(editor) ? project : [editor];
    for (const r of this.rows(editor)) {
      if (r.kind !== 'interruption' || r.label !== oldLabel || r.type !== type) continue;
      const e = editors[r.page];
      if (e && !(e === editor && r.ident === ident) && !out.some((o) => o.editor === e && o.ident === r.ident)) out.push({ editor: e, ident: r.ident });
    }
    return out.filter((o) => o.editor.itemOf(o.ident)?.kind === 'component' && designationOf(o.editor, o.ident) !== newLabel);
  }

  #format(): (v: RefValues) => string {
    const s = this.#host.settings().crossRefs;
    return (v) => crossRefText(s, v);
  }

  run(): void {
    const format = this.#format();
    const isMain = (c: string, k: string) => this.#host.isMain(c, k);
    const editors = this.#host.projectEditors();
    const project = { strips: this.#host.strips(), cables: this.#host.cables() };
    apply(editors, format, isMain, project);
    const table = this.#host.translations();
    for (const e of editors) e.setTranslations(table);
    for (const e of this.#host.looseEditors()) apply([e], format, isMain, {});
  }

  /** Contatos da bobina (imagem de contatos, 6.6), com a página e a posição formatada. */
  contactRows(editor: PageEditor, coil: string): (ContactRow & { editor: PageEditor; pageNumber: string; position: string })[] {
    const editors = this.editorsOf(editor);
    const sources = editors.map(sourceOf);
    const index = editors.indexOf(editor);
    const rows = contactImages(sources, (c, k) => this.#host.isMain(c, k)).get(index)?.get(coil) ?? [];
    const format = this.#format();
    return rows.map((r) => ({ ...r, editor: editors[r.page] as PageEditor, pageNumber: pageNumber((sources[r.page] as RefSource).page.properties), position: contactImageText([r], sources, format).split(' ').pop() ?? '' }));
  }
}

const designationOf = (e: PageEditor, ident: string): string | undefined => {
  const i = e.itemOf(ident);
  return i?.kind === 'component' ? i.object.dki?.designation?.value : undefined;
};

const sourceOf = (e: PageEditor): RefSource => ({ fileId: e.state.page.fileId, page: e.state.page, divisions: e.divisions, scene: e.state.scene });

function apply(editors: readonly PageEditor[], format: (v: RefValues) => string, isMain: (classId: string, connector: string) => boolean, project: { strips?: readonly TerminalStrip[]; cables?: readonly ProjectCable[] }): void {
  if (!editors.length) return;
  const sources = editors.map(sourceOf);
  const targets = referenceTargets(sources, format);
  // Imagens de contatos (6.6): no mesmo mapa, chave ident + "#contatos".
  for (const [page, coils] of contactImages(sources, isMain)) {
    const map = targets.get(page);
    for (const [coil, rows] of coils) map?.set(`${coil}${CONTACT_KEY}`, contactImageText(rows, sources, format));
  }
  // Relatórios (6.8): o texto de cada coluna, refeito a cada mudança do projeto.
  sources.forEach((src, page) => {
    for (const o of walkObjects(src.page.objects)) {
      const model = o.kind === 'group' ? readReport(o) : undefined;
      if (!model) continue;
      const chosen = model.scope === 'page' ? [src] : model.scope === 'pages' ? sources.filter((s) => model.pages?.includes(s.fileId)) : sources;
      const texts = reportColumnTexts(model, reportTable(model, reportObjects(model.objects, chosen, project)));
      texts.forEach((t, k) => targets.get(page)?.set(`${(o as { ident: string }).ident}#relatorio:${k}`, t));
    }
  });
  editors.forEach((e, i) => e.setTargets(targets.get(i) ?? new Map()));
}
