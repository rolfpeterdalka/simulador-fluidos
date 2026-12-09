/**
 * Página Referências cruzadas das opções (4.8): o texto da referência é
 * formado por até seis componentes, cada um com prefixo, conteúdo e sufixo
 * (6.4).
 */

export type CrossRefContent = '' | 'pageNumber' | 'page' | 'column' | 'row' | 'targetConnector' | 'targetObject' | 'designation';

export interface CrossRefPart {
  prefix: string;
  content: CrossRefContent;
  suffix: string;
}

export type CrossRefSettings = Record<'c1' | 'c2' | 'c3' | 'c4' | 'c5' | 'c6', CrossRefPart>;

export const CROSS_REF_SLOTS = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'] as const;

export const CROSS_REF_CONTENTS: readonly { value: CrossRefContent; label: string; sample: string }[] = [
  { value: '', label: '(nenhum)', sample: '' },
  { value: 'pageNumber', label: 'Número da página', sample: '3' },
  { value: 'page', label: 'Página', sample: 'Comando' },
  { value: 'column', label: 'Coluna', sample: '4' },
  { value: 'row', label: 'Linha', sample: 'B' },
  { value: 'targetConnector', label: 'Conector alvo', sample: '13' },
  { value: 'targetObject', label: 'Objeto alvo', sample: 'K1' },
  { value: 'designation', label: 'Identificação', sample: '-K1' },
];

const part = (prefix: string, content: CrossRefContent, suffix: string): CrossRefPart => ({ prefix, content, suffix });

/** Padrão: "/3.4" (página e coluna). */
export const defaultCrossRefs = (): CrossRefSettings => ({
  c1: part('/', 'pageNumber', ''),
  c2: part('.', 'column', ''),
  c3: part('', '', ''),
  c4: part('', '', ''),
  c5: part('', '', ''),
  c6: part('', '', ''),
});

export type CrossRefValues = Partial<Record<Exclude<CrossRefContent, ''>, string>>;

/** Texto da referência com os valores dados; componentes sem valor ficam de fora. */
export function crossRefText(s: CrossRefSettings, values: CrossRefValues): string {
  return CROSS_REF_SLOTS.map((k) => s[k])
    .filter((p) => p.content && values[p.content])
    .map((p) => `${p.prefix}${values[p.content as Exclude<CrossRefContent, ''>]}${p.suffix}`)
    .join('');
}

/** Valores de exemplo da pré-visualização. */
export const CROSS_REF_SAMPLE: CrossRefValues = Object.fromEntries(CROSS_REF_CONTENTS.filter((c) => c.value).map((c) => [c.value, c.sample]));
