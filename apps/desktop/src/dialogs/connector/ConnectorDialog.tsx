/**
 * Diálogo do conector (5.6), aberto com duplo clique num conector:
 * identificação com Exibir, terminação do conector livre (silenciador ou
 * bujão na pneumática, bujão na hidráulica), sentido da terminação e as
 * grandezas exibidas na simulação no modo individual (8.7).
 */
import {
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  Radio,
  RadioGroup,
  Select,
} from '@fluentui/react-components';
import { bindingIndex, type ConnectorTermination } from '@sf/document';
import { componentQuantities, connectorQuantities, type PageEditor, QUANTITIES, terminationsFor } from '@sf/editor';
import { type FormEvent, useState } from 'react';
import { useFormStyles } from '../component/fields.tsx';

const TERMINATION_LABEL: Record<ConnectorTermination, string> = { silencer: 'Silenciador', plug: 'Bujão' };

const TYPE_LABEL: Record<string, string> = {
  pneumatic: 'pneumático',
  hydraulic: 'hidráulico',
  electric: 'elétrico',
  digital: 'digital',
  rotational: 'rotacional',
  grafcet: 'GRAFCET',
};

/** Sentidos da terminação: vazio = para fora do conector. */
const ANGLES: { value: string; label: string }[] = [
  { value: '', label: 'Automático (para fora do conector)' },
  { value: '0', label: 'Para a direita' },
  { value: '90', label: 'Para baixo' },
  { value: '180', label: 'Para a esquerda' },
  { value: '270', label: 'Para cima' },
];

interface Props {
  editor: PageEditor;
  ident: string;
  connectorKey: string;
  onClose: () => void;
}

export function ConnectorDialog({ editor, ident, connectorKey, onClose }: Props) {
  const form = useFormStyles();
  const item = editor.state.scene.components.get(ident);
  const index = item?.connectors.findIndex((c) => c.key === connectorKey) ?? -1;
  const connector = item?.connectors[index];
  const binding = item?.object.connectors[bindingIndex(item.object.connectors, connectorKey)];
  const [text, setText] = useState(binding?.designation ?? '');
  const [shown, setShown] = useState(binding?.showDesignation ?? false);
  const [termination, setTermination] = useState<ConnectorTermination | ''>(binding?.termination ?? '');
  const [angle, setAngle] = useState(binding?.terminationAngle === undefined ? '' : String(binding.terminationAngle));
  const [values, setValues] = useState<readonly string[]>(binding?.showValues ?? []);
  const [error, setError] = useState<string>();
  if (!item || !connector) return null;

  const allowed = terminationsFor(connector.type);
  const wired = !connector.termination && editor.state.scene.attached.has(`${ident}.${connectorKey}`);
  const internal = item.symbol.connectors[index]?.designation;
  const owner = item.object.dki?.designation?.value ?? ident;
  const offered = new Set([...connectorQuantities(connector.type), ...componentQuantities(item.object.objectRef).map((q) => q.key)]);
  const kinds = QUANTITIES.filter((q) => offered.has(q.key));
  const why = !allowed.length ? 'Este tipo de conector não tem terminação.' : wired ? 'Só no conector livre: remova a linha para pôr uma terminação.' : undefined;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next = {
      designation: text.trim() || undefined,
      showDesignation: shown || undefined,
      termination: termination || undefined,
      terminationAngle: termination && angle !== '' ? Number(angle) : undefined,
      showValues: values.length ? QUANTITIES.map((q) => q.key).filter((k) => values.includes(k)) : undefined,
    };
    const same =
      next.designation === binding?.designation &&
      next.showDesignation === (binding?.showDesignation || undefined) &&
      next.termination === binding?.termination &&
      next.terminationAngle === binding?.terminationAngle &&
      (next.showValues ?? []).join(' ') === (binding?.showValues ?? []).join(' ');
    try {
      if (!same) editor.applyConnectorProperties(ident, connectorKey, next);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 460, maxWidth: '95vw' }}>
        <form onSubmit={submit}>
          <DialogBody>
            <DialogTitle>{`Conector ${connector.name} de ${owner}`}</DialogTitle>
            <DialogContent>
              <div className={form.form}>
                <span className={form.note}>
                  {`Conector ${TYPE_LABEL[connector.type] ?? connector.type}`}
                  {internal ? `, designação ${internal}` : ''}
                </span>
                {error && (
                  <MessageBar intent="error">
                    <MessageBarBody>{error}</MessageBarBody>
                  </MessageBar>
                )}
                <div className={form.row}>
                  <Field label="Identificação" className={form.grow}>
                    <Input value={text} onChange={(_, d) => setText(d.value)} />
                  </Field>
                  <Checkbox label="Exibir" checked={shown} disabled={!text.trim()} onChange={(_, d) => setShown(d.checked === true)} />
                </div>
                <Field label="Terminação" {...(why ? { hint: why } : {})}>
                  <RadioGroup layout="horizontal" value={termination} disabled={!!why} onChange={(_, d) => setTermination(d.value as ConnectorTermination | '')}>
                    <Radio value="" label="Nenhuma" />
                    {allowed.map((t) => (
                      <Radio key={t} value={t} label={TERMINATION_LABEL[t]} />
                    ))}
                  </RadioGroup>
                </Field>
                <Field label="Sentido da terminação">
                  <Select value={angle} disabled={!termination} onChange={(_, d) => setAngle(d.value)}>
                    {ANGLES.map((a) => (
                      <option key={a.value} value={a.value}>
                        {a.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                {kinds.length > 0 && (
                  <Field label="Valores exibidos na simulação" hint="No modo individual de Valores de grandezas. As grandezas do componente aparecem junto a ele.">
                    <div className={form.row}>
                      {kinds.map((q) => (
                        <Checkbox
                          key={q.key}
                          label={q.label}
                          checked={values.includes(q.key)}
                          onChange={(_, d) => setValues(d.checked === true ? [...values, q.key] : values.filter((v) => v !== q.key))}
                        />
                      ))}
                    </div>
                  </Field>
                )}
              </div>
            </DialogContent>
            <DialogActions>
              <Button type="submit" appearance="primary">
                OK
              </Button>
              <Button onClick={onClose}>Cancelar</Button>
            </DialogActions>
          </DialogBody>
        </form>
      </DialogSurface>
    </Dialog>
  );
}
