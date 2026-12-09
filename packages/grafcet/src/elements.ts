/**
 * Parâmetros dos elementos desenhados (12.2) e os textos que eles mostram.
 *
 * `flags` da etapa (Modelo proposto, D108): palavras separadas por vírgula
 * ou espaço, sem distinção de maiúsculas: `initial` (inicial), `macro`
 * (macroetapa, prefixo M), `entry` (entrada de macro, E), `exit` (saída de
 * macro, S), `enclosing` (envolvente, com os parciais em `enclosedSubs`) e
 * `activation` (ligação de ativação). `actionType` aceita o nome ou o número
 * da enumeração `GrafcetActionType`.
 */
import { ActionType, partialName, type StepKind } from './compile.ts';

export interface StepFlags {
  initial: boolean;
  kind: StepKind;
  enclosing: boolean;
  activation: boolean;
}

const words = (s: string | undefined): string[] =>
  (s ?? '')
    .toLowerCase()
    .split(/[,;\s]+/)
    .filter(Boolean);

export function readStepFlags(text: string | undefined): StepFlags {
  const w = new Set(words(text));
  const kind: StepKind = w.has('macro') ? 'macro' : w.has('entry') ? 'entry' : w.has('exit') ? 'exit' : 'step';
  return { initial: w.has('initial'), kind, enclosing: w.has('enclosing'), activation: w.has('activation') };
}

export function writeStepFlags(f: StepFlags): string {
  return [f.initial && 'initial', f.kind !== 'step' && f.kind, f.enclosing && 'enclosing', f.activation && 'activation'].filter(Boolean).join(',');
}

const PREFIX: Record<StepKind, string> = { step: '', macro: 'M', entry: 'E', exit: 'S' };

/** Nome mostrado da etapa: `M5`, `E5`, `S5` ou o nome. */
export const stepLabel = (name: string, kind: StepKind): string => `${PREFIX[kind]}${name.trim()}`;

/** Nomes da enumeração `GrafcetActionType`, na ordem dos valores. */
export const ACTION_TYPE_NAMES = ['Assignation', 'ConditionalAssignation', 'OnActivation', 'OnDeactivation', 'AtClearing', 'OnEvent', 'ForcingControl'] as const;

export function actionTypeOf(value: string | undefined): ActionType {
  const v = (value ?? '').trim();
  const byName = ACTION_TYPE_NAMES.findIndex((n) => n.toLowerCase() === v.toLowerCase());
  if (byName >= 0) return byName as ActionType;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= 6 ? (n as ActionType) : ActionType.Assignation;
}

const flag = (v: string | undefined) => /^(true|1)$/i.test((v ?? '').trim());

/**
 * Exibição dos textos (faixa Exibir, 12.2): por elemento (a descrição quando
 * o elemento pede), a descrição sempre que existir, ou sempre a fórmula.
 * Variável de animação `grafcetText` dos símbolos: 0, 1 e 2.
 */
export const GrafcetText = { PerElement: 0, Description: 1, Formula: 2 } as const;
export type GrafcetText = (typeof GrafcetText)[keyof typeof GrafcetText];
export const GRAFCET_TEXT_VAR = 'grafcetText';

/** Um texto com descrição alternativa e o pedido do elemento para mostrá-la. */
export interface ShownText {
  formula: string;
  description: string;
  /** O elemento pede a descrição (`show-…-descr`). */
  prefer: boolean;
}

/** Texto que aparece no modo dado. */
export function shown(t: ShownText, mode: GrafcetText): string {
  if (!t.description.trim()) return t.formula;
  if (mode === GrafcetText.Formula) return t.formula;
  if (mode === GrafcetText.Description) return t.description;
  return t.prefer ? t.description : t.formula;
}

export function transitionText(p: Readonly<Record<string, string>>): ShownText {
  return { formula: (p.condition ?? '').trim(), description: (p['cond-descr'] ?? '').trim(), prefer: flag(p['show-cond-descr']) };
}

export interface ActionTexts {
  type: ActionType;
  /** Texto da caixa: variável, alocação ou ordem de forçamento. */
  body: ShownText;
  /** Condição ou evento acima da caixa (atribuição condicional, evento; nas demais, se houver). */
  condition?: ShownText;
}

export function actionTexts(p: Readonly<Record<string, string>>): ActionTexts {
  const type = actionTypeOf(p.actionType);
  const variable = (p.var ?? '').trim();
  let body: ShownText;
  if (type === ActionType.ForcingControl) {
    const sub = partialName(p['sub-grafcet'] ?? '');
    const steps = (p.steps ?? '').trim().replace(/^\{|\}$/g, '').trim();
    body = { formula: `G${sub} {${steps}}`, description: '', prefer: false };
  } else if (type === ActionType.Assignation || type === ActionType.ConditionalAssignation) {
    body = { formula: variable, description: '', prefer: false };
  } else {
    const alloc = (p.allocation ?? '').trim() || '1';
    const descr = (p['alloc-descr'] ?? '').trim();
    body = { formula: `${variable} := ${alloc}`, description: descr ? `${variable} := ${descr}` : '', prefer: flag(p['show-alloc-descr']) };
  }
  const cond = (p.condition ?? '').trim();
  const out: ActionTexts = { type, body };
  if (cond) out.condition = { formula: cond, description: (p['cond-descr'] ?? '').trim(), prefer: flag(p['show-cond-descr']) };
  return out;
}
