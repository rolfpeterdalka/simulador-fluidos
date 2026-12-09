/** Página Cotas das opções (4.8): o que as cotas novas recebem (5.13). */
import { Checkbox, Field, Input, Select } from '@fluentui/react-components';
import { ANGLE_UNITS, LENGTH_UNITS } from '@sf/symbols';
import { useState } from 'react';
import type { DimensionSettings } from '../../settings/dimensions.ts';

const parse = (t: string) => Number(t.trim().replace(',', '.'));

export function DimensionsPage({ value: d, onChange, layers }: { value: DimensionSettings; onChange: (v: Partial<DimensionSettings>) => void; layers: readonly { ident: string; name: string }[] }) {
  const [factor, setFactor] = useState(() => String(d.factor).replace('.', ','));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Field label="Camada padrão das cotas">
        <Select value={d.layer} onChange={(_, e) => onChange({ layer: e.value })}>
          <option value="">A camada ativa</option>
          {layers.map((l) => (
            <option key={l.ident} value={l.ident}>
              {l.ident} – {l.name}
            </option>
          ))}
        </Select>
      </Field>
      <Checkbox label="Cota automática (o valor acompanha o comprimento)" checked={d.auto} onChange={(_, e) => onChange({ auto: e.checked === true })} />
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Field label="Unidade de comprimento">
          <Select value={d.lengthUnit} onChange={(_, e) => onChange({ lengthUnit: e.value })}>
            {LENGTH_UNITS.map((u) => (
              <option key={u}>{u}</option>
            ))}
          </Select>
        </Field>
        <Field label="Unidade de ângulo">
          <Select value={d.angleUnit} onChange={(_, e) => onChange({ angleUnit: e.value })}>
            {ANGLE_UNITS.map((u) => (
              <option key={u}>{u}</option>
            ))}
          </Select>
        </Field>
        <Field label="Casas decimais">
          <Select value={String(d.decimals)} onChange={(_, e) => onChange({ decimals: Number(e.value) })}>
            {[0, 1, 2, 3, 4].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </Select>
        </Field>
        <Field label="Fator de escala" validationMessage={parse(factor) > 0 ? '2 para um desenho em 1:2.' : 'Digite um número maior que zero.'}>
          <Input
            style={{ width: 90 }}
            value={factor}
            onChange={(_, e) => {
              setFactor(e.value);
              if (parse(e.value) > 0) onChange({ factor: parse(e.value) });
            }}
          />
        </Field>
      </div>
      <Checkbox label="Mostrar a unidade" checked={d.showUnit} onChange={(_, e) => onChange({ showUnit: e.checked === true })} />
    </div>
  );
}
