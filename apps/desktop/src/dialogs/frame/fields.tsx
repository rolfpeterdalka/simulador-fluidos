/** Campos do editor de quadros (6.2): número com texto próprio e o traço de uma linha do quadro. */
import { Checkbox, Field, Input, Select } from '@fluentui/react-components';
import { argbOf, type FrameLine, type FrameLineType, rgbOf } from '@sf/document';
import { useEffect, useState } from 'react';
import { parseDecimal } from '../../settings/group-fields.ts';
import { useFormStyles } from '../component/fields.tsx';

export const showNumber = (v: number) => String(Math.round(v * 1000) / 1000).replace('.', ',');

/**
 * Número digitado: guarda o texto e só avisa valores válidos (de `min` a
 * `max`); um valor inválido fica marcado no campo e não muda o quadro.
 */
export function NumberField({ label, value, onChange, min = 0, max = 5000, width = 90, integer = false, hint }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; width?: number; integer?: boolean; hint?: string }) {
  const [text, setText] = useState(() => showNumber(value));
  useEffect(() => {
    setText((t) => (parseDecimal(t) === value ? t : showNumber(value)));
  }, [value]);
  const n = parseDecimal(text);
  const ok = n !== undefined && n >= min && n <= max && (!integer || Number.isInteger(n));
  return (
    <Field label={label} {...(hint ? { hint } : {})} {...(ok ? {} : { validationMessage: `De ${showNumber(min)} a ${showNumber(max)}${integer ? ', inteiro' : ''}.` })}>
      <Input
        value={text}
        style={{ width }}
        onChange={(_, d) => {
          setText(d.value);
          const v = parseDecimal(d.value);
          if (v !== undefined && v >= min && v <= max && (!integer || Number.isInteger(v))) onChange(v);
        }}
      />
    </Field>
  );
}

const LINE_TYPES: { value: FrameLineType; label: string }[] = [
  { value: 'solid', label: 'Contínua' },
  { value: 'dash', label: 'Tracejada' },
  { value: 'dot', label: 'Pontilhada' },
  { value: 'dashdot', label: 'Traço e ponto' },
];

/** Linha do quadro: ligada, espessura, tipo e cor. */
export function LineFields({ title, value, onChange }: { title: string; value: FrameLine; onChange: (l: FrameLine) => void }) {
  const form = useFormStyles();
  return (
    <div className={form.row}>
      <Checkbox label={title} checked={value.show} onChange={(_, d) => onChange({ ...value, show: !!d.checked })} style={{ minWidth: 130 }} />
      <NumberField label="Espessura (mm)" value={value.width} min={0.05} max={5} onChange={(width) => onChange({ ...value, width })} />
      <Field label="Tipo">
        <Select value={value.type} onChange={(_, d) => onChange({ ...value, type: d.value as FrameLineType })}>
          {LINE_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Cor">
        <input type="color" aria-label={`${title}: cor`} value={rgbOf(value.color, '#000000')} onChange={(e) => onChange({ ...value, color: argbOf(e.target.value) })} style={{ height: 32, width: 48 }} />
      </Field>
    </div>
  );
}
