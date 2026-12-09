/**
 * Divisões de página (6.3), só páginas: colunas (topo) e linhas (esquerda)
 * em faixas iguais sobre a folha, com rótulos em números ou letras, primeiro
 * item e sentido. Rótulos livres e divisões ajustadas com o mouse ficam
 * como estão enquanto o eixo não for mudado aqui (só acompanham o tamanho
 * da folha). O eixo que o quadro de desenho mostra vale e aparece só para ver.
 */
import { Checkbox, Field, Input, Select } from '@fluentui/react-components';
import { type DivisionAxis, divisionLabels, type DivisionLabels, divisionStops, firstDivisionItem, guessDivisionLabels } from '@sf/document';
import { useFormStyles } from '../component/fields.tsx';

export interface AxisDraft {
  count: string;
  style: DivisionLabels;
  first: string;
  reverse: boolean;
  /** Mudado no diálogo: as faixas são refeitas. */
  changed: boolean;
  /** Rótulos gravados que não seguem um estilo (mantidos sem mudança). */
  custom: boolean;
}

const MAX_BANDS = 100;

export function axisDraft(axis: DivisionAxis, fallback: DivisionLabels): AxisDraft {
  const n = Math.max(1, axis.stops.length - 1);
  const guess = axis.labels.length ? guessDivisionLabels(axis.labels) : { style: fallback, first: 1, reverse: false };
  const style = guess?.style ?? fallback;
  return { count: String(n), style, first: divisionLabels(1, style, guess?.first ?? 1)[0] ?? '1', reverse: guess?.reverse ?? false, changed: false, custom: !guess };
}

function countOf(d: AxisDraft): number | undefined {
  const n = Number(d.count.trim());
  return Number.isInteger(n) && n >= 1 && n <= MAX_BANDS ? n : undefined;
}

export function axisError(d: AxisDraft): string | undefined {
  if (!d.changed) return undefined;
  if (countOf(d) === undefined) return `Digite uma quantidade de 1 a ${MAX_BANDS}.`;
  if (firstDivisionItem(d.first, d.style) === undefined) return d.style === 'numbers' ? 'O primeiro item é um número.' : `O primeiro item é uma letra ${d.style === 'upper' ? 'maiúscula' : 'minúscula'} (sem I e O).`;
  return undefined;
}

/**
 * O eixo pedido sobre a folha de comprimento `length` (unidades): refeito
 * se mudou, senão o gravado escalado do comprimento antigo para o novo.
 */
export function axisFrom(d: AxisDraft, old: DivisionAxis, length: number, oldLength: number): DivisionAxis {
  if (!d.changed || axisError(d)) {
    const f = oldLength > 0 ? length / oldLength : 1;
    return Math.abs(f - 1) < 1e-9 ? old : { stops: old.stops.map((v) => v * f), labels: old.labels };
  }
  const n = countOf(d) as number;
  return { stops: divisionStops(0, length, 'count', n, 0), labels: divisionLabels(n, d.style, firstDivisionItem(d.first, d.style), d.reverse) };
}

const STYLES: { value: DivisionLabels; label: string }[] = [
  { value: 'numbers', label: 'Números' },
  { value: 'upper', label: 'Letras maiúsculas' },
  { value: 'lower', label: 'Letras minúsculas' },
];

function AxisFields({ title, draft, onChange, fixed }: { title: string; draft: AxisDraft; onChange: (d: AxisDraft) => void; fixed: DivisionAxis | undefined }) {
  const form = useFormStyles();
  if (fixed) {
    const n = Math.max(0, fixed.stops.length - 1);
    return (
      <div className={form.form}>
        <strong>{title}</strong>
        <span className={form.note}>{`Definidas pelo quadro de desenho: ${n} faixa${n === 1 ? '' : 's'} (${fixed.labels.join(', ')}).`}</span>
      </div>
    );
  }
  const set = (patch: Partial<AxisDraft>) => {
    const next = { ...draft, ...patch, changed: true };
    // Trocar o estilo leva o primeiro item para o equivalente (1 ↔ A).
    if (patch.style && patch.style !== draft.style) next.first = divisionLabels(1, patch.style, firstDivisionItem(draft.first, draft.style) ?? 1)[0] ?? '1';
    onChange(next);
  };
  const error = axisError(draft);
  const n = countOf(draft);
  const first = firstDivisionItem(draft.first, draft.style);
  const sample = !draft.changed && draft.custom ? undefined : n !== undefined && first !== undefined ? divisionLabels(n, draft.style, first, draft.reverse) : undefined;
  return (
    <div className={form.form}>
      <strong>{title}</strong>
      <div className={form.row}>
        <Field label="Quantidade" {...(error ? { validationMessage: error } : {})}>
          <Input value={draft.count} onChange={(_, d) => set({ count: d.value })} style={{ width: 80 }} />
        </Field>
        <Field label="Rótulos">
          <Select value={draft.style} onChange={(_, d) => set({ style: d.value as DivisionLabels })}>
            {STYLES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Primeiro item">
          <Input value={draft.first} onChange={(_, d) => set({ first: d.value })} style={{ width: 70 }} />
        </Field>
      </div>
      <Checkbox checked={draft.reverse} onChange={(_, d) => set({ reverse: !!d.checked })} label="Sentido invertido (do fim para o começo)" />
      <span className={form.note}>{sample ? sample.slice(0, 30).join(', ') + (sample.length > 30 ? '…' : '') : 'Rótulos livres ou faixas ajustadas: mantidos enquanto este eixo não mudar.'}</span>
    </div>
  );
}

export interface DivisionsDraft {
  rows: AxisDraft;
  cols: AxisDraft;
}

export function DivisionsForm({ value, onChange, fixed }: { value: DivisionsDraft; onChange: (d: DivisionsDraft) => void; fixed: { rows?: DivisionAxis; cols?: DivisionAxis } }) {
  const form = useFormStyles();
  return (
    <div className={form.form}>
      <span className={form.note}>Linhas e colunas lógicas da página, mostradas nas bordas da janela (Shift+D) e usadas nas referências cruzadas.</span>
      <AxisFields title="Colunas" draft={value.cols} fixed={fixed.cols} onChange={(cols) => onChange({ ...value, cols })} />
      <AxisFields title="Linhas" draft={value.rows} fixed={fixed.rows} onChange={(rows) => onChange({ ...value, rows })} />
    </div>
  );
}
