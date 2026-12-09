/**
 * Editor de quadros (6.2), em etapas como assistente (Anterior, Próximo ou
 * clique na aba): 1 Tamanho, 2 Bordas, 3 Divisões, 4 Carimbo, 5 Atributos
 * e variáveis, 6 Posição do carimbo. A prévia ao lado mostra o quadro com o
 * nome de cada campo no lugar do valor; "Salvar arquivo…" grava um arquivo
 * de quadro para usar em outros projetos.
 */
import { Button, Checkbox, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, Input, makeStyles, Radio, RadioGroup, Select, Tab, TabList, tokens } from '@fluentui/react-components';
import { AddRegular, DeleteRegular, SaveRegular } from '@fluentui/react-icons';
import { appendToCell, type DivisionLabels, divisionLabels, type FrameAttribute, type FrameCorner, type FrameDivision, type FrameSpec } from '@sf/document';
import { designScope, layoutFrame, MARKERS, UNITS_PER_MM } from '@sf/editor';
import { useMemo, useState } from 'react';
import type { App } from '../../app/app.ts';
import { useFormStyles } from '../component/fields.tsx';
import { LineFields, NumberField } from './fields.tsx';
import { FramePreview } from './FramePreview.tsx';
import { parseSize, SizeForm, sizeDraft, type SizeDraft } from './SizeForm.tsx';
import { CellGrid, DRAG_MARKER, rangeOf, TitleBlockEditor, type TitleSelection } from './TitleBlockEditor.tsx';

const useStyles = makeStyles({
  surface: { width: '1000px', maxWidth: '96vw' },
  body: { display: 'flex', gap: tokens.spacingHorizontalL, paddingTop: tokens.spacingVerticalS, alignItems: 'flex-start' },
  step: { flexGrow: 1, minWidth: 0, minHeight: '440px', maxHeight: '62vh', overflowY: 'auto', paddingRight: tokens.spacingHorizontalS },
  list: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalXS },
  chip: { padding: '2px 6px', border: `1px solid ${tokens.colorNeutralStroke1}`, borderRadius: tokens.borderRadiusMedium, cursor: 'grab', backgroundColor: tokens.colorNeutralBackground2 },
  chips: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalXS },
});

const STEPS = [
  { id: 'size', label: '1 Tamanho' },
  { id: 'borders', label: '2 Bordas' },
  { id: 'divisions', label: '3 Divisões' },
  { id: 'title', label: '4 Carimbo' },
  { id: 'attributes', label: '5 Atributos' },
  { id: 'position', label: '6 Posição' },
] as const;
type StepId = (typeof STEPS)[number]['id'];

const LABEL_STYLES: { value: DivisionLabels; label: string }[] = [
  { value: 'numbers', label: 'Números' },
  { value: 'upper', label: 'Letras maiúsculas' },
  { value: 'lower', label: 'Letras minúsculas' },
];

function DivisionFields({ title, value, onChange }: { title: string; value: FrameDivision; onChange: (d: FrameDivision) => void }) {
  const form = useFormStyles();
  const sample = divisionLabels(Math.min(value.mode === 'count' ? value.count : 8, 12), value.labels, value.first, value.reverse);
  return (
    <div className={form.form}>
      <Checkbox label={title} checked={value.show} onChange={(_, d) => onChange({ ...value, show: !!d.checked })} />
      {value.show && (
        <>
          <RadioGroup layout="horizontal" value={value.mode} onChange={(_, d) => onChange({ ...value, mode: d.value as FrameDivision['mode'] })}>
            <Radio value="count" label="Quantidade fixa (divide igualmente)" />
            <Radio value="width" label="Largura fixa (a partir do centro)" />
          </RadioGroup>
          <div className={form.row}>
            {value.mode === 'count' ? (
              <NumberField label="Quantidade" value={value.count} min={1} max={100} integer onChange={(count) => onChange({ ...value, count })} />
            ) : (
              <NumberField label="Largura (mm)" value={value.width} min={5} max={1000} onChange={(width) => onChange({ ...value, width })} />
            )}
            <Field label="Rótulos">
              <Select value={value.labels} onChange={(_, d) => onChange({ ...value, labels: d.value as DivisionLabels })}>
                {LABEL_STYLES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </Field>
            <NumberField label={value.labels === 'numbers' ? 'Primeiro número' : 'Primeira letra (1 = A)'} value={value.first} min={value.labels === 'numbers' ? -999 : 1} max={999} integer onChange={(first) => onChange({ ...value, first })} />
          </div>
          <Checkbox label="Sentido invertido" checked={value.reverse} onChange={(_, d) => onChange({ ...value, reverse: !!d.checked })} />
          <span className={form.note}>{`${sample.join(', ')}${value.mode === 'width' || value.count > 12 ? '…' : ''}`}</span>
        </>
      )}
    </div>
  );
}

const CORNERS: { value: FrameCorner; label: string }[] = [
  { value: 'bottom-right', label: 'Inferior direito' },
  { value: 'bottom-left', label: 'Inferior esquerdo' },
  { value: 'top-right', label: 'Superior direito' },
  { value: 'top-left', label: 'Superior esquerdo' },
];

/** Nome de atributo válido nos textos ligados (Page.Nome): letras, números e sublinhado. */
const validName = (n: string) => /^[\p{L}_][\p{L}\p{N}_]*$/u.test(n);

function AttributesStep({ spec, onChange, selection, onSelect }: { spec: FrameSpec; onChange: (s: FrameSpec) => void; selection: TitleSelection; onSelect: (s: TitleSelection) => void }) {
  const form = useFormStyles();
  const styles = useStyles();
  const [name, setName] = useState('');
  const taken = spec.attributes.some((a) => a.name === name.trim());
  const nameError = name && (!validName(name.trim()) ? 'Use letras, números e sublinhado.' : taken ? 'Já existe.' : undefined);
  const setAttr = (i: number, patch: Partial<FrameAttribute>) => onChange({ ...spec, attributes: spec.attributes.map((a, k) => (k === i ? { ...a, ...patch } : a)) });
  const insert = (line: string) => {
    const r = rangeOf(selection);
    onChange({ ...spec, title: appendToCell(spec.title, r.r0, r.c0, line) });
  };
  const chip = (line: string, label: string) => (
    <span key={line} className={styles.chip} draggable onDragStart={(e) => e.dataTransfer.setData(DRAG_MARKER, line)} onDoubleClick={() => insert(line)} title={`${line} — arraste para uma célula ou clique duas vezes para pôr na célula escolhida`}>
      {label}
    </span>
  );
  return (
    <div className={form.form}>
      <span className={form.note}>Arraste um atributo ou uma variável para uma célula do carimbo (ou clique duas vezes para pôr na célula escolhida).</span>
      <strong>Atributos do quadro</strong>
      <div className={styles.list}>
        {spec.attributes.map((a, i) => (
          <div key={a.name} className={form.row}>
            {chip(`Page.${a.name}`, a.name)}
            <Field label="Nome exibido">
              <Input value={a.label} onChange={(_, d) => setAttr(i, { label: d.value })} style={{ width: 160 }} />
            </Field>
            <Field label="Valor padrão">
              <Input value={a.value} onChange={(_, d) => setAttr(i, { value: d.value })} style={{ width: 160 }} />
            </Field>
            <Button icon={<DeleteRegular />} aria-label={`Excluir o atributo ${a.name}`} onClick={() => onChange({ ...spec, attributes: spec.attributes.filter((_, k) => k !== i) })} />
          </div>
        ))}
        <div className={form.row}>
          <Field label="Novo atributo" {...(nameError ? { validationMessage: nameError } : {})}>
            <Input value={name} onChange={(_, d) => setName(d.value)} placeholder="Nome (ex.: Revisao)" style={{ width: 200 }} />
          </Field>
          <Button
            icon={<AddRegular />}
            disabled={!name.trim() || !!nameError}
            onClick={() => {
              onChange({ ...spec, attributes: [...spec.attributes, { name: name.trim(), label: name.trim(), value: '' }] });
              setName('');
            }}
          >
            Acrescentar
          </Button>
        </div>
      </div>
      <strong>Variáveis predefinidas</strong>
      <div className={styles.chips}>{MARKERS.map((m) => chip(`%${m.name}`, m.label))}</div>
      <strong>Carimbo</strong>
      <CellGrid value={spec.title} onChange={(title) => onChange({ ...spec, title })} selection={selection} onSelect={onSelect} />
    </div>
  );
}

export interface FrameEditorProps {
  app: App;
  spec: FrameSpec;
  onOk: (spec: FrameSpec) => void;
  onClose: () => void;
}

export function FrameEditor({ app, spec: initial, onOk, onClose }: FrameEditorProps) {
  const styles = useStyles();
  const form = useFormStyles();
  const [spec, setSpec] = useState(initial);
  const [step, setStep] = useState<StepId>('size');
  const [size, setSize] = useState<SizeDraft>(() => sizeDraft(initial));
  const [selection, setSelection] = useState<TitleSelection>({ anchor: { row: 0, col: 0 }, focus: { row: 0, col: 0 } });
  const index = STEPS.findIndex((s) => s.id === step);
  const scope = useMemo(() => designScope(spec.attributes), [spec.attributes]);
  const sheet = parseSize(size) ?? { width: spec.width, height: spec.height };
  const current: FrameSpec = { ...spec, width: sheet.width, height: sheet.height };
  // Destaque da célula escolhida na prévia, nas etapas do carimbo.
  const marks = useMemo(() => {
    if (step !== 'title' && step !== 'attributes') return [];
    const layout = layoutFrame(current, { x: 0, y: 0, w: sheet.width * UNITS_PER_MM, h: sheet.height * UNITS_PER_MM }, scope);
    const r = rangeOf(selection);
    return layout.cells.filter((c) => c.cell.row <= Math.max(r.r0, r.r1) && c.cell.row + c.cell.rows - 1 >= Math.min(r.r0, r.r1) && c.cell.col <= Math.max(r.c0, r.c1) && c.cell.col + c.cell.cols - 1 >= Math.min(r.c0, r.c1)).map((c) => c.rect);
  }, [step, current, sheet.width, sheet.height, scope, selection]);
  const sizeOk = parseSize(size) !== undefined;

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface className={styles.surface}>
        <DialogBody>
          <DialogTitle>Editor de quadros de desenho</DialogTitle>
          <DialogContent>
            <TabList selectedValue={step} onTabSelect={(_, d) => setStep(d.value as StepId)} size="small">
              {STEPS.map((s) => (
                <Tab key={s.id} value={s.id}>
                  {s.label}
                </Tab>
              ))}
            </TabList>
            <div className={styles.body}>
              <div className={styles.step}>
                {step === 'size' && (
                  <div className={form.form}>
                    <Field label="Designação">
                      <Input value={spec.name} onChange={(_, d) => setSpec({ ...spec, name: d.value })} />
                    </Field>
                    <SizeForm value={size} onChange={setSize} />
                    <span className={form.note}>O tamanho é o preferido: aplicado às páginas que usam o quadro. O quadro se ajusta a qualquer folha.</span>
                  </div>
                )}
                {step === 'borders' && (
                  <div className={form.form}>
                    <LineFields title="Linha externa" value={spec.outer} onChange={(outer) => setSpec({ ...spec, outer })} />
                    <LineFields title="Linha interna" value={spec.inner} onChange={(inner) => setSpec({ ...spec, inner })} />
                    <strong>Margem externa (até a borda do papel)</strong>
                    <div className={form.row}>
                      {(['left', 'top', 'right', 'bottom'] as const).map((side) => (
                        <NumberField key={side} label={{ left: 'Esquerda', top: 'Superior', right: 'Direita', bottom: 'Inferior' }[side]} value={spec.margins[side]} min={0} max={200} onChange={(v) => setSpec({ ...spec, margins: { ...spec.margins, [side]: v } })} />
                      ))}
                    </div>
                    <NumberField label="Margem interna (entre as linhas, faixa dos rótulos) (mm)" value={spec.band} min={0} max={50} onChange={(band) => setSpec({ ...spec, band })} />
                    <Checkbox label="Marcas de centro" checked={spec.centerMarks} onChange={(_, d) => setSpec({ ...spec, centerMarks: !!d.checked })} />
                    <Checkbox label="Marcas de dobra" checked={spec.foldMarks} onChange={(_, d) => setSpec({ ...spec, foldMarks: !!d.checked })} />
                  </div>
                )}
                {step === 'divisions' && (
                  <div className={form.form}>
                    <DivisionFields title="Colunas (rótulos em cima e embaixo)" value={spec.cols} onChange={(cols) => setSpec({ ...spec, cols })} />
                    <DivisionFields title="Linhas (rótulos à esquerda e à direita)" value={spec.rows} onChange={(rows) => setSpec({ ...spec, rows })} />
                  </div>
                )}
                {step === 'title' && <TitleBlockEditor value={spec.title} onChange={(title) => setSpec({ ...spec, title })} selection={selection} onSelect={setSelection} />}
                {step === 'attributes' && <AttributesStep spec={spec} onChange={setSpec} selection={selection} onSelect={setSelection} />}
                {step === 'position' && (
                  <div className={form.form}>
                    <Field label="Canto do quadro interno">
                      <RadioGroup value={spec.title.corner} onChange={(_, d) => setSpec({ ...spec, title: { ...spec.title, corner: d.value as FrameCorner } })}>
                        {CORNERS.map((c) => (
                          <Radio key={c.value} value={c.value} label={c.label} />
                        ))}
                      </RadioGroup>
                    </Field>
                    <div className={form.row}>
                      <NumberField label="Afastamento horizontal (mm)" value={spec.title.dx} min={0} max={1000} onChange={(dx) => setSpec({ ...spec, title: { ...spec.title, dx } })} />
                      <NumberField label="Afastamento vertical (mm)" value={spec.title.dy} min={0} max={1000} onChange={(dy) => setSpec({ ...spec, title: { ...spec.title, dy } })} />
                    </div>
                  </div>
                )}
              </div>
              <FramePreview frame={{ inherit: false, spec: current }} sheet={sheet} scope={scope} width={300} height={360} marks={marks} />
            </div>
          </DialogContent>
          <DialogActions fluid>
            <Button icon={<SaveRegular />} disabled={!sizeOk} onClick={() => void app.files.saveFrame(current)}>
              Salvar arquivo…
            </Button>
            <span style={{ flexGrow: 1 }} />
            <Button disabled={index <= 0} onClick={() => setStep(STEPS[index - 1]?.id ?? 'size')}>
              Anterior
            </Button>
            <Button disabled={index >= STEPS.length - 1} onClick={() => setStep(STEPS[index + 1]?.id ?? 'position')}>
              Próximo
            </Button>
            <Button
              appearance="primary"
              disabled={!sizeOk}
              onClick={() => {
                onOk(current);
                onClose();
              }}
            >
              OK
            </Button>
            <Button onClick={onClose}>Cancelar</Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
