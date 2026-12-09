/**
 * Apresentações (7.4, D161): sequência de itens didáticos montada pelo
 * professor e gravada em arquivo próprio (`.sfds`, JSON com marca
 * `sf-apresentacao`, itens embutidos). Lê também a lista em texto de outro
 * programa (`.shw`: primeira linha número de ordem e título, depois um
 * caminho de item por linha), cujos itens o usuário localiza ao mostrar.
 */

export type PresentationItem =
  | { kind: 'circuit'; title: string; /** Página em base64. */ data: string }
  | { kind: 'description'; title: string; classId: string }
  | { kind: 'topic'; title: string; topic: string }
  | { kind: 'image'; title: string; /** URL de dados. */ data: string }
  | { kind: 'film'; title: string; data: string }
  | { kind: 'file'; title: string; path: string };

export interface Presentation {
  title: string;
  items: PresentationItem[];
}

export const PRESENTATION_EXTENSION = '.sfds';
const FORMAT = 'sf-apresentacao';

export const ITEM_LABEL: Record<PresentationItem['kind'], string> = {
  circuit: 'Circuito',
  description: 'Descrição de componente',
  topic: 'Tópico da ajuda',
  image: 'Ilustração',
  film: 'Filme',
  file: 'Arquivo a localizar',
};

export const emptyPresentation = (): Presentation => ({ title: 'Apresentação', items: [] });

export function presentationToFile(p: Presentation): Uint8Array {
  return new TextEncoder().encode(JSON.stringify({ format: FORMAT, version: 1, ...p }));
}

const str = (v: unknown): v is string => typeof v === 'string';

function readItem(v: unknown): PresentationItem | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const o = v as Record<string, unknown>;
  const title = str(o.title) ? o.title.slice(0, 200) : '';
  switch (o.kind) {
    case 'circuit':
      return str(o.data) ? { kind: 'circuit', title, data: o.data } : undefined;
    case 'description':
      return str(o.classId) ? { kind: 'description', title, classId: o.classId } : undefined;
    case 'topic':
      return str(o.topic) ? { kind: 'topic', title, topic: o.topic } : undefined;
    case 'image':
    case 'film':
      // Só imagens e vídeos embutidos: nada de endereços de fora.
      return str(o.data) && /^data:(image|video)\/[\w.+-]+;base64,/.test(o.data) ? { kind: o.kind, title, data: o.data } : undefined;
    case 'file':
      return str(o.path) ? { kind: 'file', title, path: o.path } : undefined;
    default:
      return undefined;
  }
}

/** Lê o arquivo próprio ou a lista em texto; `undefined` se não é nenhum dos dois. */
export function readPresentation(bytes: Uint8Array, name = ''): Presentation | undefined {
  const text = new TextDecoder().decode(bytes);
  if (/\.shw$/i.test(name)) return parseShw(text);
  try {
    const v = JSON.parse(text) as { format?: unknown; title?: unknown; items?: unknown };
    if (v.format !== FORMAT || !Array.isArray(v.items)) return undefined;
    return { title: str(v.title) ? v.title : 'Apresentação', items: v.items.map(readItem).filter((i): i is PresentationItem => i !== undefined) };
  } catch {
    return undefined;
  }
}

/** Lista em texto: "número título" e um caminho por linha. */
export function parseShw(text: string): Presentation | undefined {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const first = lines.shift();
  if (first === undefined) return undefined;
  const m = /^\d+\s*(.*)$/.exec(first);
  const title = (m ? m[1] : first)?.trim() || 'Apresentação';
  return { title, items: lines.map((path) => ({ kind: 'file' as const, path, title: path.split(/[\\/]/).pop() ?? path })) };
}

/** Item movido uma posição para cima (-1) ou para baixo (+1). */
export function moveItem<T>(list: readonly T[], i: number, by: -1 | 1): T[] {
  const j = i + by;
  if (i < 0 || j < 0 || i >= list.length || j >= list.length) return [...list];
  const out = [...list];
  [out[i], out[j]] = [out[j] as T, out[i] as T];
  return out;
}
