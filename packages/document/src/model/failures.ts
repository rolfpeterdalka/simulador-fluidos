/**
 * Configurações de falha (11.2, 11.3, 19.3): padrões e convenções dos
 * atributos. Modos de reparo: `specific-failure` (o do exemplo do formato:
 * só repara quem acerta a falha), `replace-component` (um clique no
 * componente defeituoso repara) e `none` (reparo desligado). A marca de
 * resultado dura `display-false-diag-duration` segundos: −1 permanente, 0
 * nunca. As cores são "#AARRGGBB", como no formato.
 */
import type { CircuitPage, ComponentFailure, FailureConfiguration, FailureSettings } from './types.ts';

export const REPAIR_MODES = ['specific-failure', 'replace-component', 'none'] as const;
export type RepairMode = (typeof REPAIR_MODES)[number];

/** Faixa com tudo reparado (verde claro) e com algum defeito (amarelo), 11.3. */
export const DEFAULT_INTACT_COLOR = '#FF90EE90';
export const DEFAULT_DEFECT_COLOR = '#FFFFFF00';
export const RESULT_PERMANENT = -1;
export const RESULT_NEVER = 0;
export const DEFAULT_RESULT_SECONDS = 5;

export function repairModeOf(f: FailureConfiguration): RepairMode {
  return (REPAIR_MODES as readonly string[]).includes(f.repairMode ?? '') ? (f.repairMode as RepairMode) : 'specific-failure';
}

/** Segundos da marca de resultado: −1 permanente, 0 nunca. */
export function resultSeconds(f: FailureConfiguration): number {
  const d = f.displayFalseDiagDuration;
  if (d === undefined || !Number.isFinite(d)) return DEFAULT_RESULT_SECONDS;
  return d < 0 ? RESULT_PERMANENT : d;
}

/** Animação das linhas suprimida na simulação (padrão ligado, 11.2). */
export function suppressesLineAnimation(f: FailureConfiguration): boolean {
  return f.suppressLineAnimation ?? true;
}

export function failureSettingsOf(page: CircuitPage): FailureSettings {
  return page.failureSettings ?? {};
}

export function failureConfiguration(page: CircuitPage, title: string | undefined): FailureConfiguration | undefined {
  return title ? page.failureConfigurations.find((f) => f.title === title) : undefined;
}

export function failureOf(f: FailureConfiguration | undefined, ident: string): ComponentFailure | undefined {
  return f?.components.find((c) => c.ident === ident);
}

/**
 * Escolha ao abrir a página: a configuração padrão; sem ela, nenhuma ("-")
 * se a simulação sem falhas é permitida (ou não há configurações), senão a
 * primeira. '' é a simulação sem falhas.
 */
export function initialFailureChoice(page: CircuitPage): string {
  const s = failureSettingsOf(page);
  if (failureConfiguration(page, s.defaultConfiguration)) return s.defaultConfiguration as string;
  const first = page.failureConfigurations[0];
  return s.allowIntact || !first ? '' : first.title;
}

/** Lista das configurações na faixa (padrão ligado). */
export function showsList(page: CircuitPage): boolean {
  return failureSettingsOf(page).showList !== false;
}

/** Simulação sem falhas na lista ("-"): permitida, ou não há configurações. */
export function allowsIntact(page: CircuitPage): boolean {
  return !!failureSettingsOf(page).allowIntact || page.failureConfigurations.length === 0;
}

/** Cor "#AARRGGBB" (ou "#RRGGBB") em CSS; ilegível, a de reserva. */
export function cssColor(color: string | undefined, fallback: string): string {
  const m = /^#?([0-9a-f]{2})?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color?.trim() ?? '');
  if (!m) return fallback;
  const [r, g, b] = [m[2], m[3], m[4]].map((h) => parseInt(h as string, 16));
  const a = m[1] === undefined ? 1 : parseInt(m[1], 16) / 255;
  return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(3))})`;
}

/** "#AARRGGBB" com alfa total a partir de "#RRGGBB" (campo de cor). */
export function argbOf(rgb: string): string {
  return `#FF${rgb.replace('#', '').toUpperCase()}`;
}

/** "#RRGGBB" de "#AARRGGBB" (para o campo de cor). */
export function rgbOf(color: string | undefined, fallback: string): string {
  const m = /^#?(?:[0-9a-f]{2})?([0-9a-f]{6})$/i.exec(color?.trim() ?? '');
  return `#${(m?.[1] ?? fallback.slice(-6)).toLowerCase()}`;
}

/** Título livre: `base`, `base 2`, `base 3`... */
export function uniqueTitle(list: readonly FailureConfiguration[], base: string): string {
  const used = new Set(list.map((f) => f.title));
  if (!used.has(base)) return base;
  for (let n = 2; ; n++) if (!used.has(`${base} ${n}`)) return `${base} ${n}`;
}

export function emptyConfiguration(title: string): FailureConfiguration {
  return { title, intactColor: DEFAULT_INTACT_COLOR, defectColor: DEFAULT_DEFECT_COLOR, repairMode: 'specific-failure', displayFalseDiagDuration: DEFAULT_RESULT_SECONDS, components: [], extra: [], extraChildren: [] };
}
