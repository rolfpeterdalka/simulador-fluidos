/**
 * Réguas de bornes e cabos do projeto (6.6, D143): não são objetos visíveis;
 * ficam nas propriedades da raiz do projeto, em `<terminal-strips>` e
 * `<cables>`. Os bornes e os símbolos de cabo apontam para eles pelo nome.
 */
import type { XmlElement } from '@sf/document';

export interface TerminalStrip {
  name: string;
  /** Número de bornes da régua; 0: sem limite (verificação 15). */
  count: number;
  description: string;
}

export interface ProjectCable {
  name: string;
  /** Número de fios (verificação 16). */
  wires: number;
  description: string;
  partNumber: string;
}

const attr = (e: XmlElement, k: string) => e.attrs.find(([n]) => n === k)?.[1];
const isEl = (n: unknown): n is XmlElement => typeof n === 'object' && n !== null && 'name' in n;
const count = (v: string | undefined) => Math.max(0, Math.round(Number(v ?? 0)) || 0);

function section(props: readonly XmlElement[], name: string, item: string): XmlElement[] {
  return props.find((e) => e.name === name)?.children.filter((c): c is XmlElement => isEl(c) && c.name === item) ?? [];
}

function replace(props: readonly XmlElement[], name: string, children: XmlElement[]): XmlElement[] {
  const rest = props.filter((e) => e.name !== name);
  return children.length ? [...rest, { name, attrs: [], children }] : rest;
}

export const readStrips = (props: readonly XmlElement[]): TerminalStrip[] =>
  section(props, 'terminal-strips', 'strip').map((e) => ({ name: attr(e, 'name') ?? '', count: count(attr(e, 'count')), description: attr(e, 'description') ?? '' }));

export const withStrips = (props: readonly XmlElement[], strips: readonly TerminalStrip[]): XmlElement[] =>
  replace(
    props,
    'terminal-strips',
    strips.map((s) => ({ name: 'strip', attrs: [['name', s.name], ...(s.count ? [['count', String(s.count)] as [string, string]] : []), ...(s.description ? [['description', s.description] as [string, string]] : [])], children: [] })),
  );

export const readCables = (props: readonly XmlElement[]): ProjectCable[] =>
  section(props, 'cables', 'cable').map((e) => ({ name: attr(e, 'name') ?? '', wires: count(attr(e, 'wires')), description: attr(e, 'description') ?? '', partNumber: attr(e, 'part-number') ?? '' }));

export const withCables = (props: readonly XmlElement[], cables: readonly ProjectCable[]): XmlElement[] =>
  replace(
    props,
    'cables',
    cables.map((c) => ({
      name: 'cable',
      attrs: [
        ['name', c.name],
        ['wires', String(c.wires)],
        ...(c.description ? [['description', c.description] as [string, string]] : []),
        ...(c.partNumber ? [['part-number', c.partNumber] as [string, string]] : []),
      ],
      children: [],
    })),
  );

/** Entrada da tabela de traduções (19.x, D145): chave com "~" e o texto exibido. */
export interface Translation {
  key: string;
  text: string;
}

export const readTranslations = (props: readonly XmlElement[]): Translation[] =>
  section(props, 'translations', 'entry').map((e) => ({ key: attr(e, 'key') ?? '', text: attr(e, 'text') ?? '' }));

export const withTranslations = (props: readonly XmlElement[], list: readonly Translation[]): XmlElement[] =>
  replace(
    props,
    'translations',
    list.map((t) => ({ name: 'entry', attrs: [['key', t.key], ['text', t.text]], children: [] })),
  );
