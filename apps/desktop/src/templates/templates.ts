/**
 * Gerenciador de modelos (7.3, D155): modelos de projeto, página, quadro,
 * relatório e tabela numa árvore de pastas. As pastas pessoais (criar,
 * renomear, mover, remover) guardam os modelos no armazenamento do
 * programa; as pastas do disco (desktop) são apontadas pelo usuário e lidas
 * a cada visita, só os arquivos da extensão do tipo.
 */
import { FORMAT } from '@sf/document';
import { normalizeTable, type ReportModel, type TableModel } from '@sf/editor';
import { Store } from '../app/store.ts';

export type TemplateKind = 'project' | 'page' | 'frame' | 'report' | 'table' | 'exercise';

export const TEMPLATE_KINDS: readonly { kind: TemplateKind; label: string; extension: string }[] = [
  { kind: 'project', label: 'Projetos', extension: FORMAT.extensions.projectTemplate },
  { kind: 'page', label: 'Páginas', extension: FORMAT.extensions.page },
  { kind: 'frame', label: 'Quadros', extension: FORMAT.extensions.frame },
  { kind: 'report', label: 'Relatórios', extension: '.sfdr' },
  { kind: 'table', label: 'Tabelas', extension: '.sfdg' },
  /** Circuitos de exercício do professor (7.4): páginas comuns. */
  { kind: 'exercise', label: 'Exercícios', extension: FORMAT.extensions.page },
];

export const extensionOf = (kind: TemplateKind): string => TEMPLATE_KINDS.find((k) => k.kind === kind)?.extension ?? '';

export interface TemplateFolder {
  id: string;
  name: string;
  /** Pasta de cima; sem ela, na raiz. */
  parent?: string;
  /** Pasta do disco apontada (desktop): os modelos vêm dela. */
  disk?: string;
}

export interface StoredTemplate {
  id: string;
  folder: string;
  kind: TemplateKind;
  name: string;
  /** Bytes do arquivo do modelo, em base64. */
  data: string;
}

export interface TemplatesState {
  folders: TemplateFolder[];
  items: StoredTemplate[];
}

/** Um modelo listado: guardado no programa ou arquivo de uma pasta do disco. */
export interface TemplateEntry {
  id: string;
  name: string;
  kind: TemplateKind;
  folder: string;
  /** Caminho no disco (pastas apontadas). */
  path?: string;
  stored?: StoredTemplate;
}

export const PERSONAL = 'pessoal';
const KEY = 'sfd.templates.v1';
/** Limite do armazenamento pessoal (o do navegador é de uns 5 MB). */
const MAX_STORED = 3_500_000;

const REPORT_FORMAT = 'sf-modelo-relatorio';
const TABLE_FORMAT = 'sf-modelo-tabela';

export function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function fromBase64(text: string): Uint8Array {
  const s = atob(text);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/** Arquivo de modelo de relatório ou tabela: JSON com marca de formato. */
export function blockTemplateBytes(kind: 'report' | 'table', model: ReportModel | TableModel): Uint8Array {
  return new TextEncoder().encode(JSON.stringify({ format: kind === 'report' ? REPORT_FORMAT : TABLE_FORMAT, version: 1, model }, null, 1));
}

export function readReportTemplate(bytes: Uint8Array): ReportModel | undefined {
  const v = parse(bytes, REPORT_FORMAT) as Partial<ReportModel> | undefined;
  return v && typeof v.objects === 'string' && Array.isArray(v.columns) && Array.isArray(v.filters) ? (v as ReportModel) : undefined;
}

export function readTableTemplate(bytes: Uint8Array): TableModel | undefined {
  const v = parse(bytes, TABLE_FORMAT) as Partial<TableModel> | undefined;
  return v && Array.isArray(v.cells) && Array.isArray(v.cols) && Array.isArray(v.rows) ? normalizeTable(v as TableModel) : undefined;
}

function parse(bytes: Uint8Array, format: string): unknown {
  try {
    const v = JSON.parse(new TextDecoder().decode(bytes)) as { format?: unknown; model?: unknown };
    return v.format === format && v.model && typeof v.model === 'object' ? v.model : undefined;
  } catch {
    return undefined;
  }
}

function initial(): TemplatesState {
  return { folders: [{ id: PERSONAL, name: 'Modelos pessoais' }], items: [] };
}

function load(): TemplatesState {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY);
    if (!raw) return initial();
    const v = JSON.parse(raw) as Partial<TemplatesState>;
    const folders = (Array.isArray(v.folders) ? v.folders : []).filter((f): f is TemplateFolder => !!f && typeof f.id === 'string' && typeof f.name === 'string');
    if (!folders.some((f) => f.id === PERSONAL)) folders.unshift(initial().folders[0] as TemplateFolder);
    const ids = new Set(folders.map((f) => f.id));
    const kinds = new Set(TEMPLATE_KINDS.map((k) => k.kind));
    const items = (Array.isArray(v.items) ? v.items : []).filter((i): i is StoredTemplate => !!i && typeof i.id === 'string' && ids.has(i.folder) && kinds.has(i.kind) && typeof i.name === 'string' && typeof i.data === 'string');
    return { folders, items };
  } catch {
    return initial();
  }
}

export class TemplatesController {
  readonly state = new Store<TemplatesState>(load());
  #seq = 0;

  #id(prefix: string): string {
    return `${prefix}${Date.now().toString(36)}${(this.#seq++).toString(36)}`;
  }

  /** Grava; devolve a mensagem de erro se não coube. */
  #commit(next: TemplatesState): string | undefined {
    const text = JSON.stringify(next);
    if (text.length > MAX_STORED) return 'O armazenamento de modelos pessoais está cheio. Aponte uma pasta do disco para os modelos grandes.';
    try {
      localStorage.setItem(KEY, text);
    } catch {
      return 'Não foi possível gravar os modelos pessoais.';
    }
    this.state.set(next);
    return undefined;
  }

  folder(id: string): TemplateFolder | undefined {
    return this.state.state.folders.find((f) => f.id === id);
  }

  children(parent: string | undefined): TemplateFolder[] {
    return this.state.state.folders.filter((f) => f.parent === parent && f.id !== parent);
  }

  /** Pastas de disco apontadas, para lembrar no processo principal. */
  diskFolders(): string[] {
    return this.state.state.folders.flatMap((f) => (f.disk ? [f.disk] : []));
  }

  /** `a` está dentro de `b` (ou é `b`)? */
  within(a: string, b: string): boolean {
    for (let f = this.folder(a); f; f = f.parent ? this.folder(f.parent) : undefined) if (f.id === b) return true;
    return false;
  }

  addFolder(parent: string | undefined, name: string, disk?: string): string | { error: string } {
    const id = this.#id('p');
    const f: TemplateFolder = { id, name: name.trim() || 'Nova pasta', ...(parent ? { parent } : {}), ...(disk ? { disk } : {}) };
    const err = this.#commit({ ...this.state.state, folders: [...this.state.state.folders, f] });
    return err ? { error: err } : id;
  }

  renameFolder(id: string, name: string): void {
    const n = name.trim();
    if (!n) return;
    this.#commit({ ...this.state.state, folders: this.state.state.folders.map((f) => (f.id === id ? { ...f, name: n } : f)) });
  }

  /** Move a pasta para dentro de outra (ou para a raiz); não para dentro dela mesma. */
  moveFolder(id: string, parent: string | undefined): boolean {
    if (id === PERSONAL || (parent && this.within(parent, id))) return false;
    const folders = this.state.state.folders.map((f) => {
      if (f.id !== id) return f;
      const { parent: _old, ...rest } = f;
      return parent ? { ...rest, parent } : rest;
    });
    return !this.#commit({ ...this.state.state, folders });
  }

  /** Remove a pasta, as de dentro e os modelos guardados nelas (as do disco ficam no disco). */
  removeFolder(id: string): void {
    if (id === PERSONAL) return;
    const gone = new Set(this.state.state.folders.filter((f) => this.within(f.id, id)).map((f) => f.id));
    this.#commit({ folders: this.state.state.folders.filter((f) => !gone.has(f.id)), items: this.state.state.items.filter((i) => !gone.has(i.folder)) });
  }

  stored(folder: string, kind: TemplateKind): TemplateEntry[] {
    return this.state.state.items
      .filter((i) => i.folder === folder && i.kind === kind)
      .map((i) => ({ id: i.id, name: i.name, kind: i.kind, folder: i.folder, stored: i }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt'));
  }

  addTemplate(folder: string, kind: TemplateKind, name: string, bytes: Uint8Array): string | undefined {
    const item: StoredTemplate = { id: this.#id('m'), folder, kind, name: name.trim() || 'Modelo', data: toBase64(bytes) };
    return this.#commit({ ...this.state.state, items: [...this.state.state.items, item] });
  }

  renameTemplate(id: string, name: string): void {
    const n = name.trim();
    if (n) this.#commit({ ...this.state.state, items: this.state.state.items.map((i) => (i.id === id ? { ...i, name: n } : i)) });
  }

  moveTemplate(id: string, folder: string): void {
    if (this.folder(folder)?.disk) return;
    this.#commit({ ...this.state.state, items: this.state.state.items.map((i) => (i.id === id ? { ...i, folder } : i)) });
  }

  removeTemplate(id: string): void {
    this.#commit({ ...this.state.state, items: this.state.state.items.filter((i) => i.id !== id) });
  }

  /** Volta ao estado de fábrica (Restaurar configurações padrão). */
  resetAll(): void {
    this.#commit(initial());
  }
}
