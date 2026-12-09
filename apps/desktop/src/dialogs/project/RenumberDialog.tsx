/**
 * Renumerar páginas (4.4): prefixo, número inicial, sufixo, quantidade de
 * dígitos com zeros à esquerda e "somente este nó" (sem ela, as subpastas
 * também). Cada número vai para a página numa entrada de desfazer dela.
 */
import { Button, Checkbox, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, Input } from '@fluentui/react-components';
import type { TreeFolder } from '@sf/document';
import { type FormEvent, useState } from 'react';
import type { App } from '../../app/app.ts';
import { useFormStyles } from '../component/fields.tsx';

const whole = (text: string, max: number): number | undefined => {
  const t = text.trim();
  return /^\d+$/.test(t) && Number(t) <= max ? Number(t) : undefined;
};

export function RenumberDialog({ app, folder, onClose }: { app: App; folder: TreeFolder; onClose: () => void }) {
  const form = useFormStyles();
  const [prefix, setPrefix] = useState('');
  const [start, setStart] = useState('1');
  const [suffix, setSuffix] = useState('');
  const [digits, setDigits] = useState('1');
  const [only, setOnly] = useState(false);
  const startValue = whole(start, 999999);
  const digitsValue = whole(digits, 9);
  const digitsOk = digitsValue !== undefined && digitsValue >= 1;
  const sample = startValue !== undefined && digitsOk ? `${prefix}${String(startValue).padStart(digitsValue, '0')}${suffix}` : '';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (startValue === undefined || !digitsOk) return;
    app.project.renumber(folder, { prefix, start: startValue, suffix, digits: digitsValue, onlyThisNode: only });
    onClose();
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 420, maxWidth: '95vw' }}>
        <form onSubmit={submit}>
          <DialogBody>
            <DialogTitle>Renumerar páginas</DialogTitle>
            <DialogContent>
              <div className={form.form}>
                <div className={form.row}>
                  <Field label="Prefixo" className={form.grow}>
                    <Input value={prefix} onChange={(_, d) => setPrefix(d.value)} />
                  </Field>
                  <Field label="Número inicial" {...(startValue === undefined ? { validationMessage: 'Número inteiro.' } : {})}>
                    <Input value={start} style={{ width: 110 }} onChange={(_, d) => setStart(d.value)} />
                  </Field>
                  <Field label="Sufixo" className={form.grow}>
                    <Input value={suffix} onChange={(_, d) => setSuffix(d.value)} />
                  </Field>
                </div>
                <Field label="Quantidade de dígitos" hint="Zeros à esquerda até completar." {...(digitsOk ? {} : { validationMessage: 'De 1 a 9.' })}>
                  <Input value={digits} style={{ width: 80 }} onChange={(_, d) => setDigits(d.value)} />
                </Field>
                <Checkbox label="Somente este nó (sem as subpastas)" checked={only} onChange={(_, d) => setOnly(d.checked === true)} />
                <div className={form.note}>{sample ? `Primeira página: ${sample}` : ' '}</div>
              </div>
            </DialogContent>
            <DialogActions>
              <Button type="submit" appearance="primary" disabled={!sample}>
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
