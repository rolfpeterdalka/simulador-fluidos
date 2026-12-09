/** Opções de traço (5.11), comuns à faixa e ao diálogo dos elementos gráficos. */
import type { Choice } from '../../app/commands.ts';

/** Cor vazia: a dos símbolos. */
export const COLOR_OPTIONS: readonly Choice[] = [
  { value: '', label: 'Automática' },
  { value: '#000000', label: 'Preto', swatch: '#000000' },
  { value: '#808080', label: 'Cinza', swatch: '#808080' },
  { value: '#ffffff', label: 'Branco', swatch: '#ffffff' },
  { value: '#e00000', label: 'Vermelho', swatch: '#e00000' },
  { value: '#ff8c00', label: 'Laranja', swatch: '#ff8c00' },
  { value: '#ffd700', label: 'Amarelo', swatch: '#ffd700' },
  { value: '#00a000', label: 'Verde', swatch: '#00a000' },
  { value: '#00a0c0', label: 'Ciano', swatch: '#00a0c0' },
  { value: '#0050d0', label: 'Azul', swatch: '#0050d0' },
  { value: '#8030c0', label: 'Violeta', swatch: '#8030c0' },
  { value: '#8b4513', label: 'Marrom', swatch: '#8b4513' },
];

/** Unidade das espessuras nas listas (opções, Aparência); o App a acerta. */
let widthUnit: 'mm' | 'pt' = 'mm';
export const setWidthUnit = (u: 'mm' | 'pt') => {
  widthUnit = u;
};

/** Espessura (unidades de 0,25 mm) escrita na unidade das opções. */
export function widthLabel(units: number, unit = widthUnit): string {
  const mm = units / 4;
  return unit === 'pt' ? `${String(Math.round((mm / 0.3528) * 100) / 100).replace('.', ',')} pt` : `${String(mm).replace('.', ',')} mm`;
}

/** Espessuras em unidades de 0,25 mm (série de penas de 0,25 a 2 mm); o rótulo segue a unidade das opções. */
export const WIDTH_OPTIONS: readonly Choice[] = [1, 1.4, 2, 2.8, 4, 5.6, 8].map((u) => ({
  value: String(u),
  get label() {
    return widthLabel(u);
  },
}));

/** Estilo vazio: contínuo. */
export const DASH_OPTIONS: readonly Choice[] = [
  { value: '', label: 'Contínuo' },
  { value: 'dash', label: 'Tracejado' },
  { value: 'dot', label: 'Pontilhado' },
  { value: 'dashdot', label: 'Traço e ponto' },
];

/** Ponta vazia: nenhuma. */
export const CAP_OPTIONS: readonly Choice[] = [
  { value: '', label: 'Nenhuma' },
  { value: 'arrow', label: 'Seta cheia' },
  { value: 'open', label: 'Seta aberta' },
  { value: 'ortho', label: 'Traço perpendicular' },
];

/** Cor CSS em #rrggbb para o seletor de cor (a transparência fica de fora). */
export function hexOf(css: string): string {
  if (/^#[0-9a-f]{6}$/i.test(css)) return css.toLowerCase();
  const m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/i.exec(css);
  if (!m) return '#000000';
  return `#${[m[1], m[2], m[3]].map((v) => Number(v).toString(16).padStart(2, '0')).join('')}`;
}
