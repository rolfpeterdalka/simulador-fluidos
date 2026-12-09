/**
 * Propriedades da cota (5.13): cota automática (o valor acompanha o
 * comprimento) ou valor manual, unidade, mostrar unidade, casas decimais,
 * fator de escala e altura do texto; na bandeira, o texto.
 */
import { Checkbox, Field, Input, Select } from '@fluentui/react-components';
import { ANGLE_UNITS, DIM_TEXT, type DimensionShape, dimensionText, LENGTH_UNITS } from '@sf/symbols';
import { useState } from 'react';
import { useFormStyles } from '../component/fields.tsx';

const decimal = (v: number) => String(v).replace('.', ',');
const parse = (t: string) => Number(t.trim().replace(',', '.'));

/** Cota sem o campo dado. */
function without<K extends keyof DimensionShape>(s: DimensionShape, key: K): DimensionShape {
  const out = { ...s };
  delete out[key];
  return out;
}

export function DimensionFields({ shape, scale, onChange }: { shape: DimensionShape; scale: number; onChange: (s: DimensionShape) => void }) {
  const form = useFormStyles();
  const [factor, setFactor] = useState(() => decimal(shape.factor ?? 1));
  const [size, setSize] = useState(() => decimal((shape.size ?? DIM_TEXT) / 4));
  const measured = dimensionText({ ...without(shape, 'text'), showUnit: true }, scale);
  if (shape.mode === 'flag')
    return (
      <div className={form.form}>
        <Field label="Texto da bandeira">
          <Input value={shape.text ?? ''} onChange={(_, d) => onChange({ ...shape, text: d.value })} />
        </Field>
        <Field label="Altura do texto (mm)">
          <Input value={size} style={{ width: 90 }} onChange={(_, d) => (setSize(d.value), parse(d.value) > 0 && onChange({ ...shape, size: parse(d.value) * 4 }))} />
        </Field>
      </div>
    );
  const auto = shape.text === undefined;
  const units: readonly string[] = shape.mode === 'angle' ? ANGLE_UNITS : LENGTH_UNITS;
  return (
    <div className={form.form}>
      <Checkbox
        label="Cota automática (o valor acompanha o comprimento)"
        checked={auto}
        onChange={(_, d) => onChange(d.checked ? without(shape, 'text') : { ...shape, text: dimensionText({ ...without(shape, 'text'), showUnit: false }, scale) })}
      />
      {auto ? (
        <div className={form.note}>Valor medido: {measured}</div>
      ) : (
        <Field label="Valor" hint={`Medido: ${measured}`}>
          <Input value={shape.text ?? ''} onChange={(_, d) => onChange({ ...shape, text: d.value })} />
        </Field>
      )}
      <div className={form.row}>
        <Field label="Unidade">
          <Select value={shape.unit ?? (shape.mode === 'angle' ? '°' : 'mm')} onChange={(_, d) => onChange({ ...shape, unit: d.value })}>
            {units.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Casas decimais">
          <Select value={String(shape.decimals ?? 1)} onChange={(_, d) => onChange({ ...shape, decimals: Number(d.value) })} disabled={!auto}>
            {[0, 1, 2, 3, 4].map((n) => (
              <option key={n} value={String(n)}>
                {n}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Fator de escala" hint="2 para um desenho em 1:2.">
          <Input value={factor} style={{ width: 80 }} disabled={shape.mode === 'angle'} onChange={(_, d) => (setFactor(d.value), parse(d.value) > 0 && onChange(parse(d.value) === 1 ? without(shape, 'factor') : { ...shape, factor: parse(d.value) }))} />
        </Field>
        <Field label="Altura do texto (mm)">
          <Input value={size} style={{ width: 80 }} onChange={(_, d) => (setSize(d.value), parse(d.value) > 0 && onChange({ ...shape, size: parse(d.value) * 4 }))} />
        </Field>
      </div>
      <Checkbox label="Mostrar a unidade" checked={shape.showUnit === true} onChange={(_, d) => onChange(d.checked ? { ...shape, showUnit: true } : without(shape, 'showUnit'))} />
    </div>
  );
}
