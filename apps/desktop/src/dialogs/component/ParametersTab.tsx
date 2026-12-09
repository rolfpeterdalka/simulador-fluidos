/**
 * Aba Parâmetros (5.12): os parâmetros da classe (Anexo A) com a unidade de
 * exibição, a faixa e a validação ao digitar. Os avançados (19.5
 * `user-level` 2) e os de texto ficam atrás de "Mostrar avançados".
 */
import { Checkbox, Field, Input, makeStyles, Select, Switch, tokens } from '@fluentui/react-components';
import { formatValue, type ParamField, rangeIn } from '@sf/editor';
import { type DialogDraft, paramError, shownParam } from './draft.ts';
import { MIXED, useFormStyles } from './fields.tsx';

const useStyles = makeStyles({
  list: {
    display: 'grid',
    gridTemplateColumns: 'minmax(180px, 1fr) minmax(140px, 200px) 110px',
    columnGap: tokens.spacingHorizontalM,
    rowGap: tokens.spacingVerticalS,
    alignItems: 'start',
    maxHeight: '360px',
    overflowY: 'auto',
    paddingRight: tokens.spacingHorizontalS,
  },
  label: { paddingTop: '6px', overflowWrap: 'anywhere' },
  ident: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200 },
});

interface Props {
  fields: readonly ParamField[];
  draft: DialogDraft;
  advanced: boolean;
  onAdvanced: (on: boolean) => void;
  onText: (ident: string, text: string) => void;
  onUnit: (ident: string, unit: string) => void;
}

const isAdvanced = (f: ParamField) => f.advanced || f.kind === 'string';

function range(f: ParamField, unit: string | undefined): string | undefined {
  const { min, max } = rangeIn(f, unit);
  if (min === undefined && max === undefined) return undefined;
  const lo = min === undefined ? '' : formatValue(min);
  const hi = max === undefined ? '' : formatValue(max);
  return `Faixa: ${lo} a ${hi}${unit ? ` ${unit}` : ''}`;
}

export function ParametersTab({ fields, draft, advanced, onAdvanced, onText, onUnit }: Props) {
  const styles = useStyles();
  const form = useFormStyles();
  const hidden = fields.filter(isAdvanced).length;
  const shown = advanced ? fields : fields.filter((f) => !isAdvanced(f));
  return (
    <div className={form.form}>
      {hidden > 0 && <Switch label={`Mostrar avançados (${hidden})`} checked={advanced} onChange={(_, d) => onAdvanced(d.checked)} />}
      {shown.length === 0 && <span className={form.note}>Nenhum parâmetro básico.</span>}
      <div className={styles.list}>
        {shown.map((f) => {
          const edit = draft.params[f.ident];
          const now = shownParam(f, edit);
          const error = paramError(f, edit);
          return (
            <Row key={f.ident} f={f} text={now.text} unit={now.unit} mixed={now.mixed} error={error} onText={onText} onUnit={onUnit} labelClass={styles.label} identClass={styles.ident} />
          );
        })}
      </div>
    </div>
  );
}

interface RowProps {
  f: ParamField;
  text: string;
  unit: string | undefined;
  mixed: boolean;
  error: string | undefined;
  onText: (ident: string, text: string) => void;
  onUnit: (ident: string, unit: string) => void;
  labelClass: string;
  identClass: string;
}

function Row({ f, text, unit, mixed, error, onText, onUnit, labelClass, identClass }: RowProps) {
  const hint = range(f, unit);
  const id = `param-${f.ident}`;
  let control;
  if (f.kind === 'boolean') {
    control = <Checkbox id={id} checked={mixed ? 'mixed' : text === 'true'} onChange={(_, d) => onText(f.ident, d.checked === true ? 'true' : 'false')} />;
  } else if (f.kind === 'enum') {
    control = (
      <Select id={id} value={mixed ? '' : text} onChange={(_, d) => onText(f.ident, d.value)}>
        {mixed && <option value="">{MIXED}</option>}
        {(f.options ?? []).map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    );
  } else {
    control = <Input id={id} value={text} {...(mixed ? { placeholder: MIXED } : {})} onChange={(_, d) => onText(f.ident, d.value)} />;
  }
  return (
    <>
      <label htmlFor={id} className={labelClass}>
        {f.label}
        {f.label !== f.ident && <div className={identClass}>{f.ident}</div>}
      </label>
      <Field {...(error ? { validationState: 'error' as const, validationMessage: error } : hint ? { hint } : {})}>{control}</Field>
      <div>
        {f.units && f.units.length > 1 && unit ? (
          <Select aria-label={`Unidade de ${f.label}`} value={unit} onChange={(_, d) => onUnit(f.ident, d.value)}>
            {f.units.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </Select>
        ) : (
          <span className={labelClass}>{unit ?? ''}</span>
        )}
      </div>
    </>
  );
}
