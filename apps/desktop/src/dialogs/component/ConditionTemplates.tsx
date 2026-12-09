/**
 * Modelos de condição do monitoramento (12.8): escolher o modelo, o
 * componente (com procura), ajustar os parâmetros e conferir as variáveis e
 * unidades usadas; "Usar" copia a fórmula para o campo.
 */
import { Button, Field, Input, makeStyles, Select, tokens } from '@fluentui/react-components';
import { CONDITION_TEMPLATES, fillTemplate, type Scene, templateComponents, templateVariables } from '@sf/editor';
import { useMemo, useState } from 'react';
import { useFormStyles } from './fields.tsx';

const useStyles = makeStyles({
  box: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS, padding: tokens.spacingHorizontalS, border: `1px solid ${tokens.colorNeutralStroke2}`, borderRadius: tokens.borderRadiusMedium },
  formula: { fontFamily: tokens.fontFamilyMonospace, overflowWrap: 'anywhere' },
  param: { width: '110px' },
});

export function ConditionTemplates({ scene, onUse }: { scene: Scene; onUse: (formula: string) => void }) {
  const styles = useStyles();
  const form = useFormStyles();
  const [id, setId] = useState('');
  const [search, setSearch] = useState('');
  const [component, setComponent] = useState('');
  const [values, setValues] = useState<string[]>([]);
  const template = CONDITION_TEMPLATES.find((t) => t.id === id);
  const all = useMemo(() => (template ? templateComponents(scene, template) : []), [scene, template]);
  const shown = all.filter((c) => `${c.designation} ${c.title}`.toLowerCase().includes(search.trim().toLowerCase()));
  const chosen = shown.find((c) => c.designation === component) ?? shown[0];
  const formula = template && chosen ? fillTemplate(template, chosen.designation, values) : '';

  return (
    <div className={styles.box}>
      <div className={form.row}>
        <Field label="Modelo de condição" className={form.grow}>
          <Select
            value={id}
            onChange={(_, d) => {
              setId(d.value);
              setValues(CONDITION_TEMPLATES.find((t) => t.id === d.value)?.params.map((p) => p.value) ?? []);
            }}
          >
            <option value="">—</option>
            {CONDITION_TEMPLATES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </Select>
        </Field>
        {template && (
          <Field label="Procurar componente" className={form.grow}>
            <Input value={search} onChange={(_, d) => setSearch(d.value)} />
          </Field>
        )}
      </div>
      {template && (
        <>
          <Field label="Componente" {...(all.length ? {} : { validationState: 'warning' as const, validationMessage: 'Nenhum componente com identificação e as variáveis do modelo nesta página.' })}>
            <Select value={chosen?.designation ?? ''} onChange={(_, d) => setComponent(d.value)} disabled={!shown.length}>
              {shown.map((c) => (
                <option key={c.designation} value={c.designation}>
                  {`${c.designation} — ${c.title}`}
                </option>
              ))}
            </Select>
          </Field>
          {template.params.length > 0 && (
            <div className={form.row}>
              {template.params.map((p, k) => (
                <Field key={p.label} label={p.unit ? `${p.label} [${p.unit}]` : p.label}>
                  <Input className={styles.param} value={values[k] ?? p.value} onChange={(_, d) => setValues(Object.assign([...values], { [k]: d.value }))} />
                </Field>
              ))}
            </div>
          )}
          {formula && (
            <>
              <span className={styles.formula}>{formula}</span>
              <span className={form.note}>Variáveis usadas: {templateVariables(formula).join(', ')}</span>
            </>
          )}
          <div>
            <Button disabled={!formula} onClick={() => onUse(formula)}>
              Usar no monitoramento
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
