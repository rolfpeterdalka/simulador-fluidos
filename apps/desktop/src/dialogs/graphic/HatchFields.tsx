/**
 * Hachura dos elementos gráficos fechados (5.11): até dois padrões
 * combinados, cada um com cor, estilo, espessura, ângulo e espaçamento, e a
 * opção de girar e escalar a hachura com o objeto.
 */
import { Checkbox, Field, Input } from '@fluentui/react-components';
import { type Hatch, HATCH_MAX, type Shape } from '@sf/symbols';
import { useFormStyles } from '../component/fields.tsx';
import { ChoiceSelect, ColorField } from './controls.tsx';
import { DASH_OPTIONS, WIDTH_OPTIONS } from './stroke-options.ts';

/** Padrões novos: 45° e, combinado, -45° (quadriculado); 2 mm entre as linhas. */
const NEW_HATCH: readonly Hatch[] = [
  { angle: 45, spacing: 8 },
  { angle: -45, spacing: 8 },
];

const mm = (units: number) => String(units / 4).replace('.', ',');
const parse = (text: string) => Number(text.replace(',', '.'));

/** O elemento com a hachura trocada; sem padrões, sem hachura. */
export function withHatch(s: Shape, hatch: readonly Hatch[], follow: boolean): Shape {
  const out = { ...s };
  delete out.hatch;
  delete out.hatchFollow;
  if (!hatch.length) return out;
  return { ...out, hatch: [...hatch], ...(follow ? { hatchFollow: true } : {}) };
}

export function HatchFields({ shape, onChange }: { shape: Shape; onChange: (s: Shape) => void }) {
  const form = useFormStyles();
  const list = shape.hatch ?? [];
  const follow = shape.hatchFollow === true;
  const set = (i: number, h: Hatch | undefined) => {
    const next = [...list];
    if (h) next[i] = h;
    else next.splice(i, 1);
    onChange(withHatch(shape, next, follow));
  };
  return (
    <div className={form.form}>
      {Array.from({ length: HATCH_MAX }, (_, i) => {
        const h = list[i];
        const enabled = h !== undefined;
        if (i > list.length) return null;
        return (
          <div key={i}>
            <Checkbox label={i === 0 ? 'Hachura' : 'Segundo padrão de hachura'} checked={enabled} onChange={(_, d) => set(i, d.checked ? (NEW_HATCH[i] as Hatch) : undefined)} />
            {h && (
              <div className={form.row}>
                <ColorField label="Cor" value={h.color} none="A do traço" onChange={(color) => set(i, color ? { ...h, color } : (({ color: _, ...rest }) => rest)(h))} />
                <ChoiceSelect label="Estilo" options={DASH_OPTIONS} value={h.dash ?? ''} onChange={(v) => set(i, v ? { ...h, dash: v as NonNullable<Hatch['dash']> } : (({ dash: _, ...rest }) => rest)(h))} />
                <ChoiceSelect label="Espessura" options={WIDTH_OPTIONS} value={String(h.width ?? 1)} onChange={(v) => set(i, { ...h, width: Number(v) })} />
                <Field label="Ângulo (°)">
                  <Input type="number" style={{ width: 80 }} value={String(h.angle)} onChange={(_, d) => Number.isFinite(Number(d.value)) && set(i, { ...h, angle: Number(d.value) })} />
                </Field>
                <Field label="Espaçamento (mm)">
                  <Input style={{ width: 80 }} defaultValue={mm(h.spacing)} onChange={(_, d) => parse(d.value) > 0 && set(i, { ...h, spacing: parse(d.value) * 4 })} />
                </Field>
              </div>
            )}
          </div>
        );
      })}
      {list.length > 0 && <Checkbox label="Girar e escalar a hachura com o objeto" checked={follow} onChange={(_, d) => onChange(withHatch(shape, list, d.checked === true))} />}
    </div>
  );
}
