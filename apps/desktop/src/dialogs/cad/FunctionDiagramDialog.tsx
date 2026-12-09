/**
 * Editor do diagrama funcional (6.9, D148): propriedades do diagrama,
 * linhas (acrescentar, inserir, copiar, mover, excluir) e a área das
 * curvas. Na área: clique num cruzamento da grade cria um vértice na linha
 * (ligado aos vizinhos pela ordem dos passos); clique num vértice o escolhe;
 * arrastar o move pela grade; Del apaga; "Trocar" inverte a ordem de dois
 * vértices no mesmo passo (subida e descida dentro de um passo).
 */
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, Input, makeStyles, tokens, Tooltip } from '@fluentui/react-components';
import { AddRegular, ArrowDownRegular, ArrowSwapRegular, ArrowUpRegular, CopyRegular, DeleteRegular } from '@fluentui/react-icons';
import { FUNCTION_DIAGRAM_KEY, type FunctionDiagram, functionDiagramObjects, functionLayout, type FunctionRow, newFunctionDiagram, type PageEditor, type Point, readFunctionDiagram } from '@sf/editor';
import { type KeyboardEvent, type PointerEvent, useRef, useState } from 'react';
import { useFormStyles } from '../component/fields.tsx';

const useStyles = makeStyles({
  area: { border: `1px solid ${tokens.colorNeutralStroke2}`, overflow: 'auto', maxHeight: '38vh', outline: 'none', background: '#fff' },
  rows: { maxHeight: '22vh', overflowY: 'auto', border: `1px solid ${tokens.colorNeutralStroke2}` },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: tokens.fontSizeBase200 },
  cell: { padding: '1px 4px', borderTop: `1px solid ${tokens.colorNeutralStroke3}` },
  num: { width: '64px' },
});

const mm = (u: number) => String(u / 4);
const toUnits = (v: string, min: number) => Math.max(min, Math.round(Number(v.replace(',', '.')) * 4) || min);
const SCALE = 1.6;

interface Props {
  editor: PageEditor;
  ident?: string;
  at?: Point;
  onClose: () => void;
}

export function FunctionDiagramDialog({ editor, ident, at, onClose }: Props) {
  const styles = useStyles();
  const form = useFormStyles();
  const [d, setD] = useState<FunctionDiagram>(() => {
    const g = ident ? editor.itemOf(ident) : undefined;
    return (g?.kind === 'group' && readFunctionDiagram(g.object)) || newFunctionDiagram();
  });
  const [chosen, setChosen] = useState<{ row: number; index: number } | undefined>();
  const drag = useRef<{ row: number; index: number } | undefined>(undefined);
  const L = functionLayout(d);
  const set = (p: Partial<FunctionDiagram>) => setD({ ...d, ...p });
  const setRow = (i: number, p: Partial<FunctionRow>) => set({ rows: d.rows.map((r, k) => (k === i ? { ...r, ...p } : r)) });

  /** Cruzamento da grade mais perto do ponteiro: linha, passo e nível. */
  const gridAt = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / SCALE;
    const y = (e.clientY - box.top) / SCALE;
    const row = L.tops.findIndex((t, i) => y >= t && y < t + (L.heights[i] as number));
    if (row < 0 || x < L.x0 - d.stepWidth / 2) return undefined;
    const r = d.rows[row] as FunctionRow;
    const step = Math.max(0, Math.min(d.steps, Math.round((x - L.x0) / d.stepWidth)));
    let level = 0;
    for (let lv = 0; lv < r.states; lv++) if (Math.abs(L.levelY(row, lv) - y) < Math.abs(L.levelY(row, level) - y)) level = lv;
    return { row, step, level };
  };

  const down = (e: PointerEvent<SVGSVGElement>) => {
    const g = gridAt(e);
    if (!g) return;
    const r = d.rows[g.row] as FunctionRow;
    const hit = r.points.findIndex((p) => p.step === g.step && p.level === g.level);
    if (hit >= 0) {
      setChosen({ row: g.row, index: hit });
      drag.current = { row: g.row, index: hit };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
    // Vértice novo depois do último com passo menor ou igual.
    let at2 = r.points.length;
    while (at2 > 0 && (r.points[at2 - 1]?.step ?? 0) > g.step) at2--;
    const points = [...r.points.slice(0, at2), { step: g.step, level: g.level }, ...r.points.slice(at2)];
    setRow(g.row, { points });
    setChosen({ row: g.row, index: at2 });
  };
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const k = drag.current;
    const g = k ? gridAt(e) : undefined;
    if (!k || !g || g.row !== k.row) return;
    const r = d.rows[k.row] as FunctionRow;
    const p = r.points[k.index];
    if (!p || (p.step === g.step && p.level === g.level)) return;
    setRow(k.row, { points: r.points.map((q, i) => (i === k.index ? { step: g.step, level: g.level } : q)) });
  };
  const keys = (e: KeyboardEvent) => {
    if (e.key !== 'Delete' || !chosen) return;
    const r = d.rows[chosen.row] as FunctionRow;
    setRow(chosen.row, { points: r.points.filter((_, i) => i !== chosen.index) });
    setChosen(undefined);
    e.preventDefault();
  };
  const swap = () => {
    if (!chosen) return;
    const r = d.rows[chosen.row] as FunctionRow;
    const p = r.points[chosen.index];
    const j = [chosen.index - 1, chosen.index + 1].find((i) => r.points[i]?.step === p?.step);
    if (j === undefined || !p) return;
    const points = [...r.points];
    [points[chosen.index], points[j]] = [points[j] as (typeof points)[number], p];
    setRow(chosen.row, { points });
    setChosen({ row: chosen.row, index: j });
  };
  const rowOps = {
    add: (i: number) => set({ rows: [...d.rows.slice(0, i), { texts: d.textCols.map(() => ''), states: 2, stateNames: ['0', '1'], points: [] }, ...d.rows.slice(i)] }),
    copy: (i: number) => set({ rows: [...d.rows.slice(0, i + 1), structuredClone(d.rows[i] as FunctionRow), ...d.rows.slice(i + 1)] }),
    move: (i: number, dir: number) => {
      const j = i + dir;
      if (j < 0 || j >= d.rows.length) return;
      const rows = [...d.rows];
      [rows[i], rows[j]] = [rows[j] as FunctionRow, rows[i] as FunctionRow];
      set({ rows });
    },
    remove: (i: number) => set({ rows: d.rows.filter((_, k) => k !== i) }),
  };
  const save = () => {
    if (!d.rows.length) return;
    const done = editor.setBlock(FUNCTION_DIAGRAM_KEY, d, (id, measure) => functionDiagramObjects(d, id, measure), { ...(ident ? { ident } : {}), ...(at ? { at } : {}), label: 'Diagrama funcional' });
    if (done) onClose();
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, x) => !x.open && onClose()}>
      <DialogSurface style={{ width: 1000, maxWidth: '97vw' }}>
        <DialogBody>
          <DialogTitle>Diagrama funcional</DialogTitle>
          <DialogContent>
            <div className={form.form}>
              <div className={form.row} style={{ flexWrap: 'wrap', alignItems: 'end' }}>
                <Field label="Colunas de texto (mm)">
                  <Input value={d.textCols.map(mm).join('; ')} style={{ width: 120 }} onChange={(_, x) => set({ textCols: x.value.split(/[;\s]+/).filter(Boolean).map((v) => toUnits(v, 8)).slice(0, 6) })} />
                </Field>
                <Field label="Passos">
                  <Input type="number" className={styles.num} value={String(d.steps)} onChange={(_, x) => set({ steps: Math.max(1, Math.min(60, Number(x.value) || 1)) })} />
                </Field>
                <Field label="Largura do passo (mm)">
                  <Input type="number" className={styles.num} value={mm(d.stepWidth)} onChange={(_, x) => set({ stepWidth: toUnits(x.value, 8) })} />
                </Field>
                <Field label="Altura do estado (mm)">
                  <Input type="number" className={styles.num} value={mm(d.rowHeight)} onChange={(_, x) => set({ rowHeight: toUnits(x.value, 8) })} />
                </Field>
                <Field label="Cor da grade">
                  <input type="color" value={d.gridColor} onChange={(e) => set({ gridColor: e.target.value })} />
                </Field>
                <Tooltip content="Trocar a ordem de dois vértices no mesmo passo" relationship="label">
                  <Button icon={<ArrowSwapRegular />} disabled={!chosen} onClick={swap}>
                    Trocar
                  </Button>
                </Tooltip>
              </div>
              <div className={styles.area} tabIndex={0} onKeyDown={keys}>
                <svg width={L.width * SCALE + 2} height={L.height * SCALE + 2} onPointerDown={down} onPointerMove={move} onPointerUp={() => (drag.current = undefined)} style={{ display: 'block', touchAction: 'none' }}>
                  <g transform={`scale(${SCALE})`} fontFamily="Arial" fill="none" stroke="#222">
                    <rect x={0} y={0} width={L.width} height={L.height} strokeWidth={0.7} />
                    {Array.from({ length: d.steps + 1 }, (_, s) => (
                      <g key={s}>
                        <line x1={L.stepX(s)} y1={0} x2={L.stepX(s)} y2={L.height} stroke={d.gridColor} strokeWidth={0.5} />
                        <text x={L.stepX(s) + 2} y={11} fontSize={9} fill="#222" stroke="none">
                          {s + 1}
                        </text>
                      </g>
                    ))}
                    {d.rows.map((r, i) => (
                      <g key={i}>
                        <line x1={0} y1={L.tops[i]} x2={L.width} y2={L.tops[i]} strokeWidth={0.7} />
                        <text x={2} y={(L.tops[i] as number) + (L.heights[i] as number) / 2 + 3} fontSize={9} fill="#222" stroke="none">
                          {r.texts.filter(Boolean).join('  ')}
                        </text>
                        {Array.from({ length: r.states }, (_, lv) => (
                          <line key={lv} x1={L.x0} y1={L.levelY(i, lv)} x2={L.width} y2={L.levelY(i, lv)} stroke={d.gridColor} strokeWidth={0.4} strokeDasharray="1 2" />
                        ))}
                        <polyline points={r.points.map((p) => `${L.stepX(p.step)},${L.levelY(i, p.level)}`).join(' ')} strokeWidth={1.6} />
                        {r.points.map((p, k) => (
                          <circle key={k} cx={L.stepX(p.step)} cy={L.levelY(i, p.level)} r={2.2} fill={chosen?.row === i && chosen.index === k ? '#d13438' : '#222'} stroke="none" />
                        ))}
                      </g>
                    ))}
                  </g>
                </svg>
              </div>
              <div className={styles.rows}>
                <table className={styles.table}>
                  <tbody>
                    {d.rows.map((r, i) => (
                      <tr key={i}>
                        <td className={styles.cell}>{i + 1}</td>
                        {d.textCols.map((_, k) => (
                          <td key={k} className={styles.cell}>
                            <Input size="small" value={r.texts[k] ?? ''} aria-label={`Texto ${k + 1} da linha ${i + 1}`} onChange={(_, x) => setRow(i, { texts: d.textCols.map((__, j) => (j === k ? x.value : (r.texts[j] ?? ''))) })} />
                          </td>
                        ))}
                        <td className={styles.cell}>
                          <Input size="small" type="number" className={styles.num} aria-label="Estados" value={String(r.states)} onChange={(_, x) => setRow(i, { states: Math.max(2, Math.min(6, Number(x.value) || 2)) })} />
                        </td>
                        <td className={styles.cell}>
                          <Input size="small" aria-label="Nomes dos estados" placeholder="0; 1" value={(r.stateNames ?? []).join('; ')} onChange={(_, x) => setRow(i, { stateNames: x.value.split(';').map((v) => v.trim()) })} />
                        </td>
                        <td className={styles.cell} style={{ whiteSpace: 'nowrap' }}>
                          <Button size="small" appearance="subtle" icon={<AddRegular />} aria-label="Inserir linha acima" onClick={() => rowOps.add(i)} />
                          <Button size="small" appearance="subtle" icon={<CopyRegular />} aria-label="Copiar linha" onClick={() => rowOps.copy(i)} />
                          <Button size="small" appearance="subtle" icon={<ArrowUpRegular />} aria-label="Subir" onClick={() => rowOps.move(i, -1)} />
                          <Button size="small" appearance="subtle" icon={<ArrowDownRegular />} aria-label="Descer" onClick={() => rowOps.move(i, 1)} />
                          <Button size="small" appearance="subtle" icon={<DeleteRegular />} aria-label="Excluir linha" disabled={d.rows.length < 2} onClick={() => rowOps.remove(i)} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className={form.row}>
                <Button size="small" onClick={() => rowOps.add(d.rows.length)}>
                  Acrescentar linha
                </Button>
                <span className={form.note}>Clique num cruzamento cria um vértice; arraste para mover; Del apaga o escolhido.</span>
              </div>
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
