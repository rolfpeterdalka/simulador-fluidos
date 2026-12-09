/**
 * Tamanho do desenho e módulo (6.1): formato da lista ou dimensões livres,
 * orientação, e o módulo M das normas de símbolos (mudar M reescala os
 * símbolos existentes, não o quadro). Os campos guardam o texto digitado;
 * a conversão para número é na hora de aplicar.
 */
import { Button, Field, Input, Radio, RadioGroup, Select } from '@fluentui/react-components';
import { PAPER_FORMATS, paperFormatOf } from '@sf/document';
import { parseDecimal } from '../../settings/group-fields.ts';
import { useFormStyles } from '../component/fields.tsx';

export interface SheetSize {
  width: number;
  height: number;
}

export interface SizeDraft {
  width: string;
  height: string;
}

const show = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',');

export const sizeDraft = (s: SheetSize): SizeDraft => ({ width: show(s.width), height: show(s.height) });

/** Limites aceitos para a folha, em mm. */
const MIN_MM = 20;
const MAX_MM = 5000;

/** Dimensões válidas ou undefined. */
export function parseSize(d: SizeDraft): SheetSize | undefined {
  const w = parseDecimal(d.width);
  const h = parseDecimal(d.height);
  const ok = (v: number | undefined): v is number => v !== undefined && v >= MIN_MM && v <= MAX_MM;
  return ok(w) && ok(h) ? { width: w, height: h } : undefined;
}

export const sizeError = (d: SizeDraft): string | undefined => (parseSize(d) ? undefined : `Digite largura e altura de ${MIN_MM} a ${MAX_MM} mm.`);

const FREE = 'free';

export function SizeForm({ value, onChange, frame }: { value: SizeDraft; onChange: (d: SizeDraft) => void; frame?: SheetSize }) {
  const form = useFormStyles();
  const size = parseSize(value);
  const format = size ? paperFormatOf(size.width, size.height) : undefined;
  const landscape = size ? size.width > size.height : false;
  const error = sizeError(value);

  const setFormat = (id: string) => {
    const f = PAPER_FORMATS.find((p) => p.id === id);
    if (f) onChange(sizeDraft(landscape ? { width: f.height, height: f.width } : f));
  };
  const setLandscape = (l: boolean) => {
    if (size && l !== landscape) onChange({ width: value.height, height: value.width });
  };
  const differs = frame && size && (Math.abs(frame.width - size.width) > 0.5 || Math.abs(frame.height - size.height) > 0.5);

  return (
    <div className={form.form}>
      <div className={form.row}>
        <Field label="Formato" style={{ minWidth: 180 }}>
          <Select value={format?.id ?? FREE} onChange={(_, d) => setFormat(d.value)}>
            {PAPER_FORMATS.map((f) => (
              <option key={f.id} value={f.id}>
                {`${f.label} (${show(f.width)} × ${show(f.height)} mm)`}
              </option>
            ))}
            <option value={FREE}>Dimensões livres</option>
          </Select>
        </Field>
        <Field label="Orientação">
          <RadioGroup layout="horizontal" value={landscape ? 'landscape' : 'portrait'} onChange={(_, d) => setLandscape(d.value === 'landscape')}>
            <Radio value="portrait" label="Retrato" />
            <Radio value="landscape" label="Paisagem" />
          </RadioGroup>
        </Field>
      </div>
      <div className={form.row}>
        <Field label="Largura (mm)" {...(error ? { validationMessage: error } : {})}>
          <Input value={value.width} onChange={(_, d) => onChange({ ...value, width: d.value })} style={{ width: 120 }} />
        </Field>
        <Field label="Altura (mm)">
          <Input value={value.height} onChange={(_, d) => onChange({ ...value, height: d.value })} style={{ width: 120 }} />
        </Field>
      </div>
      {differs && frame && (
        <div className={form.row}>
          <span className={form.note}>{`O quadro de desenho pede ${show(frame.width)} × ${show(frame.height)} mm.`}</span>
          <Button size="small" onClick={() => onChange(sizeDraft(frame))}>
            Usar o tamanho do quadro
          </Button>
        </div>
      )}
    </div>
  );
}

/** Módulo M aceito, em mm. */
export function parseModule(text: string): number | undefined {
  const m = parseDecimal(text);
  return m !== undefined && m >= 0.5 && m <= 10 ? m : undefined;
}

export function ModuleForm({ value, onChange, before }: { value: string; onChange: (v: string) => void; before: number }) {
  const form = useFormStyles();
  const m = parseModule(value);
  return (
    <div className={form.form}>
      <Field label="Módulo M (mm)" hint="Tamanho do módulo das normas de símbolos; padrão 1,5 mm." {...(m === undefined ? { validationMessage: 'Digite um valor de 0,5 a 10 mm.' } : {})}>
        <Input value={value} onChange={(_, d) => onChange(d.value)} style={{ width: 120 }} />
      </Field>
      {m !== undefined && Math.abs(m - before) > 1e-9 && <span className={form.note}>{`Os símbolos da página serão reescalados por ${show(m / before)}; o quadro não muda.`}</span>}
    </div>
  );
}
