/** Aba Desenho (5.8): rotação e escalas; uma escala negativa espelha. */
import { Field, Input } from '@fluentui/react-components';
import { type ComponentFields, formatValue } from '@sf/editor';
import { type PoseKey, poseError } from './draft.ts';
import { MIXED, useFormStyles } from './fields.tsx';

const FIELDS: { key: PoseKey; label: string; hint: string }[] = [
  { key: 'rotation', label: 'Rotação (graus, sentido horário)', hint: 'A rotação do desenho não muda a física (5.8).' },
  { key: 'scaleX', label: 'Escala horizontal', hint: 'Negativa espelha na horizontal.' },
  { key: 'scaleY', label: 'Escala vertical', hint: 'Negativa espelha na vertical.' },
];

interface Props {
  fields: ComponentFields;
  pose: Readonly<Partial<Record<PoseKey, string>>>;
  onChange: (pose: Partial<Record<PoseKey, string>>) => void;
}

export function DrawingTab({ fields, pose, onChange }: Props) {
  const styles = useFormStyles();
  return (
    <div className={styles.form}>
      {FIELDS.map(({ key, label, hint }) => {
        const value = fields[key];
        const error = poseError(key, pose[key]);
        return (
          <Field key={key} label={label} {...(error ? { validationState: 'error' as const, validationMessage: error } : { hint })}>
            <Input
              value={pose[key] ?? (value === undefined ? '' : formatValue(value))}
              {...(value === undefined ? { placeholder: MIXED } : {})}
              onChange={(_, d) => onChange({ ...pose, [key]: d.value })}
            />
          </Field>
        );
      })}
    </div>
  );
}
