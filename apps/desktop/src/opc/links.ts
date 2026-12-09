/**
 * Ligações do cliente OPC UA (13.2, D162): cada componente guarda as suas
 * num atributo do usuário reservado (`@opc`, JSON), que a aba de atributos
 * não mostra e que viaja com o componente ao copiar. Ler: o valor do
 * servidor vai para a variável do simulador; escrever: o contrário. Em
 * ambos, `destino = fator · origem + deslocamento`, com os valores do
 * simulador em SI.
 */
import { getClass } from '@sf/catalog';
import type { CircuitObject } from '@sf/document';
import type { PageEditor } from '@sf/editor';

export const OPC_KEY = '@opc';

export interface OpcLink {
  /** Parâmetro ou grandeza calculada do componente. */
  variable: string;
  url: string;
  nodeId: string;
  direction: 'read' | 'write';
  factor: number;
  offset: number;
}

export interface PlacedLink extends OpcLink {
  page: number;
  ident: string;
}

const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

/** Lê o atributo; o que não for ligação válida fica de fora. */
export function parseLinks(text: string | undefined): OpcLink[] {
  if (!text) return [];
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return [];
  }
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((x: Partial<OpcLink> | null) => {
    if (!x || typeof x.variable !== 'string' || typeof x.url !== 'string' || typeof x.nodeId !== 'string' || !x.variable || !x.nodeId) return [];
    if (!/^opc\.tcp:\/\//.test(x.url)) return [];
    return [{ variable: x.variable, url: x.url, nodeId: x.nodeId, direction: x.direction === 'write' ? 'write' : 'read', factor: num(x.factor, 1), offset: num(x.offset, 0) } as OpcLink];
  });
}

/** Texto do atributo; vazio apaga. */
export const linksText = (list: readonly OpcLink[]): string => (list.length ? JSON.stringify(list.map(({ variable, url, nodeId, direction, factor, offset }) => ({ variable, url, nodeId, direction, factor, offset }))) : '');

export function linksOf(o: CircuitObject | undefined): OpcLink[] {
  const data = o && 'userData' in o ? o.userData : undefined;
  return parseLinks(data?.find((a) => a.name === OPC_KEY)?.value);
}

/** Ligações de todos os componentes das páginas. */
export function pageLinks(pages: readonly PageEditor[]): PlacedLink[] {
  return pages.flatMap((editor, page) => [...editor.state.scene.components].flatMap(([ident, item]) => linksOf(item.object).map((l) => ({ ...l, page, ident }))));
}

export interface LinkVariable {
  name: string;
  label: string;
  /** Aceita escrita na simulação: alvo de uma ligação de leitura. */
  writable: boolean;
  output: boolean;
}

/** Variáveis de um componente para as ligações: parâmetros de simulação e grandezas calculadas. */
export function linkVariables(classId: string | undefined): LinkVariable[] {
  const cls = classId ? getClass(classId) : undefined;
  if (!cls) return [];
  const params = cls.parameters.filter((p) => p.simParam && !p.editOnly && p.type !== 'String').map((p) => ({ name: p.ident, label: p.label || p.ident, writable: p.slider || p.externalInput, output: false }));
  const names = new Set(params.map((p) => p.name));
  const outputs = (cls.outputs ?? []).filter((q) => !names.has(q.ident)).map((q) => ({ name: q.ident, label: q.label || q.ident, writable: false, output: true }));
  return [...params, ...outputs];
}
