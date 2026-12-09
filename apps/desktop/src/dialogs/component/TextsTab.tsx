/**
 * Aba Textos da edição múltipla (5.12): estilo das caixas de texto
 * selecionadas. Campos com valores diferentes ficam indeterminados e só
 * mudam se o usuário mexer neles.
 */
import { Checkbox, Field, Input } from '@fluentui/react-components';
import type { HAlign, TextStyle, VAlign } from '@sf/editor';
import { argbToCss, cssToArgb } from '@sf/symbols';
import { useState } from 'react';
import { ChoiceSelect, ColorField } from '../graphic/controls.tsx';
import { MIXED, tri, useFormStyles } from './fields.tsx';

/** Só os campos mudados; `color` presente e indefinido volta à cor automática. */
export type TextStyleDraft = Partial<TextStyle>;

const FONTS = ['Arial', 'Segoe UI', 'Verdana', 'Times New Roman', 'Courier New', 'Consolas'];
const mm = (units: number) => String(Math.round((units / 4) * 100) / 100).replace('.', ',');
const units = (text: string) => Number(text.replace(',', '.')) * 4;

/** Valor comum a todos, ou indeterminado. */
export function common<T>(list: readonly T[]): { value: T | undefined; mixed: boolean } {
  const first = list[0];
  return { value: first, mixed: list.some((v) => v !== first) };
}

interface Props {
  styles: readonly TextStyle[];
  draft: TextStyleDraft;
  onChange: (draft: TextStyleDraft) => void;
}

export function TextsTab({ styles, draft, onChange }: Props) {
  const form = useFormStyles();
  const pick = <K extends keyof TextStyle>(k: K) => {
    if (k in draft) return { value: draft[k] as TextStyle[K] | undefined, mixed: false };
    return common(styles.map((s) => s[k]));
  };
  const height = pick('height');
  const [heightText, setHeightText] = useState(height.mixed || height.value === undefined ? '' : mm(height.value));
  const font = pick('font');
  const halign = pick('halign');
  const valign = pick('valign');
  const color = pick('color');
  const frame = pick('frame');
  const autoWidth = pick('autoWidth');
  const set = (p: TextStyleDraft) => onChange({ ...draft, ...p });

  return (
    <div className={form.form}>
      <span className={form.note}>{styles.length === 1 ? '1 texto selecionado.' : `${styles.length} textos selecionados.`}</span>
      <div className={form.row}>
        <Field label="Altura (mm)">
          <Input
            value={heightText}
            placeholder={height.mixed ? MIXED : ''}
            onChange={(_, d) => {
              setHeightText(d.value);
              if (units(d.value) > 0) set({ height: units(d.value) });
            }}
            style={{ width: 110 }}
          />
        </Field>
        <ChoiceSelect label="Fonte" options={FONTS.map((f) => ({ value: f, label: f }))} value={font.value ?? ''} mixed={font.mixed} onChange={(v) => set({ font: v })} />
      </div>
      <div className={form.row}>
        <ChoiceSelect
          label="Alinhamento horizontal"
          options={[
            { value: 'left', label: 'Esquerda' },
            { value: 'center', label: 'Centro' },
            { value: 'right', label: 'Direita' },
          ]}
          value={halign.value ?? ''}
          mixed={halign.mixed}
          onChange={(v) => set({ halign: v as HAlign })}
        />
        <ChoiceSelect
          label="Alinhamento vertical"
          options={[
            { value: 'top', label: 'Topo' },
            { value: 'middle', label: 'Meio' },
            { value: 'bottom', label: 'Base' },
          ]}
          value={valign.value ?? ''}
          mixed={valign.mixed}
          onChange={(v) => set({ valign: v as VAlign })}
        />
      </div>
      <ColorField
        label="Cor"
        value={color.value ? argbToCss(color.value) : undefined}
        mixed={color.mixed}
        none="Automática"
        onChange={(c) => set({ color: c ? cssToArgb(c) : undefined })}
      />
      <div className={form.row}>
        <Checkbox label="Moldura" checked={tri(frame.mixed ? undefined : frame.value)} onChange={(_, d) => set({ frame: d.checked === true })} />
        <Checkbox label="Largura automática" checked={tri(autoWidth.mixed ? undefined : autoWidth.value)} onChange={(_, d) => set({ autoWidth: d.checked === true })} />
      </div>
    </div>
  );
}
