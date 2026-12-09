/**
 * Inserir interrupção ou potencial em série (6.4): tipo, identificação,
 * representação, mostrar a posição do par e numeração em sequência. OK
 * entra no modo de cliques: cada clique (numa ponta livre de linha, que a
 * interrupção continua, ou no vazio) insere uma; Esc encerra.
 */
import { Button, Checkbox, Combobox, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, Option, Select } from '@fluentui/react-components';
import { DOC_ENUMERATIONS } from '@sf/catalog';
import type { PageEditor } from '@sf/editor';
import { type FormEvent, useMemo, useState } from 'react';
import type { App } from '../../app/app.ts';
import { useFormStyles } from '../component/fields.tsx';

const membersOf = (name: string) => DOC_ENUMERATIONS.find((e) => e.name === name)?.members ?? [];

/** Próxima identificação da série: o número do fim sobe um (P1, P2…); sem número, fica igual (potenciais). */
export function nextInSeries(label: string): string {
  const m = /^(.*?)(\d+)$/.exec(label);
  if (!m) return label;
  const digits = m[2] as string;
  return `${m[1]}${String(Number(digits) + 1).padStart(digits.length, '0')}`;
}

interface Props {
  app: App;
  editor: PageEditor;
  onClose: () => void;
}

export function InsertInterruptionDialog({ app, editor, onClose }: Props) {
  const form = useFormStyles();
  const [kind, setKind] = useState('electric');
  const [label, setLabel] = useState('');
  const [look, setLook] = useState('arrow');
  const [showPair, setShowPair] = useState(true);
  const [series, setSeries] = useState(false);
  /** Identificações livres (sem par) do mesmo tipo no projeto, como sugestões. */
  const free = useMemo(
    () => [...new Set(app.references.rows(editor).filter((r) => r.kind === 'interruption' && r.type === kind && r.partners === 0 && r.label).map((r) => r.label))].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true })),
    [app, editor, kind],
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const params = { kind, look, showPair: String(showPair) };
    let next = label.trim();
    onClose();
    editor.startClicks(
      (at) => {
        editor.insertInterruption(at, params, next || undefined);
        if (series && next) next = nextInSeries(next);
        return true;
      },
      { sticky: true },
    );
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 440, maxWidth: '95vw' }}>
        <form onSubmit={submit}>
          <DialogBody>
            <DialogTitle>Inserir interrupção ou potencial</DialogTitle>
            <DialogContent>
              <div className={form.form}>
                <span className={form.note}>Cada clique insere uma; numa ponta livre de linha, a interrupção continua a linha. Esc encerra.</span>
                <Field label="Tipo">
                  <Select value={kind} onChange={(_, d) => setKind(d.value)}>
                    {membersOf('CadInterruptionKind').map((m) => (
                      <option key={m.name} value={m.name}>
                        {m.label ?? m.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Identificação" hint={free.length ? 'As sugestões são as livres (sem par) deste tipo.' : 'Duas com a mesma identificação e o mesmo tipo formam um par.'}>
                  <Combobox freeform value={label} onInput={(e) => setLabel((e.target as HTMLInputElement).value)} onOptionSelect={(_, d) => setLabel(d.optionValue ?? '')}>
                    {free.map((f) => (
                      <Option key={f} value={f}>
                        {f}
                      </Option>
                    ))}
                  </Combobox>
                </Field>
                <Field label="Representação">
                  <Select value={look} onChange={(_, d) => setLook(d.value)}>
                    {membersOf('CadInterruptionLook').map((m) => (
                      <option key={m.name} value={m.name}>
                        {m.label ?? m.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Checkbox label="Mostrar a posição do par" checked={showPair} onChange={(_, d) => setShowPair(d.checked === true)} />
                <Checkbox label="Numerar em sequência (P1, P2…)" checked={series} onChange={(_, d) => setSeries(d.checked === true)} />
              </div>
            </DialogContent>
            <DialogActions>
              <Button type="submit" appearance="primary">
                Inserir
              </Button>
              <Button onClick={onClose}>Cancelar</Button>
            </DialogActions>
          </DialogBody>
        </form>
      </DialogSurface>
    </Dialog>
  );
}
