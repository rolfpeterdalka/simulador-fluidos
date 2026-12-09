/**
 * Tabela (6.7, D146): edição como planilha. Clique escolhe a célula
 * (Shift+clique, uma faixa); digitar substitui o conteúdo, F2 edita sem
 * apagar, Enter grava e desce, Tab vai para a direita, Del limpa, Esc
 * desiste. Barra: alinhamento, cor, mesclar e desfazer mesclagem; larguras
 * e alturas em mm nos cabeçalhos. Célula com %Marcador, Page.Atributo ou
 * Project.Atributo vira texto ligado; ~chave mostra a tradução.
 */
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, Input, makeStyles, Select, tokens, Tooltip } from '@fluentui/react-components';
import { TableCellsMergeRegular, TableCellsSplitRegular, TextAlignCenterRegular, TextAlignLeftRegular, TextAlignRightRegular } from '@fluentui/react-icons';
import { type HAlign, mergeAt, newTable, normalizeTable, type PageEditor, type Point, readTable, TABLE_KEY, type TableModel, tableObjects } from '@sf/editor';
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { useFormStyles } from '../component/fields.tsx';

const useStyles = makeStyles({
  sheet: { overflow: 'auto', maxHeight: '46vh', maxWidth: '100%', border: `1px solid ${tokens.colorNeutralStroke2}`, outline: 'none' },
  table: { borderCollapse: 'collapse', fontSize: tokens.fontSizeBase200, tableLayout: 'fixed' },
  head: { background: tokens.colorNeutralBackground3, padding: '2px', textAlign: 'center', fontWeight: 400, border: `1px solid ${tokens.colorNeutralStroke2}` },
  cell: { border: `1px solid ${tokens.colorNeutralStroke2}`, padding: '2px 4px', height: '22px', whiteSpace: 'nowrap', overflow: 'hidden', cursor: 'cell' },
  chosen: { backgroundColor: tokens.colorBrandBackground2 },
  num: { width: '56px' },
  bar: { display: 'flex', gap: tokens.spacingHorizontalS, alignItems: 'end', flexWrap: 'wrap' },
});

const mm = (u: number) => String(Math.round((u / 4) * 10) / 10);
const units = (v: string, min: number) => Math.max(min, Math.round(Number(v.replace(',', '.')) * 4) || min);

interface Props {
  editor: PageEditor;
  ident?: string;
  at?: Point;
  /** Modelo de tabela para uma tabela nova (7.3). */
  model?: TableModel;
  onClose: () => void;
}

export function TableDialog({ editor, ident, at, model, onClose }: Props) {
  const styles = useStyles();
  const form = useFormStyles();
  const [m, setM] = useState<TableModel>(() => {
    const g = ident ? editor.itemOf(ident) : undefined;
    return (g?.kind === 'group' && readTable(g.object)) || (model ? structuredClone(model) : newTable());
  });
  const [sel, setSel] = useState({ r: 0, c: 0, r2: 0, c2: 0 });
  const [edit, setEdit] = useState<string | undefined>();
  const sheet = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (edit !== undefined) input.current?.focus();
    else sheet.current?.focus();
  }, [edit]);

  const range = { r0: Math.min(sel.r, sel.r2), r1: Math.max(sel.r, sel.r2), c0: Math.min(sel.c, sel.c2), c1: Math.max(sel.c, sel.c2) };
  const inRange = (r: number, c: number) => r >= range.r0 && r <= range.r1 && c >= range.c0 && c <= range.c1;
  const update = (fn: (t: TableModel) => TableModel) => setM((t) => normalizeTable(fn(structuredClone(t))));
  const setCells = (fn: (cell: TableModel['cells'][number][number]) => void) =>
    update((t) => {
      for (let r = range.r0; r <= range.r1; r++) for (let c = range.c0; c <= range.c1; c++) fn(t.cells[r]?.[c] as TableModel['cells'][number][number]);
      return t;
    });
  const move = (dr: number, dc: number) => {
    const r = Math.max(0, Math.min(m.rows.length - 1, sel.r + dr));
    const c = Math.max(0, Math.min(m.cols.length - 1, sel.c + dc));
    setSel({ r, c, r2: r, c2: c });
  };
  const commit = (dr: number, dc: number) => {
    const text = edit ?? '';
    update((t) => {
      const cell = t.cells[sel.r]?.[sel.c];
      if (cell) cell.text = text;
      return t;
    });
    setEdit(undefined);
    move(dr, dc);
  };
  const resize = (rows: number, cols: number) =>
    update((t) => ({
      ...t,
      rows: Array.from({ length: Math.max(1, Math.min(200, rows)) }, (_, i) => t.rows[i] ?? t.rows[t.rows.length - 1] ?? 24),
      cols: Array.from({ length: Math.max(1, Math.min(50, cols)) }, (_, i) => t.cols[i] ?? t.cols[t.cols.length - 1] ?? 120),
    }));

  const onSheetKey = (e: KeyboardEvent) => {
    if (edit !== undefined) return;
    const text = m.cells[sel.r]?.[sel.c]?.text ?? '';
    if (e.key === 'F2') setEdit(text);
    else if (e.key === 'Delete') setCells((c) => (c.text = ''));
    else if (e.key === 'ArrowDown' || e.key === 'Enter') move(1, 0);
    else if (e.key === 'ArrowUp') move(-1, 0);
    else if (e.key === 'ArrowRight' || (e.key === 'Tab' && !e.shiftKey)) move(0, 1);
    else if (e.key === 'ArrowLeft' || (e.key === 'Tab' && e.shiftKey)) move(0, -1);
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) setEdit(e.key);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  const onEditKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter') commit(1, 0);
    else if (e.key === 'Tab') commit(0, e.shiftKey ? -1 : 1);
    else if (e.key === 'Escape') setEdit(undefined);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  const merge = () =>
    update((t) => {
      t.merges = t.merges.filter((g) => g.r + g.rs <= range.r0 || g.r > range.r1 || g.c + g.cs <= range.c0 || g.c > range.c1);
      t.merges.push({ r: range.r0, c: range.c0, rs: range.r1 - range.r0 + 1, cs: range.c1 - range.c0 + 1 });
      return t;
    });
  const split = () =>
    update((t) => {
      t.merges = t.merges.filter((g) => !(sel.r >= g.r && sel.r < g.r + g.rs && sel.c >= g.c && sel.c < g.c + g.cs));
      return t;
    });
  const align = (h: HAlign) => setCells((c) => (c.halign = h));
  const current = m.cells[sel.r]?.[sel.c];

  const save = () => {
    const done = editor.setBlock(TABLE_KEY, m, (id, measure) => tableObjects(m, { x: 0, y: 0 }, id, measure), { ...(ident ? { ident } : {}), ...(at ? { at } : {}), label: 'Tabela' });
    if (done) onClose();
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 900, maxWidth: '96vw' }}>
        <DialogBody>
          <DialogTitle>Tabela</DialogTitle>
          <DialogContent>
            <div className={form.form}>
              <div className={styles.bar}>
                <Field label="Linhas">
                  <Input type="number" className={styles.num} value={String(m.rows.length)} onChange={(_, d) => resize(Number(d.value) || 1, m.cols.length)} />
                </Field>
                <Field label="Colunas">
                  <Input type="number" className={styles.num} value={String(m.cols.length)} onChange={(_, d) => resize(m.rows.length, Number(d.value) || 1)} />
                </Field>
                <Field label="Bordas">
                  <Select value={m.borders} onChange={(_, d) => update((t) => ({ ...t, borders: d.value as TableModel['borders'] }))}>
                    <option value="all">Todas</option>
                    <option value="outer">Só a externa</option>
                    <option value="none">Nenhuma</option>
                  </Select>
                </Field>
                <Field label="Fonte">
                  <Input value={m.font} style={{ width: 110 }} onChange={(_, d) => update((t) => ({ ...t, font: d.value || 'Arial' }))} />
                </Field>
                <Field label="Altura do texto (mm)">
                  <Input type="number" className={styles.num} value={mm(m.height)} onChange={(_, d) => update((t) => ({ ...t, height: units(d.value, 4) }))} />
                </Field>
                <Tooltip content="Alinhar à esquerda" relationship="label">
                  <Button icon={<TextAlignLeftRegular />} appearance={current?.halign === 'left' || !current?.halign ? 'primary' : 'secondary'} onClick={() => align('left')} />
                </Tooltip>
                <Tooltip content="Centralizar" relationship="label">
                  <Button icon={<TextAlignCenterRegular />} appearance={current?.halign === 'center' ? 'primary' : 'secondary'} onClick={() => align('center')} />
                </Tooltip>
                <Tooltip content="Alinhar à direita" relationship="label">
                  <Button icon={<TextAlignRightRegular />} appearance={current?.halign === 'right' ? 'primary' : 'secondary'} onClick={() => align('right')} />
                </Tooltip>
                <Field label="Cor">
                  <input type="color" value={current?.color ?? '#000000'} onChange={(e) => setCells((c) => (c.color = e.target.value))} />
                </Field>
                <Tooltip content="Mesclar as células escolhidas" relationship="label">
                  <Button icon={<TableCellsMergeRegular />} disabled={range.r0 === range.r1 && range.c0 === range.c1} onClick={merge} />
                </Tooltip>
                <Tooltip content="Desfazer a mesclagem" relationship="label">
                  <Button icon={<TableCellsSplitRegular />} disabled={!mergeAt(m, sel.r, sel.c)} onClick={split} />
                </Tooltip>
              </div>
              <div className={styles.sheet} ref={sheet} tabIndex={0} onKeyDown={onSheetKey}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th className={styles.head} style={{ width: 60 }}>
                        mm
                      </th>
                      {m.cols.map((w, c) => (
                        <th key={c} className={styles.head} style={{ width: Math.max(60, w * 0.8) }}>
                          <Input size="small" aria-label={`Largura da coluna ${c + 1}`} value={mm(w)} style={{ width: 56 }} onChange={(_, d) => update((t) => ((t.cols[c] = units(d.value, 8)), t))} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {m.rows.map((h, r) => (
                      <tr key={r}>
                        <th className={styles.head}>
                          <Input size="small" aria-label={`Altura da linha ${r + 1}`} value={mm(h)} style={{ width: 52 }} onChange={(_, d) => update((t) => ((t.rows[r] = units(d.value, 8)), t))} />
                        </th>
                        {m.cols.map((_, c) => {
                          const g = mergeAt(m, r, c);
                          if (g && (g.r !== r || g.c !== c)) return null;
                          const cell = m.cells[r]?.[c];
                          const editing = edit !== undefined && sel.r === r && sel.c === c;
                          return (
                            <td
                              key={c}
                              rowSpan={g?.rs ?? 1}
                              colSpan={g?.cs ?? 1}
                              className={`${styles.cell} ${inRange(r, c) ? styles.chosen : ''}`}
                              style={{ textAlign: cell?.halign ?? 'left', color: cell?.color }}
                              onMouseDown={(e) => {
                                if (editing) return;
                                if (edit !== undefined) commit(0, 0);
                                setSel(e.shiftKey ? { ...sel, r2: r, c2: c } : { r, c, r2: r, c2: c });
                              }}
                              onDoubleClick={() => setEdit(cell?.text ?? '')}
                            >
                              {editing ? <input ref={input} value={edit} style={{ width: '100%', border: 'none', outline: 'none', font: 'inherit', background: 'transparent' }} onChange={(e) => setEdit(e.target.value)} onKeyDown={onEditKey} onBlur={() => commit(0, 0)} /> : cell?.text}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <span className={form.note}>Digite para substituir, F2 para editar, Enter para gravar. %Marcador, Page.Atributo ou Project.Atributo mostram o valor da página; ~chave, a tradução.</span>
            </div>
          </DialogContent>
          <DialogActions>
            <Button appearance="primary" onClick={save}>
              OK
            </Button>
            <Button onClick={onClose}>Cancelar</Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
