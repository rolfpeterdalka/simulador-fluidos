/**
 * Formulário de um grupo herdável (4.8, 6.1): os campos de `GROUP_FIELDS`,
 * com faixa e unidade nos números. Com `inherit`, a chave Herdar no topo e,
 * ligada, os valores herdados sem edição.
 */
import { Checkbox, Field, Input, Select, Switch } from '@fluentui/react-components';
import type { InheritableGroup, PropertyValue } from '@sf/document';
import { applyFluid, changeUnit, fieldError, GROUP_FIELDS, type GroupDraft, type GroupState, isOn, matchFluid, rangeText, unitsOf } from '../../settings/group-fields.ts';
import { FLUIDS } from '../../settings/settings.ts';
import { useFormStyles } from '../component/fields.tsx';

interface Props {
  group: InheritableGroup;
  draft: GroupDraft;
  onChange: (draft: GroupDraft) => void;
  /** Herdar (6.1): `label` diz de onde; ligado, mostra `inherited` sem editar. */
  inherit?: { on: boolean; label: string; inherited: GroupDraft; onToggle: (on: boolean) => void };
}

export function PropertyGroupForm({ group, draft, onChange, inherit }: Props) {
  const form = useFormStyles();
  const locked = inherit?.on === true;
  const shown = locked ? inherit.inherited : draft;
  const set = (ident: string, v: PropertyValue) => onChange({ ...draft, [ident]: v });
  const fluid = group === 'physical-fluid-properties' ? (matchFluid(shown) ?? '') : undefined;
  return (
    <div className={form.form}>
      {inherit && <Switch checked={inherit.on} label={inherit.label} onChange={(_, d) => inherit.onToggle(d.checked)} />}
      {fluid !== undefined && (
        <Field label="Tipo de fluido">
          <Select value={fluid} disabled={locked} onChange={(_, d) => d.value && onChange(applyFluid(draft, d.value))}>
            <option value="">Personalizado</option>
            {FLUIDS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </Select>
        </Field>
      )}
      {GROUP_FIELDS[group].map((f) => {
        const v = shown[f.ident] ?? { value: '' };
        if (f.kind === 'bool') return <Checkbox key={f.ident} label={f.label} checked={isOn(v)} disabled={locked} onChange={(_, d) => set(f.ident, { value: d.checked === true ? 'true' : 'false' })} />;
        if (f.kind === 'choice')
          return (
            <Field key={f.ident} label={f.label}>
              <Select value={v.value.trim()} disabled={locked} onChange={(_, d) => set(f.ident, { value: d.value })}>
                {f.choices.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </Field>
          );
        const error = locked ? undefined : fieldError(f, v);
        return (
          <Field key={f.ident} label={f.label} {...(error ? { validationMessage: error } : { hint: `Faixa: ${rangeText(f, v.unit)}` })}>
            <div className={form.row}>
              <Input aria-label={f.label} value={v.value} disabled={locked} style={{ width: 140 }} onChange={(_, d) => set(f.ident, { ...v, value: d.value })} />
              {f.kind === 'quantity' && (
                <Select aria-label={`Unidade: ${f.label}`} value={v.unit ?? ''} disabled={locked} onChange={(_, d) => set(f.ident, changeUnit(f, v, d.value))}>
                  {unitsOf(f, v.unit).map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </Select>
              )}
            </div>
          </Field>
        );
      })}
    </div>
  );
}

/** Abas dos grupos herdáveis nos diálogos de propriedades (6.1). */
export const GROUP_TABS: readonly { group: InheritableGroup; label: string }[] = [
  { group: 'simulation-properties', label: 'Simulação' },
  { group: 'grafcet-properties', label: 'GRAFCET' },
  { group: 'physical-env-properties', label: 'Ambiente' },
  { group: 'physical-fluid-properties', label: 'Fluido' },
];

/** Um grupo herdável com a chave Herdar; `from` diz de onde vem o herdado. */
export function GroupStateForm({ group, state, from, onChange }: { group: InheritableGroup; state: GroupState; from: string; onChange: (s: GroupState) => void }) {
  return (
    <PropertyGroupForm
      group={group}
      draft={state.draft}
      onChange={(draft) => onChange({ ...state, draft, changed: true })}
      inherit={{ on: state.inherit, label: `Herdar ${from}`, inherited: state.inherited, onToggle: (on) => onChange({ ...state, inherit: on, changed: true }) }}
    />
  );
}
