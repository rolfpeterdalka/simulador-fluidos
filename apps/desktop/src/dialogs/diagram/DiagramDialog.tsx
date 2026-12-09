/**
 * Propriedades do diagrama de estados (9.3): intervalo exibido, ajuste e
 * rolagem automáticos, colunas, tamanho, cores, camada, arquivo de
 * registro e a lista de curvas (marca, cor, estilo, espessura, localizar,
 * apagar, acrescentar). Aberto com duplo clique, também na simulação.
 */
import { LayerOptions } from '../layers/LayerOptions.tsx';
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
  Select,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import { DeleteRegular, ArrowDownloadRegular, LocationRegular } from '@fluentui/react-icons';
import { DEFAULT_LAYER, type DiagramObject, type DiagramProps, type DiagramTrace, type TraceStyle } from '@sf/document';
import {
  columnsOf,
  DEFAULT_COLUMNS,
  type DiagramColumn,
  type DiagramData,
  diagramCsv,
  diagramOutputs,
  LOG_ROWS_WARNING,
  nextTraceColor,
  objectName,
  type PageEditor,
  traceColor,
  traceInfo,
} from '@sf/editor';
import { type FormEvent, useState } from 'react';
import { useFormStyles } from '../component/fields.tsx';
import { ColorField } from '../graphic/controls.tsx';

const COLUMN_LABEL: Record<DiagramColumn, string> = { description: 'Descrição', designation: 'Identificação', quantity: 'Grandeza' };
const STYLE_LABEL: Record<TraceStyle, string> = { solid: 'Contínua', dash: 'Tracejada', dot: 'Pontilhada' };
/** Unidades da página (0,25 mm) por milímetro. */
const PER_MM = 4;

const useStyles = makeStyles({
  traces: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(60px, 1fr) minmax(90px, 2fr) auto auto 56px auto auto',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalS,
    rowGap: tokens.spacingVerticalXS,
    maxHeight: '220px',
    overflowY: 'auto',
  },
  head: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200 },
  color: { width: '32px', height: '24px', padding: 0, border: 'none', background: 'none' },
  warn: { color: tokens.colorPaletteDarkOrangeForeground1 },
});

const text = (v: number | undefined) => (v === undefined ? '' : String(Number(v.toPrecision(10))).replace('.', ','));
const parse = (s: string): number | undefined => {
  const t = s.trim().replace(',', '.');
  if (!t) return undefined;
  const v = Number(t);
  return Number.isFinite(v) ? v : undefined;
};

interface Draft {
  width: string;
  height: string;
  autoFit: boolean;
  autoScroll: boolean;
  window: string;
  start: string;
  end: string;
  columns: DiagramColumn[];
  logFile: string;
  logStep: string;
  color?: string;
  fill?: string;
  layer: string;
  traces: DiagramTrace[];
}

function draftOf(d: DiagramObject): Draft {
  return {
    width: text(d.width / PER_MM),
    height: text(d.height / PER_MM),
    autoFit: d.autoFit !== false,
    autoScroll: d.autoScroll === true,
    window: text(d.window ?? 10),
    start: text(d.start ?? 0),
    end: text(d.end ?? 10),
    columns: columnsOf(d),
    logFile: d.logFile ?? '',
    logStep: text(d.logStep ?? 0.01),
    ...(d.color ? { color: d.color } : {}),
    ...(d.fill ? { fill: d.fill } : {}),
    layer: d.layerRef ?? DEFAULT_LAYER,
    traces: d.traces.map((t) => ({ ...t })),
  };
}

interface Props {
  editor: PageEditor;
  ident: string;
  /** Registro da simulação aberta ou da última, para exportar. */
  data?: DiagramData;
  onClose: () => void;
}

export function DiagramDialog({ editor, ident, data, onClose }: Props) {
  const form = useFormStyles();
  const styles = useStyles();
  const o = editor.diagramItem(ident)?.object;
  const [draft, setDraft] = useState<Draft | undefined>(() => (o ? draftOf(o) : undefined));
  const [adding, setAdding] = useState<{ component: string; output: string }>({ component: '', output: '' });
  if (!o || !draft) return null;

  const { page, scene } = editor.state;
  const set = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch });
  const setTrace = (i: number, patch: Partial<DiagramTrace>) => set({ traces: draft.traces.map((t, k) => (k === i ? { ...t, ...patch } : t)) });

  const width = parse(draft.width);
  const height = parse(draft.height);
  const win = parse(draft.window);
  const start = parse(draft.start);
  const end = parse(draft.end);
  const step = parse(draft.logStep);
  const errors = {
    width: width === undefined || width < 30 ? 'Mínimo 30 mm.' : undefined,
    height: height === undefined || height < 15 ? 'Mínimo 15 mm.' : undefined,
    window: draft.autoScroll && (win === undefined || win <= 0) ? 'Maior que zero.' : undefined,
    interval: !draft.autoFit && !draft.autoScroll && (start === undefined || end === undefined || end <= start) ? 'O fim deve vir depois do início.' : undefined,
    step: step === undefined || step <= 0 ? 'Maior que zero.' : undefined,
  };
  const invalid = Object.values(errors).some((e) => e !== undefined);

  // Como no diagrama gravado, mas com o rascunho: para o arquivo exportado.
  const shownDiagram = (): DiagramObject => ({ ...o, traces: draft.traces });
  const duration = data && data.time > 0 ? data.time : 60;
  const rows = step && step > 0 ? Math.floor(duration / step) + 1 : 0;

  const props = (): DiagramProps => {
    const cols = draft.columns;
    const sameColumns = cols.length === DEFAULT_COLUMNS.length && cols.every((c, i) => c === DEFAULT_COLUMNS[i]);
    return {
      width: Math.round((width ?? 0) * PER_MM),
      height: Math.round((height ?? 0) * PER_MM),
      autoFit: draft.autoFit ? undefined : false,
      autoScroll: draft.autoScroll || undefined,
      window: win !== undefined && win !== 10 ? win : undefined,
      start: start !== undefined && start !== 0 ? start : undefined,
      end: end !== undefined && end !== 10 ? end : undefined,
      columns: sameColumns ? undefined : cols.join(' '),
      logFile: draft.logFile.trim() || undefined,
      logStep: step !== undefined && step !== 0.01 ? step : undefined,
      color: draft.color,
      fill: draft.fill,
      layerRef: draft.layer === DEFAULT_LAYER ? undefined : draft.layer,
      traces: draft.traces,
    };
  };

  /** Grava o rascunho numa edição só, se algo mudou. */
  const save = () => {
    if (invalid) return;
    const p = props();
    const changed = (Object.keys(p) as (keyof DiagramProps)[]).some((k) => JSON.stringify(p[k]) !== JSON.stringify(o[k]));
    if (changed) editor.applyDiagram(ident, p);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (invalid) return;
    save();
    onClose();
  };

  const locate = (object: string) => {
    save();
    onClose();
    editor.reveal(object);
  };

  const exportLog = () => {
    if (!data || !step) return;
    const csv = diagramCsv(shownDiagram(), scene, data, step);
    const name = draft.logFile.trim().split(/[\\/]/).pop() || `diagrama-${ident}.csv`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = /\.\w+$/.test(name) ? name : `${name}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Componentes da página com grandezas para o diagrama, e as grandezas do escolhido.
  const candidates = [...scene.components.values()].filter((c) => !c.graphic && diagramOutputs(c.object.objectRef).length > 0);
  const chosen = candidates.find((c) => c.ident === adding.component);
  const outputs = chosen ? diagramOutputs(chosen.object.objectRef) : [];
  const exists = (object: string, output: string) => draft.traces.some((t) => t.object === object && t.output === output);
  const add = () => {
    if (!chosen || !adding.output || exists(chosen.ident, adding.output)) return;
    const shown = { ...o, traces: draft.traces };
    set({ traces: [...draft.traces, { object: chosen.ident, output: adding.output, color: nextTraceColor(shown) }] });
    setAdding({ component: adding.component, output: '' });
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 720, maxWidth: '95vw' }}>
        <form onSubmit={submit}>
          <DialogBody>
            <DialogTitle>Diagrama de estados</DialogTitle>
            <DialogContent>
              <div className={form.form}>
                <div className={form.row}>
                  <Checkbox label="Ajuste automático (toda a duração)" checked={draft.autoFit} disabled={draft.autoScroll} onChange={(_, d) => set({ autoFit: d.checked === true })} />
                  <Field label="Início (s)" validationMessage={errors.interval}>
                    <Input value={draft.start} disabled={draft.autoFit || draft.autoScroll} onChange={(_, d) => set({ start: d.value })} style={{ width: 90 }} />
                  </Field>
                  <Field label="Fim (s)">
                    <Input value={draft.end} disabled={draft.autoFit || draft.autoScroll} onChange={(_, d) => set({ end: d.value })} style={{ width: 90 }} />
                  </Field>
                </div>
                <div className={form.row}>
                  <Checkbox label="Rolagem automática: últimos" checked={draft.autoScroll} onChange={(_, d) => set({ autoScroll: d.checked === true })} />
                  <Field label="Janela (s)" validationMessage={errors.window}>
                    <Input value={draft.window} disabled={!draft.autoScroll} onChange={(_, d) => set({ window: d.value })} style={{ width: 90 }} />
                  </Field>
                </div>
                <Field label="Colunas à esquerda">
                  <div className={form.row}>
                    {(Object.keys(COLUMN_LABEL) as DiagramColumn[]).map((c) => (
                      <Checkbox
                        key={c}
                        label={COLUMN_LABEL[c]}
                        checked={draft.columns.includes(c)}
                        onChange={(_, d) => set({ columns: (Object.keys(COLUMN_LABEL) as DiagramColumn[]).filter((x) => (x === c ? d.checked === true : draft.columns.includes(x))) })}
                      />
                    ))}
                  </div>
                </Field>
                <div className={form.row}>
                  <Field label="Largura (mm)" validationMessage={errors.width}>
                    <Input value={draft.width} onChange={(_, d) => set({ width: d.value })} style={{ width: 90 }} />
                  </Field>
                  <Field label="Altura (mm)" validationMessage={errors.height}>
                    <Input value={draft.height} onChange={(_, d) => set({ height: d.value })} style={{ width: 90 }} />
                  </Field>
                  <Field label="Camada" className={form.grow}>
                    <Select value={draft.layer} onChange={(_, d) => set({ layer: d.value })}>
                      <LayerOptions layers={editor.layers} current={draft.layer} />
                    </Select>
                  </Field>
                </div>
                <div className={form.row}>
                  <div className={form.grow}>
                    <ColorField label="Cor das linhas e do texto" value={draft.color} none="Padrão (preta)" onChange={(c) => set(c ? { color: c } : { color: undefined })} />
                  </div>
                  <div className={form.grow}>
                    <ColorField label="Preenchimento" value={draft.fill} none="Padrão (branco)" onChange={(c) => set(c ? { fill: c } : { fill: undefined })} />
                  </div>
                </div>
                <div className={form.row}>
                  <Field label="Arquivo de registro" className={form.grow}>
                    <Input value={draft.logFile} placeholder="registro.csv" onChange={(_, d) => set({ logFile: d.value })} />
                  </Field>
                  <Field label="Incremento (s)" validationMessage={errors.step}>
                    <Input value={draft.logStep} onChange={(_, d) => set({ logStep: d.value })} style={{ width: 90 }} />
                  </Field>
                  <Button icon={<ArrowDownloadRegular />} disabled={!data || data.time <= 0 || errors.step !== undefined} onClick={exportLog}>
                    Exportar registro
                  </Button>
                </div>
                {rows > LOG_ROWS_WARNING && (
                  <span className={styles.warn}>
                    Incremento pequeno: cerca de {rows.toLocaleString('pt-BR')} linhas para {text(Number(duration.toPrecision(3)))} s simulados.
                  </span>
                )}
                <Field label="Curvas" hint={editor.simulating ? 'Grandezas acrescentadas durante a simulação são registradas a partir da próxima.' : undefined}>
                  <div className={styles.traces}>
                    <span className={styles.head}>Mostrar</span>
                    <span className={styles.head}>Componente</span>
                    <span className={styles.head}>Grandeza</span>
                    <span className={styles.head}>Cor</span>
                    <span className={styles.head}>Estilo</span>
                    <span className={styles.head}>Espessura</span>
                    <span />
                    <span />
                    {draft.traces.map((t, i) => {
                      const info = traceInfo(scene, t);
                      return (
                        <div key={`${t.object}.${t.output}`} style={{ display: 'contents' }}>
                          <Checkbox aria-label="Mostrar a curva" checked={!t.hidden} onChange={(_, d) => setTrace(i, { hidden: d.checked === true ? undefined : true })} />
                          <span title={info.component ? undefined : 'Componente fora da página'}>{info.designation}</span>
                          <span>{info.quantity}</span>
                          <input type="color" className={styles.color} aria-label="Cor da curva" value={traceColor({ ...o, traces: draft.traces }, t)} onChange={(e) => setTrace(i, { color: e.target.value })} />
                          <Select size="small" value={t.style ?? 'solid'} onChange={(_, d) => setTrace(i, { style: d.value === 'solid' ? undefined : (d.value as TraceStyle) })}>
                            {(Object.keys(STYLE_LABEL) as TraceStyle[]).map((s) => (
                              <option key={s} value={s}>
                                {STYLE_LABEL[s]}
                              </option>
                            ))}
                          </Select>
                          <Input
                            size="small"
                            aria-label="Espessura (mm)"
                            value={text((t.width ?? 0.8) / PER_MM)}
                            onChange={(_, d) => {
                              const v = parse(d.value);
                              if (v !== undefined && v > 0) setTrace(i, { width: v * PER_MM === 0.8 ? undefined : v * PER_MM });
                            }}
                          />
                          <Button size="small" icon={<LocationRegular />} title="Localizar o componente" disabled={!info.component} onClick={() => locate(t.object)} />
                          <Button size="small" icon={<DeleteRegular />} title="Apagar a curva" onClick={() => set({ traces: draft.traces.filter((_, k) => k !== i) })} />
                        </div>
                      );
                    })}
                  </div>
                </Field>
                <div className={form.row}>
                  <Field label="Acrescentar componente" className={form.grow}>
                    <Select value={adding.component} onChange={(_, d) => setAdding({ component: d.value, output: '' })}>
                      <option value="">(escolha)</option>
                      {candidates.map((c) => (
                        <option key={c.ident} value={c.ident}>
                          {objectName(c.object, c.ident)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Grandeza" className={form.grow}>
                    <Select value={adding.output} disabled={!chosen} onChange={(_, d) => setAdding({ ...adding, output: d.value })}>
                      <option value="">(escolha)</option>
                      {outputs.map((x) => (
                        <option key={x.output} value={x.output} disabled={!!chosen && exists(chosen.ident, x.output)}>
                          {x.unit ? `${x.label} [${x.unit}]` : x.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Button disabled={!chosen || !adding.output || exists(chosen.ident, adding.output)} onClick={add}>
                    Acrescentar
                  </Button>
                </div>
              </div>
            </DialogContent>
            <DialogActions>
              <Button type="submit" appearance="primary" disabled={invalid}>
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
