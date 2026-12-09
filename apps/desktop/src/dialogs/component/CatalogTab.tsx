/** Aba Dados de catálogo (5.12): número de peça, tipo e fabricante. */
import { Field, Input } from '@fluentui/react-components';
import type { ComponentFields } from '@sf/editor';
import type { GeneralChanges } from './draft.ts';
import { MIXED, useFormStyles } from './fields.tsx';

type Key = 'partNumber' | 'type' | 'supplier';

const FIELDS: { key: Key; label: string }[] = [
  { key: 'partNumber', label: 'Número de peça' },
  { key: 'type', label: 'Tipo' },
  { key: 'supplier', label: 'Fabricante' },
];

export function CatalogTab({ fields, changes, onChange }: { fields: ComponentFields; changes: GeneralChanges; onChange: (c: GeneralChanges) => void }) {
  const styles = useFormStyles();
  return (
    <div className={styles.form}>
      {FIELDS.map(({ key, label }) => (
        <Field key={key} label={label}>
          <Input value={changes[key] ?? fields[key] ?? ''} {...(fields[key] === undefined ? { placeholder: MIXED } : {})} onChange={(_, d) => onChange({ ...changes, [key]: d.value })} />
        </Field>
      ))}
    </div>
  );
}
