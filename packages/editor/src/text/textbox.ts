/**
 * Caixas de texto (5.11, 5.12). O conteúdo é um elemento `<text>` como o
 * dos símbolos (19.4): altura, fonte, alinhamentos, cor, moldura e largura
 * automática nos atributos, o texto (várias linhas) no conteúdo. Um texto
 * ligado (`is-link`, `link-refs`) tem em cada linha uma referência: "texto
 * fixo" entre aspas, um marcador (`%PageNumber`), um atributo da página
 * (`Page.nome`, com os herdados) ou do projeto (`Project.nome`), ou um
 * atributo do objeto ligado (`Designation`, `Description`, `Type` ou o nome
 * de um atributo do usuário). Modelo proposto (D92, D99).
 */
import { type CircuitObject, findObject, type TextBoxObject, type XmlElement, type XmlNode } from '@sf/document';
import { EMPTY_SCOPE, type TextScope } from './markers.ts';
import { parseMarkup, roughMeasure, runsWidth, type TextMeasure } from './markup.ts';

export type HAlign = 'left' | 'center' | 'right';
export type VAlign = 'top' | 'middle' | 'bottom';

export interface TextStyle {
  /** Altura da letra, em unidades de 0,25 mm. */
  height: number;
  font: string;
  halign: HAlign;
  valign: VAlign;
  /** #AARRGGBB; ausente usa a cor dos símbolos. */
  color?: string;
  frame: boolean;
  /** Largura que cabe no texto, ou a largura fixa do objeto. */
  autoWidth: boolean;
}

export const DEFAULT_TEXT_STYLE: TextStyle = { height: 12, font: 'Arial', halign: 'left', valign: 'top', frame: false, autoWidth: true };

/** Espaço entre linhas, em alturas de letra. */
export const LINE_SPACING = 1.25;
/** Margem interna da caixa, em unidades. */
export const TEXT_PADDING = 1;

const isEl = (n: XmlNode): n is XmlElement => (n as XmlElement).name !== undefined;

function textElement(tb: TextBoxObject): XmlElement | undefined {
  return tb.content.find((n): n is XmlElement => isEl(n) && n.name === 'text');
}

function attrOf(e: XmlElement | undefined, name: string): string | undefined {
  return e?.attrs.find(([k]) => k === name)?.[1];
}

export function readText(tb: TextBoxObject): { text: string; style: TextStyle } {
  const e = textElement(tb);
  const d = DEFAULT_TEXT_STYLE;
  const text = e ? e.children.map((n) => ('text' in n ? n.text : '')).join('') : '';
  const height = Number(attrOf(e, 'height'));
  const color = attrOf(e, 'color');
  return {
    text,
    style: {
      height: height > 0 ? height : d.height,
      font: attrOf(e, 'font') ?? d.font,
      halign: (attrOf(e, 'halign') as HAlign | undefined) ?? d.halign,
      valign: (attrOf(e, 'valign') as VAlign | undefined) ?? d.valign,
      ...(color ? { color } : {}),
      frame: attrOf(e, 'frame') === 'true',
      autoWidth: attrOf(e, 'auto-width') !== 'false',
    },
  };
}

/** Conteúdo da caixa para o texto e o estilo dados. */
export function textContent(text: string, style: TextStyle): XmlNode[] {
  const attrs: [string, string][] = [
    ['height', String(style.height)],
    ['font', style.font],
    ['halign', style.halign],
    ['valign', style.valign],
  ];
  if (style.color) attrs.push(['color', style.color]);
  if (style.frame) attrs.push(['frame', 'true']);
  if (!style.autoWidth) attrs.push(['auto-width', 'false']);
  return [{ name: 'text', attrs, children: text ? [{ text }] : [] }];
}

/** Tamanho que o texto ocupa (largura automática), em unidades. */
export function textSize(text: string, style: TextStyle, measure: TextMeasure = roughMeasure): { width: number; height: number } {
  const lines = text.split('\n');
  const w = Math.max(0, ...lines.map((l) => runsWidth(parseMarkup(l), style.height, style.font, measure)));
  const h = style.height * (1 + LINE_SPACING * (lines.length - 1));
  return { width: w + 2 * TEXT_PADDING, height: h + 2 * TEXT_PADDING };
}

/** Atributos próprios dos objetos que um texto ligado pode mostrar, com o nome do diálogo. */
export const OBJECT_ATTRIBUTES: readonly { name: string; label: string }[] = [
  { name: 'Designation', label: 'Identificação' },
  { name: 'Description', label: 'Descrição' },
  { name: 'Type', label: 'Tipo' },
];

/** Prefixos das referências a atributos da página e do projeto. */
export const PAGE_REF = 'Page.';
export const PROJECT_REF = 'Project.';

/** Atributos que um texto ligado mostra de um componente (5.12). */
export function attributeOf(o: CircuitObject | undefined, name: string): string {
  if (!o || (o.kind !== 'component' && o.kind !== 'line' && !(o.kind === 'group' && o.macro))) return '';
  switch (name) {
    case 'Designation':
      return o.dki?.designation?.value ?? '';
    case 'Description':
      return o.dki?.description ?? '';
    case 'Type':
      return o.classificationType ?? '';
    default:
      return (o.userData ?? []).find((a) => a.name === name)?.value ?? '';
  }
}

/** Atributo do texto que mostra a posição do alvo de uma interrupção ou referência cruzada (6.4). */
export const XREF_TARGET = 'CrossReferenceTarget';
/** Atributo do texto da imagem de contatos de uma bobina (6.6): vem do mapa dos alvos, chave ident + `#contatos`. */
export const CONTACT_IMAGE = 'ContactImage';
/** Atributo do texto que mostra o rótulo de uma referência cruzada (6.4). */
export const XREF_LABEL = 'CrossReferenceLabel';

/** Valor de uma referência (uma linha de um texto ligado). */
export function resolveReference(ref: string, target: CircuitObject | undefined, scope: TextScope = EMPTY_SCOPE): string {
  const l = ref.trim();
  if (l.length >= 2 && l.startsWith('"') && l.endsWith('"')) return l.slice(1, -1);
  if (l.startsWith('%')) return scope.markers[l.slice(1)] ?? '';
  if (l.startsWith(PAGE_REF)) return scope.page.get(l.slice(PAGE_REF.length)) ?? '';
  if (l.startsWith(PROJECT_REF)) return scope.project.get(l.slice(PROJECT_REF.length)) ?? '';
  if (l === XREF_TARGET) return target && 'ident' in target && target.ident ? (scope.targets?.get(target.ident) ?? '') : '';
  if (l.startsWith('ReportColumn:')) return target && 'ident' in target && target.ident ? (scope.targets?.get(`${target.ident}#relatorio:${l.slice(13)}`) ?? '') : '';
  if (l === CONTACT_IMAGE) return target && 'ident' in target && target.ident ? (scope.targets?.get(`${target.ident}#contatos`) ?? '') : '';
  if (l === XREF_LABEL) return target?.kind === 'group' ? (target.crossRef?.label ?? '') : '';
  return attributeOf(target, l);
}

/** Texto que um texto ligado mostra: cada linha é "literal", %Marcador, atributo da página, do projeto ou do objeto. */
export function resolveLinked(text: string, target: CircuitObject | undefined, scope: TextScope = EMPTY_SCOPE): string {
  return text
    .split('\n')
    .map((line) => (scope.separator && line.includes(scope.separator) ? line.split(scope.separator).map((part) => resolveReference(part.trim(), target, scope)).join(scope.separator) : resolveReference(line, target, scope)))
    .join('\n');
}

/**
 * Linhas com prefixo "~" são chaves de tradução (19.x): mostram o texto da
 * tabela do projeto; sem tradução, a chave sem o "~". O arquivo grava a chave.
 */
export function translated(text: string, table?: ReadonlyMap<string, string>): string {
  if (!text.includes('~')) return text;
  return text
    .split('\n')
    .map((line) => {
      const key = line.trim();
      return key.startsWith('~') && key.length > 1 ? (table?.get(key) ?? key.slice(1)) : line;
    })
    .join('\n');
}

/** Texto exibido pela caixa: o próprio, ou o resolvido se for ligado. */
export function displayedText(tb: TextBoxObject, objects: readonly CircuitObject[], scope?: TextScope): string {
  const { text } = readText(tb);
  if (!tb.isLink) return text;
  const ref = tb.linkRefs?.split(/[\s,]+/)[0];
  return resolveLinked(text, ref ? findObject(objects, ref) : undefined, scope);
}

/** Objetos ligados ao texto. */
export function linkTargets(tb: TextBoxObject): string[] {
  return tb.isLink && tb.linkRefs ? tb.linkRefs.split(/[\s,]+/).filter(Boolean) : [];
}


/** Estilo do texto que exibe a identificação de um componente (5.12). */
export const DESIGNATION_STYLE: TextStyle = { ...DEFAULT_TEXT_STYLE, height: 10 };

/** Caixa de texto nova; com `link`, um texto ligado ao objeto (5.12), medido pelo texto exibido `shown`. */
export function createTextBox(
  ident: string,
  x1: number,
  y1: number,
  text: string,
  opts: { style?: TextStyle; link?: string; shown?: string; measure?: TextMeasure } = {},
): TextBoxObject {
  const style = opts.style ?? DEFAULT_TEXT_STYLE;
  const size = textSize(opts.shown ?? text, style, opts.measure);
  return {
    kind: 'text-box',
    ident,
    x1,
    y1,
    width: size.width,
    height: size.height,
    ...(opts.link ? { isLink: true, linkRefs: opts.link } : {}),
    content: textContent(text, style),
    extra: [],
  };
}
