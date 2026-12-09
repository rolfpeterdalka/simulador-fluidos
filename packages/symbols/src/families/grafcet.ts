/**
 * GRAFCET (12.2), desenhado do zero pela IEC 60848: etapa (quadrado; dupla
 * na inicial; com traços no alto e embaixo na macroetapa; quadrado interno
 * tracejado na envolvente; "*" na ligação de ativação), transição (traço
 * na ligação, condição à direita), ação (retângulo; seta para cima ou para
 * baixo nas alocações na ativação e na desativação; bandeira com a condição
 * ou o evento em cima), sincronização (dois traços) e moldura do parcial
 * (tracejada, "G" + nome embaixo à esquerda). CLP-GRAFCET (12.7):
 * retângulo com a alimentação à esquerda, entradas em cima e saídas embaixo,
 * com o nome alternativo do canal junto do borne quando houver.
 *
 * Variáveis de animação (do motor do GRAFCET): `active` (etapa), `cond`
 * (transição com condição verdadeira), `state` (ação: 0 inativa, 1
 * aguardando, 2 ativa), `monitor` (0, 1 condição falsa, 2 falhou) e
 * `value` (valor da variável da ação, entre parênteses). `grafcetText`
 * escolhe fórmula ou descrição (faixa Exibir).
 */
import { ActionType, actionTexts, GRAFCET_TEXT_VAR, GrafcetText, readStepFlags, type ShownText, shown, stepLabel, transitionText } from '@sf/grafcet';
import { Sym } from '../draw.ts';
import { definePaletteColors } from '../render.ts';
import type { SymbolRegistry } from '../registry.ts';
import { type Condition, M, type SymbolContext, type SymbolDef } from '../types.ts';

/** Cores com nome do GRAFCET na simulação, trocadas pelas opções (4.8, página GRAFCET). */
export const GRAFCET_COLORS = {
  stepActive: 'grafcet:stepActive',
  transitionEnabled: 'grafcet:transitionEnabled',
  actionActive: 'grafcet:actionActive',
  actionWaiting: 'grafcet:actionWaiting',
  actionFalse: 'grafcet:actionFalse',
} as const;

/** Cores padrão de `GRAFCET_COLORS`. */
export const GRAFCET_DEFAULT_COLORS: Readonly<Record<keyof typeof GRAFCET_COLORS, string>> = {
  stepActive: '#169c3c',
  transitionEnabled: '#169c3c',
  actionActive: '#169c3c',
  actionWaiting: '#c98a00',
  actionFalse: '#ffe680',
};

definePaletteColors(Object.fromEntries(Object.entries(GRAFCET_COLORS).map(([k, name]) => [name, GRAFCET_DEFAULT_COLORS[k as keyof typeof GRAFCET_COLORS]])));

const FAILED_FILL = '#ff8a80';
const TEXT = 8;
const CHAR = 0.6;

const widthOf = (text: string, size = TEXT) => text.length * size * CHAR;
const MODES = [GrafcetText.PerElement, GrafcetText.Description, GrafcetText.Formula];

/** Desenha o texto que vale em cada modo de exibição (camadas por modo quando a descrição existe). */
function modal(s: Sym, id: string, t: ShownText, draw: (s: Sym, text: string) => void): void {
  const variants = new Map<string, number[]>();
  for (const m of MODES) {
    const text = shown(t, m);
    variants.set(text, [...(variants.get(text) ?? []), m]);
  }
  if (variants.size === 1) {
    s.layer(`${id}-text`);
    draw(s, [...variants.keys()][0] as string);
    return;
  }
  let n = 0;
  for (const [text, modes] of variants) {
    const when: Condition = { or: modes.map((value) => ({ v: GRAFCET_TEXT_VAR, op: '=' as const, value })) };
    s.when(`${id}-text${n++}`, when);
    draw(s, text);
  }
}

function step(ctx: SymbolContext): SymbolDef {
  const p = ctx.params;
  const f = readStepFlags(p.flags);
  const label = stepLabel(p.name ?? '', f.kind);
  const s = new Sym(6 * M, 6 * M);
  s.line(3 * M, 0, 3 * M, M).line(3 * M, 5 * M, 3 * M, 6 * M).line(5 * M, 3 * M, 6 * M, 3 * M);
  s.rect(M, M, 4 * M, 4 * M);
  if (f.initial) s.rect(M + 3, M + 3, 4 * M - 6, 4 * M - 6);
  if (f.kind === 'macro') s.line(M, M + 3, 5 * M, M + 3).line(M, 5 * M - 3, 5 * M, 5 * M - 3);
  if (f.enclosing) {
    const k = f.initial ? 6 : 3;
    s.rect(M + k, M + k, 4 * M - 2 * k, 4 * M - 2 * k, { dash: 'dash' });
  }
  if (f.activation) s.text(3, 3, '*', 9, { bold: true });
  s.pin('GC_S_in', 'grafcet', 3 * M, 0, 'n').pin('GC_S_out', 'grafcet', 3 * M, 6 * M, 's').pin('GC_S_A', 'grafcet', 6 * M, 3 * M, 'e');
  if (label) s.text(3 * M, 3 * M - 1, label, Math.min(10, (4 * M - 8) / (CHAR * label.length)));
  s.when('active', { v: 'active', op: '=', value: 1 })
    .rect(M - 1.5, M - 1.5, 4 * M + 3, 4 * M + 3, { color: GRAFCET_COLORS.stepActive, width: 2 })
    .circle(3 * M, 4 * M + 2.5, 2, { fill: 'stroke' });
  s.restValue('active', 0).restValue(GRAFCET_TEXT_VAR, GrafcetText.PerElement);
  return s.done();
}

function transition(ctx: SymbolContext): SymbolDef {
  const p = ctx.params;
  const t = transitionText(p);
  const target = (p['target-info'] ?? '').trim();
  const text = Math.max(widthOf(t.formula), widthOf(t.description), target ? widthOf(`→ ${target}`, 6) : 0);
  const s = new Sym(Math.max(2 * M, Math.ceil((2.5 * M + text) / M) * M), 2 * M);
  s.line(M, 0, M, 2 * M).line(0, M, 2 * M, M, { width: 2.5 });
  s.pin('GC_T_in', 'grafcet', M, 0, 'n').pin('GC_T_out', 'grafcet', M, 2 * M, 's').pin('GC_T_A', 'grafcet', 0, M, 'w');
  if (target) s.text(M + 3, 2 * M - 2, `→ ${target}`, 6, { align: 'left', valign: 'bottom' });
  s.when('cond', { v: 'cond', op: '=', value: 1 }).line(0, M, 2 * M, M, { color: GRAFCET_COLORS.transitionEnabled, width: 3.5 });
  if (t.formula || t.description) modal(s, 'cond', t, (x, str) => x.text(2.5 * M, M, str, TEXT, { align: 'left' }));
  s.restValue('cond', 0).restValue(GRAFCET_TEXT_VAR, GrafcetText.PerElement);
  return s.done();
}

function action(ctx: SymbolContext): SymbolDef {
  const a = actionTexts(ctx.params);
  const stored = a.type === ActionType.OnActivation || a.type === ActionType.OnDeactivation;
  const mark = stored ? 1.5 * M : 0;
  const pad = M / 2;
  const body = Math.max(widthOf(a.body.formula), widthOf(a.body.description));
  const value = a.type === ActionType.ForcingControl ? 0 : widthOf(' (0.000)');
  const w = Math.max(4 * M, Math.ceil((mark + 2 * pad + body + value) / M) * M);
  const h = 4 * M;
  const s = new Sym(w, h);
  s.rect(0, 0, w, h);
  s.pin('GC_A_S1', 'grafcet', 0, 2 * M, 'w').pin('GC_A_S2', 'grafcet', w, 2 * M, 'e').pin('GC_A_S3', 'grafcet', 0, 0, 'n').pin('GC_A_S4', 'grafcet', 0, h, 's');
  if (stored) {
    const x = mark / 2 + 1;
    s.line(mark + 1, 0, mark + 1, h);
    if (a.type === ActionType.OnActivation) s.line(x, h - 4, x, 4, { end: 'arrow' });
    else s.line(x, 4, x, h - 4, { end: 'arrow' });
  }
  // Condição ou evento: bandeira em cima da caixa, fora do retângulo do símbolo.
  if (a.condition) {
    s.line(M, 0, M, -M);
    const cond = a.condition;
    modal(s, 'condition', cond, (x, str) => x.text(M + 3, -M, a.type === ActionType.OnEvent && !/^\s*(RE|FE)\b/i.test(str) && str === cond.formula ? `↑ ${str}` : str, TEXT, { align: 'left' }));
  }
  s.when('false', { v: 'monitor', op: '=', value: 1 }).rect(0.75, 0.75, w - 1.5, h - 1.5, { fill: GRAFCET_COLORS.actionFalse, color: GRAFCET_COLORS.actionFalse });
  s.when('failed', { v: 'monitor', op: '=', value: 2 }).rect(0.75, 0.75, w - 1.5, h - 1.5, { fill: FAILED_FILL, color: FAILED_FILL });
  s.when('waiting', { v: 'state', op: '=', value: 1 }).rect(-1.5, -1.5, w + 3, h + 3, { color: GRAFCET_COLORS.actionWaiting, width: 2, dash: 'dash' });
  s.when('active', { v: 'state', op: '=', value: 2 }).rect(-1.5, -1.5, w + 3, h + 3, { color: GRAFCET_COLORS.actionActive, width: 2 });
  modal(s, 'body', a.body, (x, str) => x.text(mark + pad + 1, 2 * M, str, TEXT, { align: 'left' }));
  if (value) s.display({ v: 'value', x: mark + pad + 1 + body + 2, y: 2 * M, size: TEXT, align: 'left', decimals: 'auto', prefix: '(', suffix: ')' });
  s.restValue('state', 0).restValue('monitor', 0).restValue('value', Number.NaN).restValue(GRAFCET_TEXT_VAR, GrafcetText.PerElement);
  return s.done();
}

function sync(): SymbolDef {
  const s = new Sym(12 * M, M);
  s.line(0, 1.5, 12 * M, 1.5).line(0, M - 1.5, 12 * M, M - 1.5);
  return s.done();
}

/** Tamanho da moldura em mm (parâmetros `width` e `height`, Modelo proposto); padrão 120 × 90. */
const frameSize = (v: string | undefined, fallback: number) => {
  const n = Number(v);
  return Math.max(4 * M, Math.round(((Number.isFinite(n) && n > 0 ? n : fallback) * 4) / M) * M);
};

function partial(ctx: SymbolContext): SymbolDef {
  const w = frameSize(ctx.params.width, 120);
  const h = frameSize(ctx.params.height, 90);
  const s = new Sym(w, h);
  s.rect(0, 0, w, h, { dash: 'dashdot' });
  const name = (ctx.params.name ?? '').trim().replace(/^G(?=.)/i, '');
  s.text(M / 2, h - M / 2, `G${name}`, 9, { align: 'left', valign: 'bottom' });
  return s.done();
}

/** CLP-GRAFCET com `n` entradas e `n` saídas (12.7). */
function plc(n: number, ctx: SymbolContext, supplied = true): SymbolDef {
  const w = (n + 3) * 2 * M;
  const s = new Sym(w, 10 * M);
  s.rect(2 * M, 2 * M, w - 2 * M, 6 * M);
  s.text(2 * M + (w - 2 * M) / 2, 5 * M, supplied ? 'CLP-GRAFCET' : 'E/S GRAFCET', 6, { bold: true });
  const label = (p: string, standard: string) => (ctx.params[p] ?? '').trim() || standard;
  for (let i = 0; i < n; i++) {
    const x = 5 * M + i * 2 * M;
    s.line(x, 0, x, 2 * M).pin(`I${i}`, 'electric', x, 0, 'n', `I${i}`);
    s.text(x, 2 * M + 4, label(`LabelIn${i}`, `I${i}`), 4);
    s.line(x, 8 * M, x, 10 * M).pin(`Q${i}`, 'electric', x, 10 * M, 's', `Q${i}`);
    s.text(x, 8 * M - 4, label(`LabelOut${i}`, `Q${i}`), 4);
  }
  if (supplied) {
    s.line(0, 3 * M, 2 * M, 3 * M).pin('p', 'electric', 0, 3 * M, 'w', 'L+');
    s.line(0, 7 * M, 2 * M, 7 * M).pin('n', 'electric', 0, 7 * M, 'w', 'M');
    s.text(2 * M + 2, 3 * M, 'L+', 4, { align: 'left' }).text(2 * M + 2, 7 * M, 'M', 4, { align: 'left' });
  }
  return s.done();
}

export function registerGrafcet(r: SymbolRegistry): void {
  r.register('Grafcet.Step', step);
  r.register('Grafcet.Transition', transition);
  r.register('Grafcet.Action', action);
  r.register('Grafcet.SyncRule', sync);
  r.register('Grafcet.SubGrafcet', partial);
  for (const n of [8, 16, 32]) r.register(`ET.PLC.GrafcetPLC_${n}I${n}Q`, (c) => plc(n, c));
  r.register('ET.PLC.GrafcetIO_FS4', (c) => plc(8, c, false));
}
