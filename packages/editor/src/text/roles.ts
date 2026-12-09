/** Tipos de texto com fonte e tamanho próprios (opções, Textos, 4.8). */

export type TextRole = 'designation' | 'line' | 'terminal' | 'cable' | 'connector' | 'auto' | 'text' | 'crossRef' | 'dimension';

/** Fonte (vazia: a padrão) e altura em unidades de 0,25 mm. */
export interface RoleFont {
  font: string;
  height: number;
}

export type TextFonts = Readonly<Record<TextRole, RoleFont>>;

export const DEFAULT_TEXT_FONTS: TextFonts = {
  designation: { font: '', height: 10 },
  line: { font: '', height: 8 },
  terminal: { font: '', height: 8 },
  cable: { font: '', height: 8 },
  connector: { font: '', height: 7 },
  auto: { font: '', height: 10 },
  text: { font: '', height: 12 },
  crossRef: { font: '', height: 8 },
  dimension: { font: '', height: 10 },
};
