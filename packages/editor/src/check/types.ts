/**
 * Verificar desenho (5.14, F6): as 25 mensagens da especificação, cada uma
 * desligável nas opções (4.8, página Avisos). As físicas rodam também antes
 * de iniciar a simulação (8.2), com a opção de continuar ou cancelar.
 */
import type { CircuitPage } from '@sf/document';
import type { Rect } from '../geometry.ts';
import type { DisplayUnits } from '../properties/params.ts';
import type { Scene } from '../scene.ts';
import type { ProjectCable, TerminalStrip } from '../cad/project.ts';
import type { RefSource } from '../cad/references.ts';

export type CheckCode =
  | 'duplicate-designation'
  | 'duplicate-label'
  | 'unresolved-link'
  | 'overlapping-objects'
  | 'overlapping-lines'
  | 'line-through-connector'
  | 'open-pneumatic'
  | 'open-hydraulic'
  | 'open-electric'
  | 'open-digital'
  | 'outside-sheet'
  | 'cyclic-reference'
  | 'incompatible-connection'
  | 'ambiguous-strip'
  | 'unassigned-terminal'
  | 'unassigned-wire'
  | 'duplicate-terminal'
  | 'missing-translation'
  | 'translated-number'
  | 'joined-digital-outputs'
  | 'digital-loop'
  | 'grafcet-connection'
  | 'grafcet-syntax'
  | 'invalid-parameter-set'
  | 'corrected-parameters';

export interface CheckInfo {
  code: CheckCode;
  /** Número na lista de 5.14. */
  number: number;
  label: string;
  /** Relevante para a física: roda também antes de simular (8.2). */
  physical: boolean;
}

const info = (code: CheckCode, number: number, label: string, physical = false): CheckInfo => ({ code, number, label, physical });

/** As mensagens de 5.14, na ordem da especificação. */
export const CHECKS: readonly CheckInfo[] = [
  info('duplicate-designation', 1, 'Identificações duplicadas'),
  info('duplicate-label', 2, 'Rótulos de referência cruzada duplicados'),
  info('unresolved-link', 3, 'Alvos de ligação não resolvidos', true),
  info('overlapping-objects', 4, 'Objetos sobrepostos'),
  info('overlapping-lines', 5, 'Linhas sobrepostas'),
  info('line-through-connector', 6, 'Linhas passando por conectores'),
  info('open-pneumatic', 7, 'Conectores pneumáticos abertos', true),
  info('open-hydraulic', 8, 'Conectores hidráulicos abertos', true),
  info('open-electric', 9, 'Conectores elétricos abertos', true),
  info('open-digital', 10, 'Conectores digitais abertos', true),
  info('outside-sheet', 11, 'Objetos fora da área de desenho'),
  info('cyclic-reference', 12, 'Referências cíclicas entre objetos', true),
  info('incompatible-connection', 13, 'Ligações incompatíveis', true),
  info('ambiguous-strip', 14, 'Referências ambíguas a réguas de bornes'),
  info('unassigned-terminal', 15, 'Bornes não atribuídos (aumentar o número de bornes da régua)'),
  info('unassigned-wire', 16, 'Fios não atribuídos (aumentar o número de fios do cabo)'),
  info('duplicate-terminal', 17, 'Referências de borne duplicadas'),
  info('missing-translation', 18, 'Traduções ausentes'),
  info('translated-number', 19, 'Números traduzidos detectados'),
  info('joined-digital-outputs', 20, 'Duas saídas digitais ligadas entre si', true),
  info('digital-loop', 21, 'Laço digital detectado', true),
  info('grafcet-connection', 22, 'Erros de ligação no GRAFCET', true),
  info('grafcet-syntax', 23, 'Erros de sintaxe em expressões do GRAFCET', true),
  info('invalid-parameter-set', 24, 'Conjunto de parâmetros inválido', true),
  info('corrected-parameters', 25, 'Parâmetros inválidos foram corrigidos', true),
];

export const CHECK_INFO: ReadonlyMap<CheckCode, CheckInfo> = new Map(CHECKS.map((c) => [c.code, c]));

export interface CheckMessage {
  code: CheckCode;
  text: string;
  /** Objetos envolvidos: idents da página, também de dentro de grupos e de objetos `<line>`. */
  objects: string[];
}

export interface CheckContext {
  page: CircuitPage;
  scene: Scene;
  /** Área de desenho (a folha). */
  sheet: Rect;
  /** Só as verificações relevantes para a física (antes de simular, 8.2). */
  physicalOnly?: boolean;
  /** "Ignorar faixa de valores dos parâmetros" (4.8): nada é corrigido. */
  ignoreRange?: boolean;
  /** Unidades de exibição (4.9) dos valores nas mensagens. */
  units?: DisplayUnits;
  /**
   * Conector de saída de sinal da classe (tabela do núcleo): as origens dos
   * rótulos (10.1). Sem ela, as origens duplicadas ficam para o núcleo.
   */
  signalOut?: (classId: string, connector: string) => boolean;
  /** Tabela de traduções do projeto (nº 18 e 19, D145). */
  translations?: ReadonlyMap<string, string>;
  /** Páginas do projeto e a posição desta entre elas: verificações que olham o projeto inteiro (6.4, 6.6). */
  project?: { sources: readonly RefSource[]; index: number; strips?: readonly TerminalStrip[]; cables?: readonly ProjectCable[] };
}

/** Uma verificação: pode dar mensagens de mais de um código (os conectores abertos dão quatro). */
export type Check = (ctx: CheckContext) => CheckMessage[];
