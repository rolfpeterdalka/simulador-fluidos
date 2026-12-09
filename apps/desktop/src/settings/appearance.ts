/** Página Aparência das opções (4.8): fonte, traço, dicas, molduras, zoom e grade. */

export type GridStyle = 'dots' | 'lines';
export type GridUnit = 'mm' | 'in';
export type StrokeUnit = 'mm' | 'pt';
/** Tecla que, com a roda do mouse, dá zoom; `none`: a roda sozinha dá zoom e Ctrl rola. */
export type ZoomKey = 'ctrl' | 'none';
/** Tema da interface (D165): o do sistema, claro ou escuro. */
export type ThemeChoice = 'system' | 'light' | 'dark';
export const THEME_CHOICES: readonly ThemeChoice[] = ['system', 'light', 'dark'];

export interface AppearanceSettings {
  theme: ThemeChoice;
  /** Fonte dos textos dos símbolos e dos textos novos sem fonte própria (página Textos). */
  font: string;
  /** Espessura de traço dos elementos gráficos novos, em unidades de 0,25 mm. */
  strokeWidth: number;
  /** Unidade com que as espessuras aparecem nas listas. */
  strokeUnit: StrokeUnit;
  /** Dica com as principais propriedades do componente sob o mouse (4.7). */
  propertiesTooltip: boolean;
  /** Moldura em volta da identificação dos componentes pneumáticos e hidráulicos. */
  fluidFrame: boolean;
  /** Mostrar o raio de encaixe em volta do mouse ao desenhar (5.10). */
  showSnapRadius: boolean;
  /** Moldura em volta da identificação dos componentes elétricos. */
  electricFrame: boolean;
  /** Número dos contatos (conectores) nos símbolos elétricos. */
  contactNumbers: boolean;
  /** Contato NA atuado na posição de repouso desenhado como NF. */
  openAsClosed: boolean;
  zoomKey: ZoomKey;
  /** Inverte o sentido do zoom pela roda. */
  invertWheel: boolean;
  /** Largura da grade na unidade `gridUnit`. */
  gridWidth: number;
  gridUnit: GridUnit;
  gridStyle: GridStyle;
}

export const defaultAppearance = (): AppearanceSettings => ({
  theme: 'system',
  font: 'Arial',
  strokeWidth: 1,
  strokeUnit: 'mm',
  propertiesTooltip: true,
  fluidFrame: false,
  showSnapRadius: false,
  electricFrame: false,
  contactNumbers: true,
  openAsClosed: false,
  zoomKey: 'ctrl',
  invertWheel: false,
  gridWidth: 1.5,
  gridUnit: 'mm',
  gridStyle: 'dots',
});

/** Largura da grade em unidades de 0,25 mm (mínimo 0,5 mm). */
export const gridUnits = (a: AppearanceSettings): number => Math.max(2, a.gridWidth * (a.gridUnit === 'in' ? 25.4 : 1) * 4);

/** Fontes oferecidas nas listas (as do sistema que costumam existir). */
export const FONT_CHOICES = ['Arial', 'Calibri', 'Cambria', 'Consolas', 'Courier New', 'Georgia', 'Segoe UI', 'Tahoma', 'Times New Roman', 'Verdana'] as const;

/** O tema gravado, ou o do sistema se o valor não for um dos conhecidos. */
export const themeChoice = (a: AppearanceSettings): ThemeChoice => (THEME_CHOICES.includes(a.theme) ? a.theme : 'system');
