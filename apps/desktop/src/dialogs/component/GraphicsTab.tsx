/**
 * Aba Elementos gráficos da edição múltipla (5.12): traço, preenchimento e
 * plano de fundo dos elementos selecionados. Campos com valores diferentes
 * ficam indeterminados e só mudam se o usuário mexer neles.
 */
import { Checkbox } from '@fluentui/react-components';
import { fillable, hasCaps, type StrokeStyle, strokeOf } from '@sf/editor';
import type { Cap, Dash, Shape } from '@sf/symbols';
import { ChoiceSelect, ColorField } from '../graphic/controls.tsx';
import { CAP_OPTIONS, DASH_OPTIONS, WIDTH_OPTIONS } from '../graphic/stroke-options.ts';
import { tri, useFormStyles } from './fields.tsx';
import { common } from './TextsTab.tsx';

export interface GraphicDraft {
  /** Só os atributos de traço mudados; presente e indefinido tira o atributo. */
  stroke?: Partial<StrokeStyle>;
  /** Cor de preenchimento; `null` tira. Vale só para os que podem ser preenchidos. */
  fill?: string | null;
  background?: boolean;
}

interface Props {
  items: readonly { shape: Shape; background: boolean }[];
  draft: GraphicDraft;
  onChange: (draft: GraphicDraft) => void;
}

export function GraphicsTab({ items, draft, onChange }: Props) {
  const form = useFormStyles();
  const strokes = items.map((i) => strokeOf(i.shape));
  const stroke = <K extends keyof StrokeStyle>(k: K) => {
    if (draft.stroke && k in draft.stroke) return { value: draft.stroke[k] as StrokeStyle[K] | undefined, mixed: false };
    return common(strokes.map((s) => s[k]));
  };
  const setStroke = (p: Partial<StrokeStyle>) => onChange({ ...draft, stroke: { ...draft.stroke, ...p } });
  const color = stroke('color');
  const width = stroke('width');
  const dash = stroke('dash');
  const withCaps = items.filter((i) => hasCaps(i.shape));
  const capsOf = (k: 'start' | 'end') => (draft.stroke && k in draft.stroke ? { value: draft.stroke[k], mixed: false } : common(withCaps.map((i) => strokeOf(i.shape)[k])));
  const start = capsOf('start');
  const end = capsOf('end');
  const filled = items.filter((i) => fillable(i.shape));
  const fill = draft.fill !== undefined ? { value: draft.fill ?? undefined, mixed: false } : common(filled.map((i) => i.shape.fill));
  const background = draft.background !== undefined ? { value: draft.background, mixed: false } : common(items.map((i) => i.background));

  return (
    <div className={form.form}>
      <span className={form.note}>{items.length === 1 ? '1 elemento gráfico selecionado.' : `${items.length} elementos gráficos selecionados.`}</span>
      <ColorField label="Cor do traço" value={color.value} mixed={color.mixed} none="Automática" onChange={(c) => setStroke({ color: c })} />
      <div className={form.row}>
        <ChoiceSelect label="Espessura" options={WIDTH_OPTIONS} value={String(width.value ?? 1)} mixed={width.mixed} onChange={(v) => setStroke({ width: Number(v) })} />
        <ChoiceSelect label="Estilo" options={DASH_OPTIONS} value={dash.value ?? ''} mixed={dash.mixed} onChange={(v) => setStroke({ dash: (v || undefined) as Dash | undefined })} />
      </div>
      {withCaps.length > 0 && (
        <div className={form.row}>
          <ChoiceSelect label="Início" options={CAP_OPTIONS} value={start.value ?? ''} mixed={start.mixed} onChange={(v) => setStroke({ start: (v || undefined) as Cap | undefined })} />
          <ChoiceSelect label="Fim" options={CAP_OPTIONS} value={end.value ?? ''} mixed={end.mixed} onChange={(v) => setStroke({ end: (v || undefined) as Cap | undefined })} />
        </div>
      )}
      {filled.length > 0 && (
        <ColorField label={filled.length < items.length ? 'Preenchimento (dos fechados)' : 'Preenchimento'} value={fill.value} mixed={fill.mixed} none="Sem preenchimento" onChange={(c) => onChange({ ...draft, fill: c ?? null })} />
      )}
      <Checkbox label="Plano de fundo (atrás das linhas e dos símbolos)" checked={tri(background.mixed ? undefined : background.value)} onChange={(_, d) => onChange({ ...draft, background: d.checked === true })} />
    </div>
  );
}
