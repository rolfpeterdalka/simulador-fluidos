/**
 * Página Pastas das opções (4.8): a pasta em que cada diálogo de arquivo
 * começa. Vazia: a última usada (ou Documentos).
 */
import { FORMAT } from '@sf/document';

export type FolderKind = 'templates' | 'projects' | 'libraries' | 'frames' | 'profiles' | 'reports' | 'circuits' | 'presentations' | 'movies';

export type FolderSettings = Record<FolderKind, string>;

export const FOLDER_KINDS: readonly { kind: FolderKind; label: string; extensions: readonly string[] }[] = [
  { kind: 'templates', label: 'Modelos de projeto', extensions: [FORMAT.extensions.projectTemplate] },
  { kind: 'projects', label: 'Projetos', extensions: [FORMAT.extensions.project] },
  { kind: 'libraries', label: 'Bibliotecas', extensions: [FORMAT.extensions.library] },
  { kind: 'frames', label: 'Quadros de desenho', extensions: [FORMAT.extensions.frame] },
  { kind: 'profiles', label: 'Perfis', extensions: ['.sfdf'] },
  { kind: 'reports', label: 'Relatórios definidos pelo usuário', extensions: ['.sfdr'] },
  { kind: 'circuits', label: 'Circuitos', extensions: [FORMAT.extensions.page] },
  { kind: 'presentations', label: 'Apresentações', extensions: ['.sfds'] },
  { kind: 'movies', label: 'Filmes didáticos', extensions: ['.mp4', '.webm'] },
];

export const defaultFolders = (): FolderSettings => Object.fromEntries(FOLDER_KINDS.map((f) => [f.kind, ''])) as FolderSettings;

/** Pasta inicial por extensão (sem o ponto), para o processo principal. */
export function folderMap(s: FolderSettings): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of FOLDER_KINDS) if (s[f.kind]) for (const e of f.extensions) out[e.slice(1).toLowerCase()] = s[f.kind];
  return out;
}
