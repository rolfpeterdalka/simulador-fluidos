/**
 * Página Textos das opções (4.8): fonte e tamanho de cada tipo de texto.
 * Fonte vazia: a fonte padrão (Aparência). Tamanho em mm.
 */
import type { TextRole } from '@sf/editor';

export interface TextFont {
  font: string;
  size: number;
}

export type TextSettings = Record<TextRole, TextFont>;

export const TEXT_ROLES: readonly { role: TextRole; label: string }[] = [
  { role: 'designation', label: 'Identificação de componente' },
  { role: 'line', label: 'Identificação de linha' },
  { role: 'terminal', label: 'Identificação de borne' },
  { role: 'cable', label: 'Identificação de cabo' },
  { role: 'connector', label: 'Identificação de conector' },
  { role: 'auto', label: 'Textos inseridos automaticamente' },
  { role: 'text', label: 'Texto padrão' },
  { role: 'crossRef', label: 'Referências cruzadas' },
  { role: 'dimension', label: 'Cotas' },
];

export const defaultTexts = (): TextSettings => ({
  designation: { font: '', size: 2.5 },
  line: { font: '', size: 2 },
  terminal: { font: '', size: 2 },
  cable: { font: '', size: 2 },
  connector: { font: '', size: 1.75 },
  auto: { font: '', size: 2.5 },
  text: { font: '', size: 3 },
  crossRef: { font: '', size: 2 },
  dimension: { font: '', size: 2.5 },
});
