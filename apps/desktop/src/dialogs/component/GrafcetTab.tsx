/**
 * Aba GRAFCET do diálogo de propriedades (12.2): os campos da etapa, da
 * transição, da ação e da moldura de parcial, com a validação ao digitar —
 * a página é compilada de novo com os textos digitados, e o erro aparece em
 * vermelho junto do campo (sintaxe, variável desconhecida, variável que não
 * pode ser escrita). Os textos gravados são os parâmetros do catálogo; os
 * tipos de etapa vão juntos em `flags` (D108).
 */
import { Checkbox, Field, Input, makeStyles, MessageBar, MessageBarBody, Select, tokens } from '@fluentui/react-components';
import { ACTION, draftIssues, type ElementDraft, formatValue, type PageEditor, type ParamField, PARTIAL, rangeIn, STEP, TRANSITION } from '@sf/editor';
import { ActionType, actionTypeOf, type ChartIssue, readStepFlags, type StepFlags, type StepKind, writeStepFlags } from '@sf/grafcet';
import { useMemo } from 'react';
import { ConditionTemplates } from './ConditionTemplates.tsx';
import { type DialogDraft, paramError, shownParam } from './draft.ts';
import { useFormStyles } from './fields.tsx';

export const GRAFCET_CLASSES: ReadonlySet<string> = new Set([STEP, TRANSITION, ACTION, PARTIAL]);

/** Tamanho da moldura de parcial (parâmetros fora do catálogo, Modelo proposto D108). */
export function partialSizeFields(fields: readonly ParamField[], stored: Readonly<Record<string, string>>): ParamField[] {
  const size = (ident: string, label: string, standard: number): ParamField => ({
    ident,
    label,
    kind: 'real',
    value: (stored[ident] ?? String(standard)).replace('.', ','),
    min: 10,
    max: 2000,
    advanced: false,
    live: false,
    context: fields[0]?.context ?? 'none',
  });
  return [...fields, size('width', 'Largura (mm)', 120), size('height', 'Altura (mm)', 90)];
}

const ACTION_LABEL = ['Atribuição contínua', 'Atribuição condicional', 'Na ativação', 'Na desativação', 'No disparo da transição', 'Em evento', 'Ordem de forçamento'];
const KIND_LABEL: Record<StepKind, string> = { step: 'Etapa', macro: 'Macroetapa (M)', entry: 'Entrada de macroetapa (E)', exit: 'Saída de macroetapa (S)' };

/** Campo do compilador onde cai o erro de cada parâmetro. */
const ISSUE_FIELD: Record<string, ChartIssue['field']> = { name: 'name', condition: 'condition', var: 'variable', allocation: 'allocation', monitoringCondition: 'monitoring', steps: 'forcing' };

const useStyles = makeStyles({
  expr: { fontFamily: tokens.fontFamilyMonospace },
  section: { fontWeight: tokens.fontWeightSemibold, marginTop: tokens.spacingVerticalS },
  scroll: { maxHeight: '380px', overflowY: 'auto', paddingRight: tokens.spacingHorizontalS },
  unit: { width: '90px' },
});

interface Props {
  editor: PageEditor;
  ident: string;
  classId: string;
  fields: readonly ParamField[];
  draft: DialogDraft;
  onText: (ident: string, text: string) => void;
  onUnit: (ident: string, unit: string) => void;
}

export function GrafcetTab({ editor, ident, classId, fields, draft, onText, onUnit }: Props) {
  const styles = useStyles();
  const form = useFormStyles();
  const field = (id: string) => fields.find((f) => f.ident === id);
  const text = (id: string): string => {
    const f = field(id);
    return f ? shownParam(f, draft.params[id]).text : '';
  };
  const typed = useMemo<ElementDraft>(() => Object.fromEntries(Object.entries(draft.params).flatMap(([k, e]) => (e.edited && e.text !== undefined ? [[k, e.text]] : []))), [draft.params]);
  const issues = useMemo(() => (classId === PARTIAL ? [] : draftIssues(editor.state.scene, ident, typed)), [editor, ident, classId, typed]);
  const fieldIssue = (id: string) => {
    const want = ISSUE_FIELD[id];
    return want ? issues.find((i) => i.field === want) : undefined;
  };
  const loose = issues.filter((i) => !Object.values(ISSUE_FIELD).includes(i.field));

  const textField = (id: string, label: string, opts: { hint?: string; expr?: boolean; disabled?: boolean } = {}) => {
    const issue = fieldIssue(id);
    const state = issue ? { validationState: issue.kind === 'warning' ? ('warning' as const) : ('error' as const), validationMessage: issue.message } : opts.hint ? { hint: opts.hint } : {};
    return (
      <Field label={label} {...state}>
        <Input value={text(id)} disabled={opts.disabled ?? false} {...(opts.expr ? { className: styles.expr } : {})} onChange={(_, d) => onText(id, d.value)} />
      </Field>
    );
  };
  const check = (id: string, label: string) => <Checkbox label={label} checked={text(id) === 'true'} onChange={(_, d) => onText(id, d.checked === true ? 'true' : 'false')} />;
  const numberField = (id: string, label: string) => {
    const f = field(id);
    if (!f) return null;
    const now = shownParam(f, draft.params[id]);
    const error = paramError(f, draft.params[id]);
    const { min, max } = rangeIn(f, now.unit);
    const hint = min !== undefined || max !== undefined ? `Faixa: ${min === undefined ? '' : formatValue(min)} a ${max === undefined ? '' : formatValue(max)}${now.unit ? ` ${now.unit}` : ''}` : undefined;
    return (
      <div className={form.row}>
        <Field label={label} className={form.grow} {...(error ? { validationState: 'error' as const, validationMessage: error } : hint ? { hint } : {})}>
          <Input value={now.text} onChange={(_, d) => onText(id, d.value)} />
        </Field>
        {f.units && f.units.length > 1 && now.unit && (
          <Select aria-label={`Unidade de ${label}`} className={styles.unit} value={now.unit} onChange={(_, d) => onUnit(id, d.value)}>
            {f.units.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </Select>
        )}
      </div>
    );
  };

  let body;
  if (classId === STEP) {
    const flags = readStepFlags(text('flags'));
    const setFlags = (change: Partial<StepFlags>) => onText('flags', writeStepFlags({ ...flags, ...change }));
    body = (
      <>
        {textField('name', 'Nome', { hint: 'Numeração automática; a variável da etapa é X seguido do nome.' })}
        <div className={form.row}>
          <Field label="Tipo" className={form.grow}>
            <Select value={flags.kind} onChange={(_, d) => setFlags({ kind: d.value as StepKind })}>
              {(Object.keys(KIND_LABEL) as StepKind[]).map((k) => (
                <option key={k} value={k}>
                  {KIND_LABEL[k]}
                </option>
              ))}
            </Select>
          </Field>
          <Checkbox label="Etapa inicial" checked={flags.initial} onChange={(_, d) => setFlags({ initial: d.checked === true })} />
        </div>
        <Checkbox label="Etapa envolvente" checked={flags.enclosing} onChange={(_, d) => setFlags({ enclosing: d.checked === true })} />
        {textField('enclosedSubs', 'GRAFCETs parciais envolvidos', { hint: 'Nomes separados por vírgula, por exemplo G1, G2.', disabled: !flags.enclosing })}
        <Checkbox label="Ligação de ativação (ativa junto com a envolvente)" checked={flags.activation} onChange={(_, d) => setFlags({ activation: d.checked === true })} />
        {textField('subGrafcet', 'GRAFCET parcial', { hint: 'Só vale fora das molduras: a moldura que contém a etapa decide.' })}
      </>
    );
  } else if (classId === TRANSITION) {
    body = (
      <>
        {textField('condition', 'Condição', { expr: true, hint: 'Por exemplo: -S1 * NOT X3, 2s/X2, [-1A1.x > 50].' })}
        {textField('cond-descr', 'Descrição alternativa')}
        {check('show-cond-descr', 'Mostrar a descrição no lugar da fórmula')}
        {textField('target-info', 'Informação de alvo', { hint: 'Etapa de destino quando a saída não tem linha.' })}
        {textField('subGrafcet', 'GRAFCET parcial', { hint: 'Só vale fora das molduras.' })}
      </>
    );
  } else if (classId === ACTION) {
    const typeField = field('actionType');
    const type = actionTypeOf(text('actionType'));
    const options = typeField?.options?.length ? typeField.options.map((o) => o.value) : ACTION_LABEL.map((_, i) => String(i));
    const forcing = type === ActionType.ForcingControl;
    body = (
      <>
        <Field label="Tipo">
          <Select value={options.find((o) => actionTypeOf(o) === type) ?? ''} onChange={(_, d) => onText('actionType', d.value)}>
            {options.map((o) => (
              <option key={o} value={o}>
                {ACTION_LABEL[actionTypeOf(o)]}
              </option>
            ))}
          </Select>
        </Field>
        {!forcing && textField('var', 'Variável ou saída', { hint: 'Variável interna ou de componente: -K1, -1V1.handL, -R1.r [kΩ].' })}
        {textField('condition', type === ActionType.OnEvent ? 'Evento' : 'Condição', { expr: true })}
        {textField('cond-descr', 'Descrição da condição')}
        {check('show-cond-descr', 'Mostrar a descrição da condição')}
        {!forcing && textField('allocation', 'Alocação', { expr: true, hint: 'Valor atribuído; vazio vale 1.' })}
        {!forcing && textField('alloc-descr', 'Descrição da alocação')}
        {!forcing && check('show-alloc-descr', 'Mostrar a descrição da alocação')}
        {forcing && textField('sub-grafcet', 'GRAFCET parcial forçado', { hint: 'Por exemplo G1.' })}
        {forcing && textField('steps', 'Situação forçada', { hint: 'Etapas separadas por vírgula; vazio desativa todas, * congela, INIT volta à situação inicial.' })}
        <div className={styles.section}>Monitoramento (12.8)</div>
        {textField('monitoringCondition', 'Condição de monitoramento', { expr: true })}
        <ConditionTemplates scene={editor.state.scene} onUse={(formula) => onText('monitoringCondition', formula)} />
        {numberField('toleranceTime', 'Tempo de tolerância')}
        {check('pause_on_false', 'Pausar a simulação quando falhar')}
        {check('sound_on_false', 'Tocar som quando falhar')}
      </>
    );
  } else {
    body = (
      <>
        {textField('name', 'Nome', { hint: 'G seguido do nome; a variável do parcial é XG seguido do nome.' })}
        {numberField('width', 'Largura (mm)')}
        {numberField('height', 'Altura (mm)')}
      </>
    );
  }

  return (
    <div className={`${form.form} ${styles.scroll}`}>
      {loose.length > 0 && (
        <MessageBar intent="warning">
          <MessageBarBody>{loose.map((i) => i.message).join('; ')}</MessageBarBody>
        </MessageBar>
      )}
      {body}
    </div>
  );
}
