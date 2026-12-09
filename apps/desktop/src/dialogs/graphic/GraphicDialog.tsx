/**
 * Propriedades de um elemento gráfico (5.11): traço (cor, espessura, estilo
 * e pontas), preenchimento, arco de círculo ou de elipse pelos ângulos
 * inicial e final com o fechamento (setor ou segmento), polilinha fechada,
 * imagem embutida ou vinculada e plano de fundo.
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
  Radio,
  RadioGroup,
  Select,
} from '@fluentui/react-components';
import { fillable, hasCaps, type PageEditor, type StrokeStyle, strokeOf, withoutFill, withStroke } from '@sf/editor';
import type { Cap, Dash, Shape, Style, SymbolDef } from '@sf/symbols';
import { type FormEvent, useMemo, useState } from 'react';
import { HatchFields, withHatch } from './HatchFields.tsx';
import { DimensionFields } from './DimensionFields.tsx';
import { useFormStyles } from '../component/fields.tsx';
import { SymbolPreview } from '../component/SymbolPreview.tsx';
import { ChoiceSelect, ColorField } from './controls.tsx';
import { pickImage } from './image-file.ts';
import { CAP_OPTIONS, DASH_OPTIONS, WIDTH_OPTIONS } from './stroke-options.ts';

const TITLE: Record<Shape['kind'], string> = {
  line: 'Linha',
  polyline: 'Polilinha',
  rect: 'Retângulo',
  dimension: 'Cota',
  circle: 'Círculo',
  ellipse: 'Elipse',
  arc: 'Arco',
  image: 'Imagem',
  text: 'Texto',
};

const styleOf = (s: Shape): Style => ({
  ...(s.color ? { color: s.color } : {}),
  ...(s.fill ? { fill: s.fill } : {}),
  ...(s.width !== undefined ? { width: s.width } : {}),
  ...(s.dash ? { dash: s.dash } : {}),
  ...(s.hatch ? { hatch: s.hatch } : {}),
  ...(s.hatchFollow ? { hatchFollow: true } : {}),
});

/** Círculo ou elipse viram arco (de 0° a 90°) e voltam. */
function toArc(s: Shape): Shape {
  if (s.kind === 'circle') return { ...styleOf(s), kind: 'arc', cx: s.cx, cy: s.cy, r: s.r, start: 0, end: 90 };
  if (s.kind === 'ellipse') return { ...styleOf(s), kind: 'arc', cx: s.cx, cy: s.cy, r: s.rx, ry: s.ry, start: 0, end: 90 };
  return s;
}

function fromArc(s: Shape): Shape {
  if (s.kind !== 'arc') return s;
  return s.ry === undefined ? { ...styleOf(s), kind: 'circle', cx: s.cx, cy: s.cy, r: s.r } : { ...styleOf(s), kind: 'ellipse', cx: s.cx, cy: s.cy, rx: s.r, ry: s.ry };
}

/** Elemento sem preenchimento (o que deixou de ser fechado). */
const unfilled = withoutFill;

interface Props {
  editor: PageEditor;
  ident: string;
  onClose: () => void;
}

export function GraphicDialog({ editor, ident, onClose }: Props) {
  const form = useFormStyles();
  const item = editor.state.scene.components.get(ident);
  const [shape, setShape] = useState<Shape | undefined>(item?.graphic);
  const [background, setBackground] = useState((item?.object.zLocation ?? 0) < 0);
  const preview = useMemo<SymbolDef | undefined>(
    () => (item && shape ? { width: item.symbol.width, height: item.symbol.height, layers: [{ id: 'preview', shapes: [shape] }], connectors: [], displays: [], rest: {} } : undefined),
    [item, shape],
  );
  if (!item || !shape || !preview) return null;

  const stroke = strokeOf(shape);
  const setStroke = (p: Partial<StrokeStyle>) => setShape(withStroke(shape, p));
  const round = shape.kind === 'circle' || shape.kind === 'ellipse' || shape.kind === 'arc';
  const linked = shape.kind === 'image' && !shape.src.startsWith('data:');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    editor.applyGraphicProperties(ident, shape, background);
    onClose();
  };

  const replaceImage = async () => {
    const src = await pickImage();
    if (src && shape.kind === 'image') setShape({ ...shape, src });
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 520, maxWidth: '95vw' }}>
        <form onSubmit={submit}>
          <DialogBody>
            <DialogTitle>{TITLE[shape.kind]}</DialogTitle>
            <DialogContent>
              <div className={form.form}>
                <SymbolPreview symbol={preview} width={480} height={110} />
                {shape.kind !== 'image' && (
                  <>
                    <ColorField label="Cor do traço" value={stroke.color} none="Automática" onChange={(color) => setStroke({ color })} />
                    <div className={form.row}>
                      <ChoiceSelect label="Espessura" options={WIDTH_OPTIONS} value={String(stroke.width)} onChange={(v) => setStroke({ width: Number(v) })} />
                      <ChoiceSelect label="Estilo" options={DASH_OPTIONS} value={stroke.dash ?? ''} onChange={(v) => setStroke({ dash: (v || undefined) as Dash | undefined })} />
                    </div>
                  </>
                )}
                {hasCaps(shape) && (
                  <div className={form.row}>
                    <ChoiceSelect label="Início" options={CAP_OPTIONS} value={stroke.start ?? ''} onChange={(v) => setStroke({ start: (v || undefined) as Cap | undefined })} />
                    <ChoiceSelect label="Fim" options={CAP_OPTIONS} value={stroke.end ?? ''} onChange={(v) => setStroke({ end: (v || undefined) as Cap | undefined })} />
                  </div>
                )}
                {shape.kind === 'polyline' && (
                  <Checkbox
                    label="Fechada"
                    checked={!!shape.closed}
                    onChange={(_, d) => {
                      const { points } = shape;
                      setShape(d.checked ? withStroke({ ...shape, points, closed: true }, { start: undefined, end: undefined }) : unfilled({ ...styleOf(shape), kind: 'polyline', points }));
                    }}
                  />
                )}
                {round && (
                  <Checkbox label="Arco (ângulos inicial e final)" checked={shape.kind === 'arc'} onChange={(_, d) => setShape(d.checked ? toArc(shape) : fromArc(shape))} />
                )}
                {shape.kind === 'arc' && (
                  <div className={form.row}>
                    <Field label="Ângulo inicial (°)">
                      <Input type="number" value={String(shape.start)} onChange={(_, d) => Number.isFinite(Number(d.value)) && setShape({ ...shape, start: Number(d.value) })} />
                    </Field>
                    <Field label="Ângulo final (°)">
                      <Input type="number" value={String(shape.end)} onChange={(_, d) => Number.isFinite(Number(d.value)) && setShape({ ...shape, end: Number(d.value) })} />
                    </Field>
                    <ChoiceSelect
                      label="Fechamento"
                      options={[
                        { value: '', label: 'Aberto' },
                        { value: 'sector', label: 'Setor (pelo centro)' },
                        { value: 'segment', label: 'Segmento (pela corda)' },
                      ]}
                      value={shape.closure ?? ''}
                      onChange={(v) => {
                        const open = { ...shape };
                        delete open.closure;
                        setShape(v ? { ...shape, closure: v as 'sector' | 'segment' } : unfilled(open));
                      }}
                    />
                  </div>
                )}
                {fillable(shape) && <ColorField label="Preenchimento" value={shape.fill} none="Sem preenchimento" onChange={(fill) => setShape(fill ? { ...shape, fill } : withHatch(unfilled(shape), shape.hatch ?? [], shape.hatchFollow === true))} />}
                {fillable(shape) && <HatchFields shape={shape} onChange={setShape} />}
                {shape.kind === 'dimension' && <DimensionFields shape={shape} scale={Math.sqrt(Math.abs(item.matrix[0] * item.matrix[3] - item.matrix[1] * item.matrix[2])) || 1} onChange={setShape} />}
                {shape.kind === 'image' && (
                  <>
                    <Field label="Arquivo da imagem" hint="Imagens grandes deixam o redesenho lento.">
                      <RadioGroup
                        layout="horizontal"
                        value={linked ? 'link' : 'embed'}
                        onChange={(_, d) => {
                          if (d.value === 'link') setShape({ ...shape, src: '' });
                          else void replaceImage();
                        }}
                      >
                        <Radio value="embed" label="Embutida na página" />
                        <Radio value="link" label="Vinculada" />
                      </RadioGroup>
                    </Field>
                    {linked ? (
                      <Field label="Caminho ou endereço do arquivo">
                        <Input value={shape.src} onChange={(_, d) => setShape({ ...shape, src: d.value })} />
                      </Field>
                    ) : (
                      <Button onClick={() => void replaceImage()}>Trocar imagem…</Button>
                    )}
                  </>
                )}
                <Checkbox label="Plano de fundo (atrás das linhas e dos símbolos)" checked={background} onChange={(_, d) => setBackground(d.checked === true)} />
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
