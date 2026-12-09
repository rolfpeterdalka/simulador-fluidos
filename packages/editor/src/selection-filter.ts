/**
 * Filtro de seleção (5.10): tipos de objeto que se selecionam. Antes de
 * selecionar, os outros tipos não respondem ao clique, ao retângulo nem a
 * Selecionar tudo; depois de selecionar, restringe a seleção feita.
 */
import type { SceneItem } from './scene.ts';

export type SelectKind = 'symbol' | 'graphic' | 'text' | 'group' | 'line' | 'junction' | 'instrument' | 'diagram';

export const SELECT_KINDS: readonly { kind: SelectKind; label: string }[] = [
  { kind: 'symbol', label: 'Símbolos de componentes' },
  { kind: 'line', label: 'Linhas de ligação' },
  { kind: 'junction', label: 'Derivações' },
  { kind: 'text', label: 'Textos' },
  { kind: 'graphic', label: 'Elementos gráficos' },
  { kind: 'group', label: 'Grupos e macros' },
  { kind: 'instrument', label: 'Instrumentos virtuais' },
  { kind: 'diagram', label: 'Diagramas de estados' },
];

export function selectKindOf(item: SceneItem): SelectKind {
  if (item.kind === 'component') return item.graphic ? 'graphic' : 'symbol';
  return item.kind;
}
