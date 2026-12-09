/**
 * Carimbo do quadro como planilha (6.2, etapa 4 do editor de quadros):
 * escolher células (Shift+clique estende), mesclar e dividir, inserir e
 * excluir linhas e colunas, larguras e alturas, texto fixo ou ligado,
 * alinhamento, altura da letra, imagem (logotipo) e linhas de grade.
 * A grade também recebe marcadores arrastados da etapa de atributos.
 */
import { Button, Checkbox, Field, makeStyles, Select, Textarea, tokens, Toolbar, ToolbarButton, ToolbarDivider } from '@fluentui/react-components';
import { DeleteRegular, ImageRegular, TableCellsMergeRegular, TableCellsSplitRegular, TableInsertColumnRegular, TableInsertRowRegular } from '@fluentui/react-icons';
import { appendToCell, type CellAlign, type CellRange, type CellVAlign, cellAt, expandRange, insertColumn, insertRow, mergeCells, removeColumn, removeRow, splitCell, type TitleBlock, updateCell } from '@sf/document';
import type { DragEvent } from 'react';
import { useFormStyles } from '../component/fields.tsx';
import { NumberField } from './fields.tsx';

/** Tipo do arrasto de um marcador para uma célula. */
export const DRAG_MARKER = 'application/x-sf-frame-marker';

const useStyles = makeStyles({
  grid: { display: 'grid', width: 'fit-content', border: `1px solid ${tokens.colorNeutralStroke1}`, backgroundColor: tokens.colorNeutralBackground1, userSelect: 'none', overflow: 'auto', maxWidth: '100%' },
  cell: {
    borderRight: `1px solid ${tokens.colorNeutralStroke2}`,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    padding: '1px 3px',
    fontSize: tokens.fontSizeBase100,
    lineHeight: '12px',
    overflow: 'hidden',
    whiteSpace: 'pre',
    cursor: 'cell',
    minHeight: '18px',
    boxSizing: 'border-box',
  },
  selected: { outline: `2px solid ${tokens.colorBrandStroke1}`, outlineOffset: '-2px', backgroundColor: tokens.colorBrandBackground2 },
  over: { backgroundColor: tokens.colorPaletteYellowBackground2 },
});

/** Pixels por mm na grade, para caber em ~560 px. */
function scaleOf(t: TitleBlock): number {
  const w = t.cols.reduce((a, b) => a + b, 0);
  return Math.max(1.5, Math.min(5, 560 / Math.max(w, 1)));
}

export interface TitleSelection {
  /** Célula onde a seleção começou e a do outro canto. */
  anchor: { row: number; col: number };
  focus: { row: number; col: number };
}

export const rangeOf = (s: TitleSelection): CellRange => ({ r0: s.anchor.row, c0: s.anchor.col, r1: s.focus.row, c1: s.focus.col });

/** Grade das células: clique escolhe, Shift+clique estende; solta um marcador arrastado na célula. */
export function CellGrid({ value, onChange, selection, onSelect }: { value: TitleBlock; onChange: (t: TitleBlock) => void; selection: TitleSelection; onSelect: (s: TitleSelection) => void }) {
  const styles = useStyles();
  const k = scaleOf(value);
  const range = expandRange(value, rangeOf(selection));
  const seen = new Set<string>();
  const cells: { row: number; col: number; rows: number; cols: number; text: string; image: boolean }[] = [];
  for (let r = 0; r < value.rows.length; r++)
    for (let c = 0; c < value.cols.length; c++) {
      const cell = cellAt(value, r, c);
      const key = `${cell.row}:${cell.col}`;
      if (seen.has(key)) continue;
      seen.add(key);
      cells.push({ row: cell.row, col: cell.col, rows: Math.min(cell.rows, value.rows.length - cell.row), cols: Math.min(cell.cols, value.cols.length - cell.col), text: cell.text, image: !!cell.image });
    }
  const drop = (e: DragEvent<HTMLDivElement>, row: number, col: number) => {
    const line = e.dataTransfer.getData(DRAG_MARKER);
    if (!line) return;
    e.preventDefault();
    onChange(appendToCell(value, row, col, line));
    onSelect({ anchor: { row, col }, focus: { row, col } });
  };
  return (
    <div
      className={styles.grid}
      role="grid"
      aria-label="Células do carimbo"
      style={{ gridTemplateColumns: value.cols.map((w) => `${Math.max(14, w * k)}px`).join(' '), gridTemplateRows: value.rows.map((h) => `${Math.max(18, h * k)}px`).join(' ') }}
    >
      {cells.map((c) => {
        const inside = c.row >= range.r0 && c.row <= range.r1 && c.col >= range.c0 && c.col <= range.c1;
        return (
          <div
            key={`${c.row}:${c.col}`}
            role="gridcell"
            aria-selected={inside}
            className={`${styles.cell}${inside ? ` ${styles.selected}` : ''}`}
            style={{ gridRow: `${c.row + 1} / span ${c.rows}`, gridColumn: `${c.col + 1} / span ${c.cols}`, ...(value.grid ? {} : { borderColor: 'transparent' }) }}
            title={c.text}
            onClick={(e) => onSelect(e.shiftKey ? { anchor: selection.anchor, focus: { row: c.row, col: c.col } } : { anchor: { row: c.row, col: c.col }, focus: { row: c.row, col: c.col } })}
            onDragOver={(e) => {
              if (!e.dataTransfer.types.includes(DRAG_MARKER)) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'copy';
            }}
            onDrop={(e) => drop(e, c.row, c.col)}
          >
            {c.image ? '🖼 ' : ''}
            {c.text}
          </div>
        );
      })}
    </div>
  );
}

const HALIGN: { value: CellAlign; label: string }[] = [
  { value: 'left', label: 'Esquerda' },
  { value: 'center', label: 'Centro' },
  { value: 'right', label: 'Direita' },
];
const VALIGN: { value: CellVAlign; label: string }[] = [
  { value: 'top', label: 'Topo' },
  { value: 'middle', label: 'Meio' },
  { value: 'bottom', label: 'Base' },
];

/** Lê uma imagem escolhida como endereço `data:` (embutida no quadro). */
function pickImage(then: (src: string) => void): void {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/png,image/jpeg,image/gif,image/bmp,image/svg+xml';
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' && then(reader.result);
    reader.readAsDataURL(file);
  });
  input.click();
}

export function TitleBlockEditor({ value, onChange, selection, onSelect }: { value: TitleBlock; onChange: (t: TitleBlock) => void; selection: TitleSelection; onSelect: (s: TitleSelection) => void }) {
  const form = useFormStyles();
  const range = expandRange(value, rangeOf(selection));
  const single = cellAt(value, range.r0, range.c0);
  const isSingle = single.row === range.r0 && single.col === range.c0 && single.row + single.rows - 1 >= range.r1 && single.col + single.cols - 1 >= range.c1;
  const { row, col } = { row: single.row, col: single.col };
  const set = (patch: Parameters<typeof updateCell>[3]) => onChange(updateCell(value, row, col, patch));
  const reselect = (r: number, c: number) => onSelect({ anchor: { row: r, col: c }, focus: { row: r, col: c } });

  return (
    <div className={form.form}>
      <Toolbar size="small" aria-label="Carimbo">
        <ToolbarButton icon={<TableCellsMergeRegular />} disabled={isSingle} onClick={() => onChange(mergeCells(value, range))}>
          Mesclar
        </ToolbarButton>
        <ToolbarButton icon={<TableCellsSplitRegular />} disabled={!isSingle || (single.rows === 1 && single.cols === 1)} onClick={() => onChange(splitCell(value, row, col))}>
          Dividir
        </ToolbarButton>
        <ToolbarDivider />
        <ToolbarButton icon={<TableInsertColumnRegular />} onClick={() => onChange(insertColumn(value, range.c1 + 1, 20))}>
          Inserir coluna
        </ToolbarButton>
        <ToolbarButton
          icon={<DeleteRegular />}
          disabled={value.cols.length <= 1}
          onClick={() => {
            onChange(removeColumn(value, range.c0));
            reselect(row, Math.max(0, Math.min(range.c0, value.cols.length - 2)));
          }}
        >
          Excluir coluna
        </ToolbarButton>
        <ToolbarButton icon={<TableInsertRowRegular />} onClick={() => onChange(insertRow(value, range.r1 + 1, 6))}>
          Inserir linha
        </ToolbarButton>
        <ToolbarButton
          icon={<DeleteRegular />}
          disabled={value.rows.length <= 1}
          onClick={() => {
            onChange(removeRow(value, range.r0));
            reselect(Math.max(0, Math.min(range.r0, value.rows.length - 2)), col);
          }}
        >
          Excluir linha
        </ToolbarButton>
      </Toolbar>
      <CellGrid value={value} onChange={onChange} selection={selection} onSelect={onSelect} />
      <div className={form.row}>
        <NumberField label={`Largura da coluna ${range.c0 + 1} (mm)`} value={value.cols[range.c0] ?? 20} min={2} max={500} onChange={(w) => onChange({ ...value, cols: value.cols.map((v, i) => (i === range.c0 ? w : v)) })} />
        <NumberField label={`Altura da linha ${range.r0 + 1} (mm)`} value={value.rows[range.r0] ?? 6} min={2} max={300} onChange={(h) => onChange({ ...value, rows: value.rows.map((v, i) => (i === range.r0 ? h : v)) })} />
        <Checkbox label="Linhas de grade" checked={value.grid} onChange={(_, d) => onChange({ ...value, grid: !!d.checked })} />
      </div>
      {isSingle ? (
        <>
          <Field label="Texto da célula" hint={'Cada linha: texto fixo, "entre aspas", %Variável, Page.Atributo ou Project.Atributo.'}>
            <Textarea value={single.text} rows={3} onChange={(_, d) => set({ text: d.value })} resize="vertical" />
          </Field>
          <div className={form.row}>
            <Field label="Horizontal">
              <Select value={single.halign} onChange={(_, d) => set({ halign: d.value as CellAlign })}>
                {HALIGN.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Vertical">
              <Select value={single.valign} onChange={(_, d) => set({ valign: d.value as CellVAlign })}>
                {VALIGN.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </Select>
            </Field>
            <NumberField label="Altura da letra (mm)" value={single.height} min={0.5} max={50} onChange={(height) => set({ height })} />
            <Button icon={<ImageRegular />} onClick={() => pickImage((image) => set({ image }))}>
              {single.image ? 'Trocar imagem…' : 'Imagem…'}
            </Button>
            {single.image && (
              <Button
                onClick={() => {
                  const { image: _drop, ...rest } = single;
                  onChange({ ...value, cells: [...value.cells.filter((c) => c !== cellAt(value, row, col)), rest] });
                }}
              >
                Sem imagem
              </Button>
            )}
          </div>
        </>
      ) : (
        <span className={form.note}>Várias células escolhidas: Mesclar junta todas numa só.</span>
      )}
    </div>
  );
}
