/**
 * Controle de jogo (8.5, RECOMENDADO): cada parâmetro ajustável na
 * simulação pode ser ligado a um eixo ou botão de um controle, pela API de
 * controles da plataforma. A atribuição tem a variável (identificação +
 * "." + parâmetro), um apelido único, a entrada, a zona morta e a reta da
 * faixa (dois pontos: posição do eixo, de −1 a 1, e valor do parâmetro),
 * útil porque as alavancas voltam ao zero. Botões também acionam chaves e
 * botões do circuito.
 *
 * Modelo proposto (D118): as atribuições ficam nas opções do usuário (o
 * formato do arquivo não tem lugar para elas) e valem para a simulação
 * aberta; a variável é procurada na página ativa e depois nas outras do
 * projeto. Fora da zona morta, o eixo é reescalado para ir de 0 a 1 de novo;
 * o valor fica entre os dois valores da reta. Num botão, um parâmetro de
 * valor vai ao segundo valor da reta enquanto apertado e volta ao primeiro.
 */
import { getClass } from '@sf/catalog';
import { actuationOf, type ComponentItem, type Scene } from '@sf/editor';

export type GamepadInputKind = 'axis' | 'button';

export interface GamepadBinding {
  /** Identificação do componente + "." + parâmetro ("V1.opening"). */
  variable: string;
  /** Apelido do usuário, único entre as atribuições. */
  alias: string;
  /** Eixo ou botão (índices da API de controles); ausente, ainda sem entrada. */
  input?: { kind: GamepadInputKind; index: number };
  /** Zona morta do eixo, de 0 a 0,9. */
  deadZone: number;
  /** Reta da faixa: eixo `x` (−1 a 1) e valor `y` (SI) nos dois pontos. */
  line: { x1: number; y1: number; x2: number; y2: number };
}

/** O que a variável é no componente: um valor (controle deslizante, entrada externa) ou um acionamento (8.5). */
export type VariableKind = 'value' | 'momentary' | 'latching' | 'selector';

export interface GamepadVariable {
  variable: string;
  ident: string;
  param: string;
  kind: VariableKind;
  /** Rótulo do parâmetro no Anexo A. */
  label: string;
  /** Faixa em SI, quando conhecida (valores). */
  min?: number;
  max?: number;
  /** Posições do seletor. */
  positions?: number;
  /** Primeira posição do seletor (padrão 1). */
  first?: number;
}

/** Zona morta: dentro dela, zero; fora, reescalado até ±1. */
export function applyDeadZone(a: number, dead: number): number {
  const d = Math.min(0.9, Math.max(0, dead));
  const m = Math.min(1, Math.abs(a));
  if (m <= d) return 0;
  return (Math.sign(a) * (m - d)) / (1 - d);
}

/** Valor do parâmetro (SI) pela posição do eixo, pela zona morta e pela reta da faixa. */
export function axisToValue(a: number, b: Pick<GamepadBinding, 'deadZone' | 'line'>): number {
  const x = applyDeadZone(a, b.deadZone);
  const { x1, y1, x2, y2 } = b.line;
  const v = x2 === x1 ? y1 : y1 + ((x - x1) * (y2 - y1)) / (x2 - x1);
  return Math.min(Math.max(y1, y2), Math.max(Math.min(y1, y2), v));
}

/** Variáveis que um componente oferece: o acionamento e os parâmetros ajustáveis (8.5, "entrada externa"). */
export function componentVariables(item: ComponentItem): GamepadVariable[] {
  const cls = item.object.objectRef ? getClass(item.object.objectRef) : undefined;
  if (!cls || item.graphic) return [];
  const out: GamepadVariable[] = [];
  const a = actuationOf(item.object);
  if (a && (a.kind === 'momentary' || a.kind === 'latching' || a.kind === 'selector')) {
    const p = cls.parameters.find((x) => x.ident === a.param);
    out.push({ variable: `${item.ident}.${a.param}`, ident: item.ident, param: a.param, kind: a.kind, label: p?.label || (a.param === 'handL' ? 'Acionamento manual, esquerda' : a.param === 'handR' ? 'Acionamento manual, direita' : a.param), ...(a.kind === 'selector' ? { positions: a.positions, ...(a.first !== undefined ? { first: a.first } : {}) } : {}) });
  }
  for (const p of cls.parameters) {
    if (p.type !== 'Real' || p.editOnly || !(p.slider || p.externalInput)) continue;
    out.push({ variable: `${item.ident}.${p.ident}`, ident: item.ident, param: p.ident, kind: 'value', label: p.label || p.ident, ...(p.si?.min !== undefined ? { min: p.si.min } : {}), ...(p.si?.max !== undefined ? { max: p.si.max } : {}) });
  }
  return out;
}

/** Variáveis da página, em ordem de identificação. */
export function pageVariables(scene: Scene): GamepadVariable[] {
  return [...scene.components.values()].flatMap(componentVariables).sort((a, b) => a.variable.localeCompare(b.variable, 'pt-BR', { numeric: true }));
}

/** Atribuição nova para a variável: reta pela faixa inteira, do eixo −1 ao 1. */
export function newBinding(v: Pick<GamepadVariable, 'variable' | 'kind' | 'min' | 'max'>, taken: readonly string[] = []): GamepadBinding {
  let alias = v.variable;
  for (let n = 2; taken.includes(alias); n++) alias = `${v.variable} (${n})`;
  const lo = v.kind === 'value' ? (v.min ?? 0) : 0;
  const hi = v.kind === 'value' ? (v.max ?? 1) : 1;
  return { variable: v.variable, alias, deadZone: 0.1, line: { x1: -1, y1: lo, x2: 1, y2: hi } };
}

/** Apelidos repetidos (aviso). */
export function repeatedAliases(list: readonly GamepadBinding[]): Set<string> {
  const seen = new Set<string>();
  const out = new Set<string>();
  for (const b of list) {
    const key = b.alias.trim().toLowerCase();
    if (seen.has(key)) out.add(key);
    seen.add(key);
  }
  return out;
}

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** As atribuições gravadas nas opções; as estragadas ficam de fora. */
export function readBindings(raw: unknown): GamepadBinding[] {
  if (!Array.isArray(raw)) return [];
  const out: GamepadBinding[] = [];
  for (const r of raw as unknown[]) {
    if (typeof r !== 'object' || r === null) continue;
    const b = r as Record<string, unknown>;
    const line = b.line as Record<string, unknown> | undefined;
    const input = b.input as Record<string, unknown> | undefined;
    if (typeof b.variable !== 'string' || !/^[^.]+\..+$/.test(b.variable) || typeof b.alias !== 'string' || !finite(b.deadZone)) continue;
    if (!line || !finite(line.x1) || !finite(line.y1) || !finite(line.x2) || !finite(line.y2)) continue;
    const okInput = input && (input.kind === 'axis' || input.kind === 'button') && finite(input.index) && Number.isInteger(input.index) && input.index >= 0;
    out.push({
      variable: b.variable,
      alias: b.alias,
      deadZone: Math.min(0.9, Math.max(0, b.deadZone)),
      line: { x1: line.x1, y1: line.y1, x2: line.x2, y2: line.y2 },
      ...(okInput ? { input: { kind: input.kind as GamepadInputKind, index: input.index as number } } : {}),
    });
  }
  return out;
}

/** Texto da entrada: "Eixo 2", "Botão 5" (contados a partir de 1). */
export function inputLabel(input: GamepadBinding['input']): string {
  if (!input) return '—';
  return `${input.kind === 'axis' ? 'Eixo' : 'Botão'} ${input.index + 1}`;
}

/** Leitura mínima de um controle (a parte da API de controles usada aqui). */
export interface PadReading {
  axes: readonly number[];
  buttons: readonly { pressed: boolean; value: number }[];
}

/** Primeiro controle ligado, se a plataforma tiver a API. */
export function firstPad(): PadReading | undefined {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return undefined;
  for (const p of navigator.getGamepads()) if (p?.connected) return p;
  return undefined;
}

/** Entrada mexida desde a leitura de base: eixo com mais de meio curso ou botão apertado. */
export function movedInput(base: PadReading, now: PadReading): GamepadBinding['input'] {
  const b = now.buttons.findIndex((x, i) => (x.pressed || x.value > 0.5) && !(base.buttons[i]?.pressed ?? false));
  if (b >= 0) return { kind: 'button', index: b };
  let best = -1;
  let delta = 0.5;
  now.axes.forEach((a, i) => {
    const d = Math.abs(a - (base.axes[i] ?? 0));
    if (d > delta) {
      delta = d;
      best = i;
    }
  });
  return best >= 0 ? { kind: 'axis', index: best } : undefined;
}

/** Posição da entrada: o eixo, ou 1 e 0 do botão. */
export function inputPosition(pad: PadReading, input: NonNullable<GamepadBinding['input']>): number | undefined {
  if (input.kind === 'axis') return pad.axes[input.index];
  const b = pad.buttons[input.index];
  return b ? (b.pressed || b.value > 0.5 ? 1 : 0) : undefined;
}
