/**
 * Campos comuns do diálogo do rótulo e da aba de rótulos (3.5, 5.12): o
 * texto, com os rótulos em uso do mesmo tipo como sugestões, e a escolha do
 * principal ao qual o conector fica vinculado.
 */
import { Combobox, Option, Select } from '@fluentui/react-components';
import { LABEL_MAX, type LabelUse } from '@sf/editor';

/** Nome de cada tipo de rótulo (19.4). */
export const LABEL_KIND: Record<string, string> = {
  'electric-label': 'elétrico',
  'prop-electric-label': 'elétrico proporcional',
  'mechanical-label': 'mecânico',
  'rotational-label': 'rotacional',
};

export function LabelInput({ value, options, disabled, onChange, label }: { value: string; options: readonly string[]; disabled?: boolean; onChange: (text: string) => void; label?: string }) {
  const typed = value.trim().toLowerCase();
  const shown = options.filter((o) => !typed || o.toLowerCase().includes(typed));
  return (
    <Combobox
      freeform
      value={value}
      disabled={!!disabled}
      aria-label={label ?? 'Rótulo'}
      input={{ maxLength: LABEL_MAX }}
      selectedOptions={[]}
      onChange={(e) => onChange(e.target.value)}
      onOptionSelect={(_, d) => d.optionText !== undefined && onChange(d.optionText)}
      style={{ minWidth: 0 }}
    >
      {shown.map((o) => (
        <Option key={o}>{o}</Option>
      ))}
    </Combobox>
  );
}

/** "O5.S" do principal escolhido; vazio = sem vínculo. */
export function MainSelect({ value, candidates, onChange, label }: { value: string; candidates: readonly LabelUse[]; onChange: (link: string) => void; label?: string }) {
  const known = !value || candidates.some((c) => `${c.ident}.${c.key}` === value);
  return (
    <Select value={value} aria-label={label ?? 'Principal'} onChange={(_, d) => onChange(d.value)}>
      <option value="">(nenhum)</option>
      {!known && <option value={value}>{`${value} (não existe)`}</option>}
      {candidates.map((c) => (
        <option key={`${c.ident}.${c.key}`} value={`${c.ident}.${c.key}`}>
          {`${c.owner}${c.owner === c.ident ? '' : ` (${c.ident})`}, ${c.key}: ${c.text || 'sem rótulo'}`}
        </option>
      ))}
    </Select>
  );
}
