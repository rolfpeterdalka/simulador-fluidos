/**
 * Estado do diálogo de propriedades (5.12): só o que o usuário mudou. Os
 * parâmetros guardam o texto digitado e a unidade em que está; a validação
 * acontece ao digitar e de novo no OK.
 */
import { type ComponentChanges, convertShown, type FieldText, linkedTexts, type ParamField, parseField, parseNumber } from '@sf/editor';

export type GeneralChanges = Omit<ComponentChanges, 'params' | PoseKey>;

/** Campos da aba Desenho (5.8). */
export type PoseKey = 'rotation' | 'scaleX' | 'scaleY';

/** Menor escala aceita em módulo; negativa espelha. */
export const MIN_SCALE = 0.05;
export const MAX_SCALE = 100;

export interface ParamEdit {
  /** Ausente: os componentes diferem e o usuário não digitou nada. */
  text?: string;
  unit?: string;
  edited: boolean;
}

export interface DialogDraft {
  changes: GeneralChanges;
  params: Readonly<Record<string, ParamEdit>>;
  /** Textos digitados na aba Desenho. */
  pose: Readonly<Partial<Record<PoseKey, string>>>;
}

export const EMPTY_DRAFT: DialogDraft = { changes: {}, params: {}, pose: {} };

/** Erro de um campo da aba Desenho. */
export function poseError(key: PoseKey, text: string | undefined): string | undefined {
  if (text === undefined) return undefined;
  const n = parseNumber(text);
  if (n === undefined) return 'Digite um número';
  if (key !== 'rotation' && (Math.abs(n) < MIN_SCALE || Math.abs(n) > MAX_SCALE)) return `Entre ${MIN_SCALE.toString().replace('.', ',')} e ${MAX_SCALE} (negativa espelha)`;
  return undefined;
}

const fieldOf = (fields: readonly ParamField[], ident: string) => fields.find((f) => f.ident === ident);

/** Texto e unidade exibidos de um campo. */
export function shownParam(f: ParamField, edit: ParamEdit | undefined): { text: string; unit?: string; mixed: boolean } {
  const text = edit?.text ?? f.value;
  const unit = edit?.unit ?? f.unit;
  return { text: text ?? '', ...(unit ? { unit } : {}), mixed: text === undefined };
}

/** Texto novo de um parâmetro; os ligados a ele (14.10) são recalculados. */
export function editParam(d: DialogDraft, fields: readonly ParamField[], ident: string, text: string): DialogDraft {
  const f = fieldOf(fields, ident);
  if (!f) return d;
  const unit = d.params[ident]?.unit ?? f.unit;
  const params: Record<string, ParamEdit> = { ...d.params, [ident]: { text, ...(unit ? { unit } : {}), edited: true } };
  const current: Record<string, FieldText> = {};
  for (const [id, p] of Object.entries(params)) if (p.text !== undefined) current[id] = { text: p.text, ...(p.unit ? { unit: p.unit } : {}) };
  for (const [id, t] of Object.entries(linkedTexts(fields, current, ident))) params[id] = { ...t, edited: true };
  return { ...d, params };
}

/** Outra unidade de exibição: o texto é convertido e o valor não muda. */
export function changeUnit(d: DialogDraft, fields: readonly ParamField[], ident: string, unit: string): DialogDraft {
  const f = fieldOf(fields, ident);
  if (!f) return d;
  const now = shownParam(f, d.params[ident]);
  const text = now.mixed ? undefined : convertShown({ ...f, ...(now.unit ? { unit: now.unit } : {}) }, now.text, unit);
  return { ...d, params: { ...d.params, [ident]: { ...(text === undefined ? {} : { text }), unit, edited: d.params[ident]?.edited ?? false } } };
}

/** Erro do campo, se o usuário digitou algo inválido. */
export function paramError(f: ParamField, edit: ParamEdit | undefined): string | undefined {
  if (!edit?.edited || edit.text === undefined) return undefined;
  const r = parseField(f, edit.text, edit.unit ?? f.unit);
  return r.ok ? undefined : r.error;
}

export type Finished = { ok: true; changes: ComponentChanges } | { ok: false; ident: string; error: string; tab: 'parameters' | 'drawing' };

/** Mudanças prontas para gravar, ou o primeiro parâmetro inválido. */
export function finish(d: DialogDraft, fields: readonly ParamField[]): Finished {
  const params = new Map<string, { value: string; unit?: string }>();
  for (const [ident, edit] of Object.entries(d.params)) {
    const f = fieldOf(fields, ident);
    if (!f || !edit.edited || edit.text === undefined) continue;
    const r = parseField(f, edit.text, edit.unit ?? f.unit);
    if (!r.ok) return { ok: false, ident, error: r.error, tab: 'parameters' };
    params.set(ident, r.unit === undefined ? { value: r.value } : { value: r.value, unit: r.unit });
  }
  const pose: Partial<Record<PoseKey, number>> = {};
  for (const [key, text] of Object.entries(d.pose) as [PoseKey, string][]) {
    const error = poseError(key, text);
    if (error) return { ok: false, ident: key, error, tab: 'drawing' };
    pose[key] = parseNumber(text) as number;
  }
  return { ok: true, changes: { ...d.changes, ...pose, ...(params.size ? { params } : {}) } };
}
