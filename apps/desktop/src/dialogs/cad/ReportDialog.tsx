/**
 * Relatório (6.8, D147): modelo padrão, seleção de objetos (páginas, classe,
 * filtros numerados com lógica todos, algum ou expressão), colunas,
 * ordenação, agrupamento, aparência e exportação para texto com separador.
 * A pré-visualização usa o projeto atual. OK grava o relatório na página;
 * ele se refaz sozinho quando o projeto muda.
 */
import { Button, Checkbox, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, Input, makeStyles, Select, Tab, TabList, tokens } from '@fluentui/react-components';
import { ArrowDownRegular, ArrowUpRegular, DeleteRegular } from '@fluentui/react-icons';
import { type PageEditor, parseLogic, type Point, readReport, REPORT_KEY, REPORT_TEMPLATES, reportBlockObjects, type ReportClass, type ReportColumnDef, reportCsv, type ReportFilter, type ReportFn, type ReportModel, type ReportOp, reportObjects, reportProperties, reportTable } from '@sf/editor';
import { pageNumber } from '@sf/document';
import { useMemo, useState } from 'react';
import type { App } from '../../app/app.ts';
import { useFormStyles } from '../component/fields.tsx';

const useStyles = makeStyles({
  body: { display: 'flex', gap: tokens.spacingHorizontalL, minHeight: '420px' },
  list: { width: '190px', flexShrink: 0, border: `1px solid ${tokens.colorNeutralStroke2}`, overflowY: 'auto', maxHeight: '62vh' },
  item: { padding: '4px 8px', cursor: 'pointer', ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover } },
  chosen: { backgroundColor: tokens.colorNeutralBackground1Selected },
  right: { flexGrow: 1, display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS, minWidth: 0 },
  wrap: { maxHeight: '24vh', overflow: 'auto', border: `1px solid ${tokens.colorNeutralStroke2}` },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: tokens.fontSizeBase200 },
  head: { position: 'sticky', top: 0, zIndex: 1, background: tokens.colorNeutralBackground3, textAlign: 'left', padding: '3px 6px' },
  cell: { padding: '1px 6px', borderTop: `1px solid ${tokens.colorNeutralStroke3}`, whiteSpace: 'nowrap' },
  error: { color: tokens.colorPaletteRedForeground1 },
});

const CLASSES: Record<ReportClass, string> = { components: 'Componentes', connectors: 'Conectores', lines: 'Linhas', terminals: 'Bornes', strips: 'Réguas de bornes', cables: 'Cabos', wires: 'Fios', pages: 'Páginas' };
const OPS: readonly ReportOp[] = ['=', '<>', '{}', '!{}', '[*]', '[!*]', '>', '>=', '<', '<='];
const FNS: Record<ReportFn, string> = { group: 'Agrupar', list: 'Lista', sum: 'Soma', min: 'Mínimo', max: 'Máximo', count: 'Contagem' };

interface Props {
  app: App;
  editor: PageEditor;
  ident?: string;
  at?: Point;
  /** Modelo de relatório para um relatório novo (7.3). */
  model?: ReportModel;
  onClose: () => void;
}

export function ReportDialog({ app, editor, ident, at, model, onClose }: Props) {
  const styles = useStyles();
  const form = useFormStyles();
  const [m, setM] = useState<ReportModel>(() => {
    const g = ident ? editor.itemOf(ident) : undefined;
    return (g?.kind === 'group' && readReport(g.object)) || structuredClone(model ?? (REPORT_TEMPLATES[0] as ReportModel));
  });
  const [tab, setTab] = useState('selection');
  const [csv, setCsv] = useState({ header: true, quotes: true, separator: ';', encoding: 'utf-8' });
  const project = useMemo(() => app.references.projectOf(editor), [app, editor]);
  const own = project.sources[project.index];
  const chosen = m.scope === 'page' ? (own ? [own] : []) : m.scope === 'pages' ? project.sources.filter((s) => m.pages?.includes(s.fileId)) : project.sources;
  const data = useMemo(() => reportObjects(m.objects, chosen, { strips: project.strips ?? [], cables: project.cables ?? [] }), [m.objects, chosen, project]);
  const props = useMemo(() => reportProperties(data), [data]);
  const table = useMemo(() => reportTable(m, data), [m, data]);
  const logicError = m.logic !== 'all' && m.logic !== 'any' ? parseLogic(m.logic, m.filters.length) : undefined;
  const set = (p: Partial<ReportModel>) => setM({ ...m, ...p });
  const setFilter = (i: number, p: Partial<ReportFilter>) => set({ filters: m.filters.map((f, k) => (k === i ? { ...f, ...p } : f)) });
  const setColumn = (i: number, p: Partial<ReportColumnDef>) => set({ columns: m.columns.map((c, k) => (k === i ? { ...c, ...p } : c)) });
  const moveColumn = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= m.columns.length) return;
    const cols = [...m.columns];
    [cols[i], cols[j]] = [cols[j] as ReportColumnDef, cols[i] as ReportColumnDef];
    set({ columns: cols });
  };
  const quick = m.filters.map((f, i) => ({ f, i })).filter(({ f }) => f.quick);

  const exportCsv = () => {
    const text = reportCsv(m, table, csv);
    const bytes = csv.encoding === 'latin1' ? Uint8Array.from([...text].map((ch) => (ch.charCodeAt(0) < 256 ? ch.charCodeAt(0) : 63))) : new TextEncoder().encode(`﻿${text}`);
    const url = URL.createObjectURL(new Blob([bytes], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${m.name || 'relatorio'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const save = () => {
    const done = editor.setBlock(REPORT_KEY, m, (id, measure, group) => reportBlockObjects(m, group, id, measure), { ...(ident ? { ident } : {}), ...(at ? { at } : {}), label: 'Relatório' });
    if (done) {
      app.references.schedule();
      onClose();
    }
  };

  const filterRow = (f: ReportFilter, i: number, lock = false) => (
    <tr key={i}>
      <td className={styles.cell}>{i + 1}</td>
      <td className={styles.cell}>
        <Select size="small" value={f.prop} disabled={lock} onChange={(_, d) => setFilter(i, { prop: d.value })}>
          {!props.includes(f.prop) && <option value={f.prop}>{f.prop}</option>}
          {props.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </Select>
      </td>
      {(['op1', 'op2'] as const).map((op) => (
        <td key={op} className={styles.cell}>
          <div className={form.row}>
            <Select size="small" value={f[op] ?? ''} disabled={lock && f.lockOps} onChange={(_, d) => setFilter(i, { [op]: (d.value || undefined) as ReportOp | undefined })}>
              {op === 'op2' && <option value="">—</option>}
              {OPS.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </Select>
            <Input size="small" style={{ width: 90 }} value={(op === 'op1' ? f.v1 : f.v2) ?? ''} disabled={op === 'op2' && !f.op2} onChange={(_, d) => setFilter(i, op === 'op1' ? { v1: d.value } : { v2: d.value })} />
          </div>
        </td>
      ))}
      {!lock && (
        <>
          <td className={styles.cell}>
            <Select size="small" value={f.method} onChange={(_, d) => setFilter(i, { method: d.value as ReportFilter['method'] })}>
              <option value="text">Texto</option>
              <option value="natural">Natural</option>
              <option value="number">Numérico</option>
            </Select>
          </td>
          <td className={styles.cell}>
            <Checkbox checked={!!f.quick} label="rápido" onChange={(_, d) => setFilter(i, { quick: d.checked === true })} />
            <Checkbox checked={!!f.lockOps} label="travar" disabled={!f.quick} onChange={(_, d) => setFilter(i, { lockOps: d.checked === true })} />
          </td>
          <td className={styles.cell}>
            <Button size="small" appearance="subtle" icon={<DeleteRegular />} aria-label="Excluir critério" onClick={() => set({ filters: m.filters.filter((_, k) => k !== i) })} />
          </td>
        </>
      )}
    </tr>
  );

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 1080, maxWidth: '97vw' }}>
        <DialogBody>
          <DialogTitle>{ident ? 'Propriedades do relatório' : 'Inserir relatório'}</DialogTitle>
          <DialogContent>
            <div className={styles.body}>
              <div className={styles.list}>
                {REPORT_TEMPLATES.map((t) => (
                  <div key={t.name} className={`${styles.item} ${t.name === m.name ? styles.chosen : ''}`} onClick={() => setM({ ...structuredClone(t), scope: m.scope, ...(m.pages ? { pages: m.pages } : {}) })}>
                    {t.name}
                  </div>
                ))}
              </div>
              <div className={styles.right}>
                {quick.length > 0 && (
                  <div className={styles.wrap}>
                    <table className={styles.table}>
                      <tbody>{quick.map(({ f, i }) => filterRow(f, i, true))}</tbody>
                    </table>
                  </div>
                )}
                <TabList size="small" selectedValue={tab} onTabSelect={(_, d) => setTab(d.value as string)}>
                  <Tab value="selection">Seleção</Tab>
                  <Tab value="columns">Colunas</Tab>
                  <Tab value="sort">Ordenação</Tab>
                  <Tab value="look">Aparência</Tab>
                  <Tab value="export">Exportar</Tab>
                </TabList>
                {tab === 'selection' && (
                  <div className={form.form}>
                    <div className={form.row}>
                      <Field label="Páginas">
                        <Select value={m.scope} onChange={(_, d) => set({ scope: d.value as ReportModel['scope'] })}>
                          <option value="page">Esta página</option>
                          <option value="project">Todas as páginas do projeto</option>
                          <option value="pages">Páginas escolhidas</option>
                        </Select>
                      </Field>
                      <Field label="Objetos">
                        <Select value={m.objects} onChange={(_, d) => set({ objects: d.value as ReportClass })}>
                          {Object.entries(CLASSES).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <Field label="Lógica dos critérios" validationMessage={typeof logicError === 'string' ? logicError : undefined}>
                        <div className={form.row}>
                          <Select value={m.logic === 'all' || m.logic === 'any' ? m.logic : 'expr'} onChange={(_, d) => set({ logic: d.value === 'expr' ? m.filters.map((_, i) => i + 1).join(' AND ') || '1' : d.value })}>
                            <option value="all">Todos (E)</option>
                            <option value="any">Algum (OU)</option>
                            <option value="expr">Expressão</option>
                          </Select>
                          {m.logic !== 'all' && m.logic !== 'any' && <Input value={m.logic} style={{ width: 160 }} onChange={(_, d) => set({ logic: d.value })} />}
                        </div>
                      </Field>
                    </div>
                    {m.scope === 'pages' && (
                      <div className={form.row} style={{ flexWrap: 'wrap' }}>
                        {project.sources.map((s) => (
                          <Checkbox key={s.fileId} label={`Página ${pageNumber(s.page.properties)}`} checked={!!m.pages?.includes(s.fileId)} onChange={(_, d) => set({ pages: d.checked ? [...(m.pages ?? []), s.fileId] : (m.pages ?? []).filter((p) => p !== s.fileId) })} />
                        ))}
                      </div>
                    )}
                    <div className={styles.wrap}>
                      <table className={styles.table}>
                        <thead>
                          <tr>
                            {['Nº', 'Propriedade', 'Operador 1 e valor', 'Operador 2 e valor', 'Comparação', 'Filtro rápido', ''].map((h) => (
                              <th key={h} className={styles.head}>
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>{m.filters.map((f, i) => filterRow(f, i))}</tbody>
                      </table>
                    </div>
                    <div className={form.row}>
                      <Button size="small" onClick={() => set({ filters: [...m.filters, { prop: props[0] ?? 'Designation', op1: '!{}', v1: '', method: 'natural' }] })}>
                        Novo critério
                      </Button>
                    </div>
                  </div>
                )}
                {tab === 'columns' && (
                  <div className={form.form}>
                    <Checkbox label="Agrupar (cada coluna com a sua função)" checked={m.grouped} onChange={(_, d) => set({ grouped: d.checked === true })} />
                    <div className={styles.wrap}>
                      <table className={styles.table}>
                        <thead>
                          <tr>
                            {['Nº', 'Título', 'Conteúdo', 'Largura (mm)', m.grouped ? 'Função' : '', ''].map((h, k) => (
                              <th key={k} className={styles.head}>
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {m.columns.map((c, i) => (
                            <tr key={i}>
                              <td className={styles.cell}>{i + 1}</td>
                              <td className={styles.cell}>
                                <Input size="small" value={c.title} onChange={(_, d) => setColumn(i, { title: d.value })} />
                              </td>
                              <td className={styles.cell}>
                                <Input size="small" style={{ width: 220 }} value={c.content} list="sf-report-props" onChange={(_, d) => setColumn(i, { content: d.value })} />
                              </td>
                              <td className={styles.cell}>
                                <Input size="small" type="number" style={{ width: 70 }} value={String(c.width / 4)} onChange={(_, d) => setColumn(i, { width: Math.max(8, Math.round(Number(d.value) * 4) || 8) })} />
                              </td>
                              <td className={styles.cell}>
                                {m.grouped && (
                                  <Select size="small" value={c.fn ?? 'group'} onChange={(_, d) => setColumn(i, { fn: d.value as ReportFn })}>
                                    {Object.entries(FNS).map(([k, v]) => (
                                      <option key={k} value={k}>
                                        {v}
                                      </option>
                                    ))}
                                  </Select>
                                )}
                              </td>
                              <td className={styles.cell}>
                                <Button size="small" appearance="subtle" icon={<ArrowUpRegular />} aria-label="Subir" onClick={() => moveColumn(i, -1)} />
                                <Button size="small" appearance="subtle" icon={<ArrowDownRegular />} aria-label="Descer" onClick={() => moveColumn(i, 1)} />
                                <Button size="small" appearance="subtle" icon={<DeleteRegular />} aria-label="Excluir coluna" disabled={m.columns.length < 2} onClick={() => set({ columns: m.columns.filter((_, k) => k !== i), sort: m.sort.filter((s) => s.column !== i).map((s) => ({ ...s, column: s.column > i ? s.column - 1 : s.column })) })} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <datalist id="sf-report-props">
                        {props.map((p) => (
                          <option key={p} value={p} />
                        ))}
                      </datalist>
                    </div>
                    <div className={form.row}>
                      <Button size="small" onClick={() => set({ columns: [...m.columns, { title: props[0] ?? 'Coluna', content: props[0] ?? '', width: 100 }] })}>
                        Nova coluna
                      </Button>
                      <span className={form.note}>Conteúdo: propriedades separadas por espaço; texto fixo entre aspas ("–"). Atributos do usuário terminam com *.</span>
                    </div>
                  </div>
                )}
                {tab === 'sort' && (
                  <div className={form.form}>
                    {m.sort.map((s, i) => (
                      <div key={i} className={form.row}>
                        <Select value={String(s.column)} onChange={(_, d) => set({ sort: m.sort.map((x, k) => (k === i ? { ...x, column: Number(d.value) } : x)) })}>
                          {m.columns.map((c, k) => (
                            <option key={k} value={k}>{`${k + 1}. ${c.title}`}</option>
                          ))}
                        </Select>
                        <Select value={s.desc ? 'desc' : 'asc'} onChange={(_, d) => set({ sort: m.sort.map((x, k) => (k === i ? { ...x, desc: d.value === 'desc' } : x)) })}>
                          <option value="asc">Crescente</option>
                          <option value="desc">Decrescente</option>
                        </Select>
                        <Select value={s.mode} onChange={(_, d) => set({ sort: m.sort.map((x, k) => (k === i ? { ...x, mode: d.value as typeof s.mode } : x)) })}>
                          <option value="natural">Natural (A1 &lt; A2 &lt; A11)</option>
                          <option value="alpha">Alfabético (A1 &lt; A11 &lt; A2)</option>
                          <option value="number">Numérico</option>
                        </Select>
                        <Button size="small" appearance="subtle" icon={<DeleteRegular />} aria-label="Excluir critério de ordenação" onClick={() => set({ sort: m.sort.filter((_, k) => k !== i) })} />
                      </div>
                    ))}
                    <div className={form.row}>
                      <Button size="small" onClick={() => set({ sort: [...m.sort, { column: 0, mode: 'natural' }] })}>
                        Novo critério de ordenação
                      </Button>
                    </div>
                  </div>
                )}
                {tab === 'look' && (
                  <div className={form.row}>
                    <Field label="Nome">
                      <Input value={m.name} onChange={(_, d) => set({ name: d.value })} />
                    </Field>
                    <Field label="Tamanho da fonte (%)">
                      <Input type="number" value={String(m.fontScale)} onChange={(_, d) => set({ fontScale: Math.max(30, Math.min(400, Number(d.value) || 100)) })} />
                    </Field>
                    <Field label="Espaço entre colunas (%)">
                      <Input type="number" value={String(m.columnSpacing)} onChange={(_, d) => set({ columnSpacing: Math.max(0, Math.min(500, Number(d.value) || 0)) })} />
                    </Field>
                  </div>
                )}
                {tab === 'export' && (
                  <div className={form.row}>
                    <Checkbox label="Cabeçalho" checked={csv.header} onChange={(_, d) => setCsv({ ...csv, header: d.checked === true })} />
                    <Checkbox label="Aspas" checked={csv.quotes} onChange={(_, d) => setCsv({ ...csv, quotes: d.checked === true })} />
                    <Field label="Separador">
                      <Select value={csv.separator} onChange={(_, d) => setCsv({ ...csv, separator: d.value })}>
                        <option value=";">Ponto e vírgula</option>
                        <option value=",">Vírgula</option>
                        <option value={'\t'}>Tabulação</option>
                      </Select>
                    </Field>
                    <Field label="Codificação">
                      <Select value={csv.encoding} onChange={(_, d) => setCsv({ ...csv, encoding: d.value })}>
                        <option value="utf-8">UTF-8</option>
                        <option value="latin1">Latin-1 (Windows)</option>
                      </Select>
                    </Field>
                    <Button onClick={exportCsv}>Exportar…</Button>
                  </div>
                )}
                <span className={form.note}>{`Pré-visualização: ${table.length} ${table.length === 1 ? 'linha' : 'linhas'}.`}</span>
                <div className={styles.wrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        {m.columns.map((c, k) => (
                          <th key={k} className={styles.head}>
                            {c.title}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {table.slice(0, 200).map((r, i) => (
                        <tr key={i}>
                          {r.map((v, k) => (
                            <td key={k} className={styles.cell}>
                              {v}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </DialogContent>
          <DialogActions>
            <Button appearance="primary" disabled={typeof logicError === 'string'} onClick={save}>
              OK
            </Button>
            <Button onClick={onClose}>Cancelar</Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
