/**
 * Campos comuns dos diálogos de elementos gráficos e de texto (5.11). Com
 * `mixed` (edição múltipla, 5.12), o campo mostra "(vários valores)" até o
 * usuário escolher um valor.
 */
import { Field, Select } from '@fluentui/react-components';
import type { Choice } from '../../app/commands.ts';
import { MIXED, useFormStyles } from '../component/fields.tsx';
import { COLOR_OPTIONS, hexOf } from './stroke-options.ts';

const MIXED_VALUE = '\u0000mixed';

export function ChoiceSelect({
  label,
  options,
  value,
  onChange,
  disabled,
  mixed,
}: {
  label: string;
  options: readonly Choice[];
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  mixed?: boolean;
}) {
  return (
    <Field label={label}>
      <Select value={mixed ? MIXED_VALUE : value} disabled={!!disabled} onChange={(_, d) => d.value !== MIXED_VALUE && onChange(d.value)}>
        {mixed && <option value={MIXED_VALUE}>{MIXED}</option>}
        {!mixed && !options.some((o) => o.value === value) && <option value={value}>{value}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </Field>
  );
}

/** Cor da lista ou outra qualquer pelo seletor do sistema; vazia: `none`. */
export function ColorField({ label, value, none, onChange, mixed }: { label: string; value: string | undefined; none: string; onChange: (v: string | undefined) => void; mixed?: boolean }) {
  const form = useFormStyles();
  const known = COLOR_OPTIONS.some((o) => o.value && o.value === value);
  const shown = mixed ? MIXED_VALUE : value === undefined ? '' : known ? value : 'other';
  return (
    <div className={form.row}>
      <Field label={label} className={form.grow}>
        <Select
          value={shown}
          onChange={(_, d) => {
            if (d.value === MIXED_VALUE) return;
            onChange(d.value === '' ? undefined : d.value === 'other' ? hexOf(value ?? '#000000') : d.value);
          }}
        >
          {mixed && <option value={MIXED_VALUE}>{MIXED}</option>}
          <option value="">{none}</option>
          {COLOR_OPTIONS.filter((o) => o.value).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
          <option value="other">Outra cor</option>
        </Select>
      </Field>
      <input type="color" aria-label={`${label}: outra cor`} value={hexOf(value ?? '#000000')} disabled={mixed || value === undefined} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
