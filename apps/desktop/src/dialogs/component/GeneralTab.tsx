/** Aba Geral (5.12): componente, identificação e exibição, descrição, listas de peças e camada. */
import { LayerOptions } from '../layers/LayerOptions.tsx';
import { Checkbox, Field, Input, Select, Text } from '@fluentui/react-components';
import type { LayerDef } from '@sf/editor';
import type { CircuitPage } from '@sf/document';
import { type ComponentFields, designationTaken } from '@sf/editor';
import type { GeneralChanges } from './draft.ts';
import { MIXED, tri, useFormStyles } from './fields.tsx';

interface Props {
  page: CircuitPage;
  /** Camadas em vigor na página (5.10). */
  layers: readonly LayerDef[];
  idents: readonly string[];
  fields: ComponentFields;
  changes: GeneralChanges;
  onChange: (c: GeneralChanges) => void;
}

export function GeneralTab({ page, layers, idents, fields, changes, onChange }: Props) {
  const styles = useFormStyles();
  const single = idents.length === 1 ? idents[0] : undefined;
  const designation = changes.designation ?? fields.designation ?? '';
  const taken = single !== undefined && designationTaken(page, single, designation);
  const layer = changes.layer ?? fields.layer;
  const kind = fields.classTitle ?? (fields.count > 1 ? 'Componentes de tipos diferentes' : 'Símbolo sem modelo');
  return (
    <div className={styles.form}>
      <Field label="Componente">
        <Text>{fields.count > 1 ? `${fields.count} componentes: ${kind}` : kind}</Text>
      </Field>
      <div className={styles.row}>
        <Field
          className={styles.grow}
          label="Identificação"
          {...(taken ? { validationState: 'warning' as const, validationMessage: 'Outro componente da página já tem esta identificação.' } : {})}
          {...(single === undefined ? { hint: 'Com vários componentes, cada um mantém a sua.' } : designation === '' ? { hint: 'Vazia, recebe uma identificação automática.' } : {})}
        >
          <Input value={single === undefined ? '' : designation} disabled={single === undefined} onChange={(_, d) => onChange({ ...changes, designation: d.value })} />
        </Field>
        <Checkbox label="Exibir" checked={tri(changes.designationShown ?? fields.designationShown)} onChange={(_, d) => onChange({ ...changes, designationShown: d.checked === true })} />
      </div>
      <Field label="Descrição">
        <Input
          value={changes.description ?? fields.description ?? ''}
          {...(fields.description === undefined ? { placeholder: MIXED } : {})}
          onChange={(_, d) => onChange({ ...changes, description: d.value })}
        />
      </Field>
      <Checkbox label="Mostrar nas listas de peças" checked={tri(changes.partsList ?? fields.partsList)} onChange={(_, d) => onChange({ ...changes, partsList: d.checked === true })} />
      <Field label="Camada">
        <Select value={layer ?? ''} onChange={(_, d) => onChange({ ...changes, layer: d.value })}>
          {layer === undefined && <option value="">{MIXED}</option>}
          <LayerOptions layers={layers} current={layer} />
        </Select>
      </Field>
    </div>
  );
}
