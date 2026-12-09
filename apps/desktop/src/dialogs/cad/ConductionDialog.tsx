/**
 * Linhas de condução (6.5) e de potencial (6.6). Condução: tipo, número de
 * paralelas e distância, aparência das pontas (derivação ou interrupção) e
 * as identificações das interrupções. Potencial: os potenciais escolhidos
 * (L1, L2, L3, N, PE, +24 V, 0 V), uma linha elétrica para cada, com
 * interrupções nas duas pontas. OK entra no modo de desenho: dois cliques
 * ou clique e arrasto; em sequência, até Esc. As opções ficam para a
 * próxima vez.
 */
import { Button, Checkbox, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, Input, Select } from '@fluentui/react-components';
import { DOC_ENUMERATIONS } from '@sf/catalog';
import type { ConductionOptions, PageEditor } from '@sf/editor';
import { type FormEvent, useState } from 'react';
import { useFormStyles } from '../component/fields.tsx';
import { nextInSeries } from './InsertInterruptionDialog.tsx';

export const POTENTIALS = ['L1', 'L2', 'L3', 'N', 'PE', '+24V', '0V'] as const;

const UNITS_PER_MM = 4;
const membersOf = (name: string) => DOC_ENUMERATIONS.find((e) => e.name === name)?.members ?? [];

interface Memory {
  type: string;
  count: string;
  spacing: string;
  start: 'junction' | 'interruption';
  end: 'junction' | 'interruption';
  names: string;
  look: string;
  sticky: boolean;
  potentials: readonly string[];
}

/** Opções da última vez, na sessão. */
let memory: Memory = { type: 'electric', count: '1', spacing: '6', start: 'junction', end: 'junction', names: '', look: 'arrow', sticky: false, potentials: ['L1', 'L2', 'L3', 'N', 'PE'] };

/** Identificações das paralelas: as digitadas (separadas por vírgula); faltando, a última segue em sequência (P1, P2…). */
export function lineNames(text: string, count: number): string[] {
  const given = text
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const out = given.slice(0, count);
  while (out.length < count && out.length > 0) out.push(nextInSeries(out[out.length - 1] as string));
  return out;
}

interface Props {
  editor: PageEditor;
  potential: boolean;
  onClose: () => void;
}

export function ConductionDialog({ editor, potential, onClose }: Props) {
  const form = useFormStyles();
  const [m, setM] = useState<Memory>(memory);
  const set = (patch: Partial<Memory>) => setM((x) => ({ ...x, ...patch }));
  const count = potential ? m.potentials.length : Math.max(1, Math.min(32, Math.round(Number(m.count) || 1)));
  const spacing = Number(m.spacing.replace(',', '.'));
  const valid = count > 0 && Number.isFinite(spacing) && spacing > 0;
  const interruptions = potential || m.start === 'interruption' || m.end === 'interruption';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    memory = m;
    const names = potential ? POTENTIALS.filter((p) => m.potentials.includes(p)) : lineNames(m.names, count);
    const opts: ConductionOptions & { sticky?: boolean } = {
      type: potential ? 'electric' : m.type,
      count,
      spacing: spacing * UNITS_PER_MM,
      start: potential ? 'interruption' : m.start,
      end: potential ? 'interruption' : m.end,
      ...(names.length ? { names } : {}),
      look: m.look,
      label: potential ? 'Linha de potencial' : 'Linha de condução',
      ...(m.sticky ? { sticky: true } : {}),
    };
    onClose();
    editor.startConductionLines(opts);
  };

  const ends = (value: Memory['start'], onChange: (v: Memory['start']) => void) => (
    <Select value={value} onChange={(_, d) => onChange(d.value as Memory['start'])}>
      <option value="junction">Derivação</option>
      <option value="interruption">Interrupção</option>
    </Select>
  );

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 480, maxWidth: '95vw' }}>
        <form onSubmit={submit}>
          <DialogBody>
            <DialogTitle>{potential ? 'Linhas de potencial' : 'Linha de condução'}</DialogTitle>
            <DialogContent>
              <div className={form.form}>
                <span className={form.note}>Dois cliques, ou clique e arrasto, definem as pontas; a linha fica horizontal ou vertical. As paralelas seguem abaixo ou à direita.</span>
                {potential ? (
                  <Field label="Potenciais">
                    <div className={form.row} style={{ flexWrap: 'wrap' }}>
                      {POTENTIALS.map((p) => (
                        <Checkbox
                          key={p}
                          label={p}
                          checked={m.potentials.includes(p)}
                          onChange={(_, d) => set({ potentials: d.checked ? [...m.potentials, p] : m.potentials.filter((x) => x !== p) })}
                        />
                      ))}
                    </div>
                  </Field>
                ) : (
                  <>
                    <Field label="Tipo">
                      <Select value={m.type} onChange={(_, d) => set({ type: d.value })}>
                        {membersOf('CadInterruptionKind').map((k) => (
                          <option key={k.name} value={k.name}>
                            {k.name === 'electric' ? 'Elétrico' : (k.label ?? k.name)}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <div className={form.row}>
                      <Field label="Ponto inicial" className={form.grow}>
                        {ends(m.start, (v) => set({ start: v }))}
                      </Field>
                      <Field label="Ponto final" className={form.grow}>
                        {ends(m.end, (v) => set({ end: v }))}
                      </Field>
                    </div>
                  </>
                )}
                <div className={form.row}>
                  {!potential && (
                    <Field label="Linhas paralelas">
                      <Input type="number" min={1} max={32} value={m.count} style={{ width: 90 }} onChange={(_, d) => set({ count: d.value })} />
                    </Field>
                  )}
                  <Field label="Distância (mm)" validationState={valid ? 'none' : 'error'}>
                    <Input value={m.spacing} style={{ width: 90 }} onChange={(_, d) => set({ spacing: d.value })} />
                  </Field>
                </div>
                {interruptions && (
                  <>
                    {!potential && (
                      <Field label="Identificações" hint="Uma por paralela, separadas por vírgula; faltando, seguem em sequência. As duas pontas da mesma linha recebem a mesma.">
                        <Input value={m.names} onChange={(_, d) => set({ names: d.value })} />
                      </Field>
                    )}
                    <Field label="Representação das interrupções">
                      <Select value={m.look} onChange={(_, d) => set({ look: d.value })}>
                        {membersOf('CadInterruptionLook').map((k) => (
                          <option key={k.name} value={k.name}>
                            {k.label ?? k.name}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  </>
                )}
                <Checkbox label="Desenhar várias em sequência (Esc encerra)" checked={m.sticky} onChange={(_, d) => set({ sticky: d.checked === true })} />
              </div>
            </DialogContent>
            <DialogActions>
              <Button type="submit" appearance="primary" disabled={!valid}>
                Desenhar
              </Button>
              <Button onClick={onClose}>Cancelar</Button>
            </DialogActions>
          </DialogBody>
        </form>
      </DialogSurface>
    </Dialog>
  );
}
