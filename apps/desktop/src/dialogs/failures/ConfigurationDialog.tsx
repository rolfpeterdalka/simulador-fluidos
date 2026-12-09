/**
 * Uma configuração de falha (11.2): título único, descrição (faixa da
 * simulação), comentário, modo de reparo, cores da faixa, animação das
 * linhas, duração da marca de resultado e as listas de objetos sem defeito e
 * com defeito, com a falha de cada um e os parâmetros dela.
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
  makeStyles,
  Radio,
  RadioGroup,
  Select,
  Textarea,
  tokens,
} from '@fluentui/react-components';
import { ArrowLeftRegular, ArrowRightRegular } from '@fluentui/react-icons';
import { getClass } from '@sf/catalog';
import {
  argbOf,
  type ComponentFailure,
  DEFAULT_DEFECT_COLOR,
  DEFAULT_INTACT_COLOR,
  type FailureConfiguration,
  RESULT_NEVER,
  RESULT_PERMANENT,
  type RepairMode,
  repairModeOf,
  resultSeconds,
  rgbOf,
  suppressesLineAnimation,
} from '@sf/document';
import type { PageEditor } from '@sf/editor';
import { type FormEvent, useMemo, useState } from 'react';
import { failureChoices } from '../../sim/faults.ts';
import { useFormStyles } from '../component/fields.tsx';
import { type Candidate, candidateOf, failureCandidates } from './candidates.ts';

const useStyles = makeStyles({
  surface: { width: '880px', maxWidth: '96vw' },
  grid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: tokens.spacingHorizontalL },
  lists: { display: 'grid', gridTemplateColumns: '1fr auto 1.4fr', gap: tokens.spacingHorizontalS, alignItems: 'center' },
  list: {
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusMedium,
    height: '220px',
    overflowY: 'auto',
    padding: tokens.spacingVerticalXXS,
  },
  row: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalXS, flexWrap: 'wrap', padding: `${tokens.spacingVerticalXXS} 0` },
  name: { flexGrow: 1, minWidth: '120px' },
  params: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalS, paddingLeft: '28px', paddingBottom: tokens.spacingVerticalXS },
  arrows: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS },
  color: { width: '48px', height: '28px', padding: 0, border: `1px solid ${tokens.colorNeutralStroke1}`, background: 'none' },
});

type Duration = 'permanent' | 'seconds' | 'never';

const REPAIR_LABELS: Record<RepairMode, string> = {
  'specific-failure': 'Determinar a falha específica (só repara quem acertar a falha)',
  'replace-component': 'Substituir o componente inteiro (um clique repara)',
  none: 'Nenhum (reparo desligado)',
};

const isNumber = (t: string) => /^\s*[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?\s*$/.test(t);

interface Props {
  editor: PageEditor;
  config: FailureConfiguration;
  /** Títulos das outras configurações. */
  taken: readonly string[];
  onSave: (config: FailureConfiguration) => void;
  onClose: () => void;
}

export function ConfigurationDialog({ editor, config, taken, onSave, onClose }: Props) {
  const styles = useStyles();
  const form = useFormStyles();
  const candidates = useMemo(() => failureCandidates(editor), [editor]);
  const [c, setC] = useState<FailureConfiguration>(config);
  const seconds0 = resultSeconds(config);
  const [duration, setDuration] = useState<Duration>(seconds0 === RESULT_PERMANENT ? 'permanent' : seconds0 === RESULT_NEVER ? 'never' : 'seconds');
  const [seconds, setSeconds] = useState(String(seconds0 > 0 ? seconds0 : 5));
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const [right, setRight] = useState<ReadonlySet<string>>(new Set());
  const [open, setOpen] = useState<string>();
  const [error, setError] = useState<string>();
  const set = (p: Partial<FailureConfiguration>) => setC((x) => ({ ...x, ...p }));

  const defectiveOf = (x: Candidate) => c.components.some((f) => f.ident === x.ident || x.aliases.includes(f.ident));
  const healthy = candidates.filter((x) => (c.listUnnamed || !x.unnamed) && !defectiveOf(x));
  const toggle = (s: ReadonlySet<string>, id: string) => {
    const n = new Set(s);
    if (!n.delete(id)) n.add(id);
    return n;
  };

  const moveRight = () => {
    const added: ComponentFailure[] = healthy
      .filter((x) => left.has(x.ident))
      .map((x) => ({ ident: x.ident, failureCase: failureChoices(x.classId)[0]?.index ?? 1, consts: [], extra: [], extraChildren: [] }));
    set({ components: [...c.components, ...added] });
    setLeft(new Set());
  };
  const moveLeft = () => {
    set({ components: c.components.filter((f) => !right.has(f.ident)) });
    setRight(new Set());
  };
  const change = (ident: string, f: (x: ComponentFailure) => ComponentFailure) => set({ components: c.components.map((x) => (x.ident === ident ? f(x) : x)) });
  const setConst = (ident: string, param: string, value: string, unit: string) =>
    change(ident, (x) => {
      const rest = x.consts.filter((k) => k.ident !== param);
      return { ...x, consts: value.trim() ? [...rest, { ident: param, value: value.trim(), unit, extra: [] }] : rest };
    });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const title = c.title.trim();
    if (!title) return setError('Dê um título à configuração.');
    if (taken.includes(title)) return setError(`Já existe uma configuração "${title}".`);
    const secs = Number(seconds.replace(',', '.'));
    if (duration === 'seconds' && !(secs > 0)) return setError('A duração da marca precisa ser um número de segundos maior que zero.');
    for (const f of c.components) {
      const cls = getClass(candidateOf(candidates, f.ident)?.classId ?? '');
      for (const k of f.consts) {
        const p = cls?.failureParameters.find((q) => q.ident === k.ident);
        const v = Number(k.value);
        if (!isNumber(k.value) || (p?.min !== undefined && v < Number(p.min)) || (p?.max !== undefined && v > Number(p.max)))
          return setError(`Valor inválido para ${p?.label ?? k.ident}: ${k.value}${p?.min !== undefined ? ` (faixa ${p.min} a ${p.max})` : ''}.`);
      }
    }
    onSave({ ...c, title, displayFalseDiagDuration: duration === 'permanent' ? RESULT_PERMANENT : duration === 'never' ? RESULT_NEVER : secs });
  };

  const color = (label: string, value: string | undefined, fallback: string, onChange: (argb: string) => void) => (
    <Field label={label}>
      <input type="color" className={styles.color} value={rgbOf(value, fallback)} onChange={(e) => onChange(argbOf(e.target.value))} />
    </Field>
  );

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface className={styles.surface}>
        <form onSubmit={submit}>
          <DialogBody>
            <DialogTitle>Configuração de falha</DialogTitle>
            <DialogContent>
              <div className={form.form}>
                <div className={styles.grid}>
                  <div className={form.form}>
                    <Field label="Título" required validationState={error ? 'error' : 'none'} validationMessage={error}>
                      <Input value={c.title} onChange={(_, d) => (set({ title: d.value }), setError(undefined))} />
                    </Field>
                    <Field label="Descrição" hint="Aparece na faixa do topo durante a simulação.">
                      <Textarea value={c.description ?? ''} onChange={(_, d) => set({ description: d.value || undefined })} resize="vertical" />
                    </Field>
                    <Field label="Comentário" hint="Só aparece neste diálogo.">
                      <Textarea value={c.comment ?? ''} onChange={(_, d) => set({ comment: d.value || undefined })} resize="vertical" />
                    </Field>
                  </div>
                  <div className={form.form}>
                    <Field label="Modo de reparo">
                      <RadioGroup value={repairModeOf(c)} onChange={(_, d) => set({ repairMode: d.value })}>
                        {(Object.keys(REPAIR_LABELS) as RepairMode[]).map((m) => (
                          <Radio key={m} value={m} label={REPAIR_LABELS[m]} />
                        ))}
                      </RadioGroup>
                    </Field>
                    <div className={form.row}>
                      {color('Faixa com defeito', c.defectColor, DEFAULT_DEFECT_COLOR, (v) => set({ defectColor: v }))}
                      {color('Faixa com tudo reparado', c.intactColor, DEFAULT_INTACT_COLOR, (v) => set({ intactColor: v }))}
                    </div>
                    <Checkbox label="Suprimir a animação das linhas" checked={suppressesLineAnimation(c)} onChange={(_, d) => set({ suppressLineAnimation: !!d.checked })} />
                    <Field label="Marca de resultado">
                      <RadioGroup layout="horizontal" value={duration} onChange={(_, d) => setDuration(d.value as Duration)}>
                        <Radio value="permanent" label="Permanente" />
                        <Radio value="seconds" label="Segundos" />
                        <Radio value="never" label="Nunca" />
                      </RadioGroup>
                    </Field>
                    {duration === 'seconds' && (
                      <Field label="Duração (s)">
                        <Input value={seconds} onChange={(_, d) => setSeconds(d.value)} style={{ maxWidth: 120 }} />
                      </Field>
                    )}
                  </div>
                </div>
                <div className={styles.lists}>
                  <Field label="Sem defeito">
                    <div className={styles.list}>
                      {healthy.map((x) => (
                        <div key={x.ident} className={styles.row}>
                          <Checkbox checked={left.has(x.ident)} onChange={() => setLeft(toggle(left, x.ident))} label={x.name} />
                        </div>
                      ))}
                    </div>
                  </Field>
                  <div className={styles.arrows}>
                    <Button icon={<ArrowRightRegular />} aria-label="Com defeito" disabled={!left.size} onClick={moveRight} />
                    <Button icon={<ArrowLeftRegular />} aria-label="Sem defeito" disabled={!right.size} onClick={moveLeft} />
                  </div>
                  <Field label="Com defeito">
                    <div className={styles.list}>
                      {c.components.map((f) => {
                        const x = candidateOf(candidates, f.ident);
                        const choices = x ? failureChoices(x.classId) : [];
                        const params = x ? (getClass(x.classId)?.failureParameters ?? []) : [];
                        return (
                          <div key={f.ident}>
                            <div className={styles.row}>
                              <Checkbox checked={right.has(f.ident)} onChange={() => setRight(toggle(right, f.ident))} />
                              <span className={styles.name}>{x?.name ?? `${f.ident} (não está na página)`}</span>
                              <Select size="small" value={String(f.failureCase)} disabled={!choices.length} onChange={(_, d) => change(f.ident, (y) => ({ ...y, failureCase: Number(d.value) }))}>
                                {!choices.some((m) => m.index === f.failureCase) && <option value={f.failureCase}>{f.failureCase}</option>}
                                {choices.map((m) => (
                                  <option key={m.index} value={m.index}>
                                    {m.label}
                                  </option>
                                ))}
                              </Select>
                              {params.length > 0 && (
                                <Button size="small" appearance={open === f.ident ? 'primary' : 'secondary'} onClick={() => setOpen(open === f.ident ? undefined : f.ident)}>
                                  Parâmetros
                                </Button>
                              )}
                            </div>
                            {open === f.ident && (
                              <div className={styles.params}>
                                {params.map((p) => (
                                  <Field key={p.ident} label={`${p.label}${p.unit ? ` [${p.unit}]` : ''}`} size="small">
                                    <Input
                                      size="small"
                                      placeholder={p.default}
                                      value={f.consts.find((k) => k.ident === p.ident)?.value ?? ''}
                                      onChange={(_, d) => (setConst(f.ident, p.ident, d.value, p.unit ?? ''), setError(undefined))}
                                      style={{ width: 110 }}
                                    />
                                  </Field>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </Field>
                </div>
                <Checkbox label="Listar também objetos sem identificação (linhas e componentes sem designação)" checked={!!c.listUnnamed} onChange={(_, d) => set({ listUnnamed: !!d.checked })} />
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
