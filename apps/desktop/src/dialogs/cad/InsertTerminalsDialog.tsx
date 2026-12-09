/**
 * Modo de vários bornes (6.6): régua (escolhida ou nova), numeração manual
 * a partir de um número ou automática (próxima posição livre da régua no
 * projeto), nível e direção. Cada clique numa linha elétrica insere o
 * próximo borne, até Esc.
 */
import { Button, Checkbox, Combobox, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, Input, Option, Radio, RadioGroup, Select } from '@fluentui/react-components';
import { DOC_ENUMERATIONS } from '@sf/catalog';
import { nextFreePosition, type PageEditor, stripList, terminalEntries } from '@sf/editor';
import { type FormEvent, useMemo, useState } from 'react';
import type { App } from '../../app/app.ts';
import { useFormStyles } from '../component/fields.tsx';

const directions = DOC_ENUMERATIONS.find((e) => e.name === 'CadTerminalDirection')?.members ?? [];

interface Props {
  app: App;
  editor: PageEditor;
  onClose: () => void;
}

export function InsertTerminalsDialog({ app, editor, onClose }: Props) {
  const form = useFormStyles();
  const strips = useMemo(() => {
    const p = app.references.projectOf(editor);
    return stripList(terminalEntries(p.sources), p.strips).map((s) => s.name);
  }, [app, editor]);
  const [strip, setStrip] = useState(strips[0] ?? 'X1');
  const [auto, setAuto] = useState(true);
  const [start, setStart] = useState('1');
  const [level, setLevel] = useState('1');
  const [showLevel, setShowLevel] = useState(false);
  const [direction, setDirection] = useState('none');
  const [showDirection, setShowDirection] = useState(false);
  const first = Math.round(Number(start));
  const valid = strip.trim() !== '' && (auto || (Number.isFinite(first) && first >= 1 && first <= 9999));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    const name = strip.trim();
    let manual = first;
    onClose();
    editor.startClicks(
      (at) => {
        const entries = terminalEntries(app.references.projectOf(editor).sources);
        const position = auto ? nextFreePosition(entries, name) : manual;
        const params = { strip: name, position: String(position), level: level || '1', showLevel: String(showLevel), direction, showDirection: String(showDirection) };
        const made = editor.insertTerminal(at, params, name);
        if (made && !auto) manual++;
        return made !== undefined;
      },
      { sticky: true, onLine: true },
    );
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 440, maxWidth: '95vw' }}>
        <form onSubmit={submit}>
          <DialogBody>
            <DialogTitle>Inserir bornes</DialogTitle>
            <DialogContent>
              <div className={form.form}>
                <span className={form.note}>Cada clique numa linha elétrica insere o próximo borne, cortando a linha. Esc encerra.</span>
                <Field label="Régua de bornes" hint="Escolha uma régua do projeto ou digite o nome de uma nova.">
                  <Combobox freeform value={strip} onInput={(e) => setStrip((e.target as HTMLInputElement).value)} onOptionSelect={(_, d) => setStrip(d.optionValue ?? '')}>
                    {strips.map((s) => (
                      <Option key={s} value={s}>
                        {s}
                      </Option>
                    ))}
                  </Combobox>
                </Field>
                <Field label="Numeração">
                  <RadioGroup value={auto ? 'auto' : 'manual'} onChange={(_, d) => setAuto(d.value === 'auto')}>
                    <Radio value="auto" label="Automática (próxima posição livre)" />
                    <Radio value="manual" label="Manual, a partir de" />
                  </RadioGroup>
                </Field>
                <div className={form.row}>
                  <Field label="Primeiro número" validationState={auto || valid ? 'none' : 'error'}>
                    <Input type="number" min={1} max={9999} value={start} disabled={auto} style={{ width: 100 }} onChange={(_, d) => setStart(d.value)} />
                  </Field>
                  <Field label="Nível">
                    <Input type="number" min={1} max={9} value={level} style={{ width: 80 }} onChange={(_, d) => setLevel(d.value)} />
                  </Field>
                  <Checkbox label="Exibir nível" checked={showLevel} onChange={(_, d) => setShowLevel(d.checked === true)} />
                </div>
                <div className={form.row}>
                  <Field label="Direção" className={form.grow}>
                    <Select value={direction} onChange={(_, d) => setDirection(d.value)}>
                      {directions.map((m) => (
                        <option key={m.name} value={m.name}>
                          {m.label ?? m.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Checkbox label="Mostrar direção" checked={showDirection} onChange={(_, d) => setShowDirection(d.checked === true)} />
                </div>
              </div>
            </DialogContent>
            <DialogActions>
              <Button type="submit" appearance="primary" disabled={!valid}>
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
