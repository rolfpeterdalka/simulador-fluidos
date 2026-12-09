/**
 * Marcadores predefinidos e atributos de página e de projeto nos textos
 * ligados (5.12). O editor recebe da interface o que não está na página
 * (arquivo, projeto, nó pai, total de páginas) e monta aqui o escopo com que
 * os textos ligados são resolvidos.
 */
import { type CircuitPage, type DrawingFrame, mergeAttributes, type NamedValue, pageAttributes, pageDescription, pageNumber } from '@sf/document';

/** Arquivo em que a página está gravada. */
export interface PageFile {
  /** Nome sem caminho. */
  name: string;
  /** Caminho completo. */
  path?: string;
  /** Última alteração. */
  modified?: Date;
}

/** O que a página não sabe de si: arquivo, projeto e lugar na árvore. */
export interface TextEnvironment {
  /** Separador de vários atributos numa linha de texto ligado (Aparência do projeto); sem ele, um por linha. */
  separator?: string;
  file?: PageFile;
  /** Descrição do nó pai na árvore do projeto. */
  parentDescription?: string;
  project?: {
    description: string;
    path?: string;
    attributes: readonly NamedValue[];
  };
  /** Atributos das pastas entre o projeto e a página, de fora para dentro. */
  folders?: readonly (readonly NamedValue[])[];
  /** Total de páginas do projeto; sem projeto, 1. */
  totalPages?: number;
  /** Quadro de desenho herdado de cima (pasta ou projeto, 6.2), para a página que herda. */
  frame?: DrawingFrame;
  /** Texto do alvo de cada interrupção e referência cruzada da página (6.4), pelo ident. */
  targets?: ReadonlyMap<string, string>;
  /** Tabela de traduções do projeto: chave com "~" → texto (D145). */
  translations?: ReadonlyMap<string, string>;
}

/** Marcadores da lista mínima de 5.12, com o nome mostrado no diálogo. */
export const MARKERS: readonly { name: string; label: string }[] = [
  { name: 'PageNumber', label: 'Número da página' },
  { name: 'PageDescription', label: 'Descrição da página' },
  { name: 'PageFileName', label: 'Nome do arquivo da página' },
  { name: 'PageFullFilePath', label: 'Caminho completo da página' },
  { name: 'PageFileDateTime', label: 'Data e hora da última alteração' },
  { name: 'PageFileDate', label: 'Data da última alteração' },
  { name: 'PageFileTime', label: 'Hora da última alteração' },
  { name: 'ParentDescription', label: 'Descrição do nó pai' },
  { name: 'ProjectDescription', label: 'Descrição do projeto' },
  { name: 'ProjectFullFilePath', label: 'Caminho completo do projeto' },
  { name: 'TotalPages', label: 'Total de páginas' },
];

const two = (n: number) => String(n).padStart(2, '0');
/** dd/mm/aaaa */
export const formatDate = (d: Date) => `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}`;
/** hh:mm */
export const formatTime = (d: Date) => `${two(d.getHours())}:${two(d.getMinutes())}`;

/** Valores dos marcadores para a página no ambiente dado. */
export function markerValues(page: CircuitPage, env: TextEnvironment = {}): Record<string, string> {
  const modified = env.file?.modified;
  return {
    PageNumber: pageNumber(page.properties),
    PageDescription: pageDescription(page.properties),
    PageFileName: env.file?.name ?? '',
    PageFullFilePath: env.file?.path ?? '',
    PageFileDateTime: modified ? `${formatDate(modified)} ${formatTime(modified)}` : '',
    PageFileDate: modified ? formatDate(modified) : '',
    PageFileTime: modified ? formatTime(modified) : '',
    ParentDescription: env.parentDescription ?? '',
    ProjectDescription: env.project?.description ?? '',
    ProjectFullFilePath: env.project?.path ?? '',
    TotalPages: String(env.totalPages ?? 1),
  };
}

/** O que um texto ligado pode mostrar além dos atributos do objeto ligado. */
export interface TextScope {
  markers: Readonly<Record<string, string>>;
  /** Atributos da página, com os herdados do projeto e das pastas. */
  page: ReadonlyMap<string, string>;
  project: ReadonlyMap<string, string>;
  separator?: string;
  /** Texto do alvo das interrupções e referências cruzadas (6.4). */
  targets?: ReadonlyMap<string, string>;
  translations?: ReadonlyMap<string, string>;
}

/** Atributos que a página herda (projeto e pastas), sem os dela. */
export function inheritedAttributes(env: TextEnvironment = {}): NamedValue[] {
  return mergeAttributes(env.project?.attributes ?? [], ...(env.folders ?? []));
}

export function textScope(page: CircuitPage, env: TextEnvironment = {}): TextScope {
  const own = pageAttributes(page.properties);
  const effective = mergeAttributes(inheritedAttributes(env), own);
  return {
    markers: markerValues(page, env),
    page: new Map(effective.map((a) => [a.name, a.value])),
    project: new Map((env.project?.attributes ?? []).map((a) => [a.name, a.value])),
    ...(env.separator ? { separator: env.separator } : {}),
    ...(env.targets ? { targets: env.targets } : {}),
    ...(env.translations ? { translations: env.translations } : {}),
  };
}

export const EMPTY_SCOPE: TextScope = { markers: {}, page: new Map(), project: new Map() };
