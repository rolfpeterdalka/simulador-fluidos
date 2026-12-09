/**
 * Importar DXF (6.11, D149): arquivo, papel de destino (a pré-visualização
 * tem o mesmo formato), espaço do modelo, espaço do papel, objetos ocultos,
 * fator de escala e ajustar ao papel. O desenho entra na página como um
 * grupo de elementos gráficos e textos, no canto da folha.
 */
import { Button, Checkbox, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, Input, makeStyles, Select, tokens } from '@fluentui/react-components';
import { type DxfDrawing, dxfObjects, type DxfOptions, dxfSelected, dxfShapes, type PageEditor, parseDxf } from '@sf/editor';
import { useMemo, useState } from 'react';
import { useFormStyles } from '../component/fields.tsx';

const useStyles = makeStyles({
  preview: { border: `1px solid ${tokens.colorNeutralStroke2}`, background: '#fff', display: 'block', margin: '0 auto' },
});

const PAPERS: Record<string, { w: number; h: number; label: string }> = {
  A4L: { w: 297, h: 210, label: 'A4 paisagem' },
  A4P: { w: 210, h: 297, label: 'A4 retrato' },
  A3L: { w: 420, h: 297, label: 'A3 paisagem' },
  A3P: { w: 297, h: 420, label: 'A3 retrato' },
  A2L: { w: 594, h: 420, label: 'A2 paisagem' },
  A1L: { w: 841, h: 594, label: 'A1 paisagem' },
  A0L: { w: 1189, h: 841, label: 'A0 paisagem' },
};

interface Props {
  editor: PageEditor;
  onClose: () => void;
}

export function DxfImportDialog({ editor, onClose }: Props) {
  const styles = useStyles();
  const form = useFormStyles();
  const sheet = editor.state.sheet;
  const papers = { page: { w: sheet.w / 4, h: sheet.h / 4, label: 'Folha da página' }, ...PAPERS };
  const [file, setFile] = useState<{ name: string; drawing: DxfDrawing } | undefined>();
  const [error, setError] = useState('');
  const [paper, setPaper] = useState<keyof typeof papers>('page');
  const [opts, setOpts] = useState({ model: true, paper: false, hidden: false, scale: 1, fit: true });
  const target = papers[paper];
  const options: DxfOptions = { model: opts.model, paper: opts.paper, hidden: opts.hidden, scale: opts.scale, ...(opts.fit ? { fit: { w: target.w, h: target.h } } : {}) };
  const preview = useMemo(() => (file ? dxfShapes(file.drawing, options) : []), [file, options.model, options.paper, options.hidden, options.scale, options.fit?.w, options.fit?.h]);
  const count = file ? dxfSelected(file.drawing, options).length : 0;

  const read = async (f: File | undefined) => {
    if (!f) return;
    try {
      const text = await f.text();
      const drawing = parseDxf(text);
      if (!drawing.items.length) throw new Error('nenhuma entidade de desenho reconhecida');
      setFile({ name: f.name, drawing });
      setError('');
      setOpts((o) => ({ ...o, paper: !drawing.items.some((i) => !i.paper) }));
    } catch (e) {
      setFile(undefined);
      setError(`Não foi possível ler ${f.name}: ${(e as Error).message}.`);
    }
  };
  const save = () => {
    if (!file) return;
    const done = editor.setBlock('@dxf', { arquivo: file.name }, (id, measure) => dxfObjects(file.drawing, options, id, measure), { at: { x: sheet.x + 40, y: sheet.y + 40 }, label: 'Importar DXF' });
    if (done) onClose();
  };

  // Pré-visualização no formato do papel: 380 px na maior dimensão.
  const k = 380 / Math.max(target.w, target.h) / 4;
  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 760, maxWidth: '96vw' }}>
        <DialogBody>
          <DialogTitle>Importar DXF</DialogTitle>
          <DialogContent>
            <div className={form.form}>
              <div className={form.row}>
                <input type="file" accept=".dxf" aria-label="Arquivo DXF" onChange={(e) => void read(e.target.files?.[0])} />
                {file && <span className={form.note}>{`${count} objetos escolhidos de ${file.drawing.items.length}`}</span>}
              </div>
              {error && <span className={form.note}>{error}</span>}
              <div className={form.row} style={{ flexWrap: 'wrap', alignItems: 'end' }}>
                <Field label="Papel de destino">
                  <Select value={paper} onChange={(_, d) => setPaper(d.value as keyof typeof papers)}>
                    {Object.entries(papers).map(([key, p]) => (
                      <option key={key} value={key}>{`${p.label} (${Math.round(p.w)} × ${Math.round(p.h)} mm)`}</option>
                    ))}
                  </Select>
                </Field>
                <Checkbox label="Espaço do modelo" checked={opts.model} onChange={(_, d) => setOpts({ ...opts, model: d.checked === true })} />
                <Checkbox label="Espaço do papel" checked={opts.paper} onChange={(_, d) => setOpts({ ...opts, paper: d.checked === true })} />
                <Checkbox label="Objetos ocultos" checked={opts.hidden} onChange={(_, d) => setOpts({ ...opts, hidden: d.checked === true })} />
                <Checkbox label="Ajustar ao papel" checked={opts.fit} onChange={(_, d) => setOpts({ ...opts, fit: d.checked === true })} />
                <Field label="Fator de escala">
                  <Input type="number" disabled={opts.fit} value={String(opts.scale)} style={{ width: 90 }} onChange={(_, d) => setOpts({ ...opts, scale: Math.max(1e-6, Number(d.value.replace(',', '.')) || 1) })} />
                </Field>
              </div>
              <svg className={styles.preview} width={target.w * 4 * k} height={target.h * 4 * k} viewBox={`0 0 ${target.w * 4} ${target.h * 4}`}>
                <g transform="translate(40 40)" fill="none" strokeWidth={1.2}>
                  {preview.map((p, i) => {
                    if (!('shape' in p)) return (
                      <text key={i} x={p.x} y={p.y + p.height} fontSize={p.height} fill={p.color ?? '#222'} stroke="none" fontFamily="Arial" transform={p.rotation ? `rotate(${-p.rotation} ${p.x} ${p.y + p.height})` : undefined}>
                        {p.text}
                      </text>
                    );
                    const s = p.shape;
                    const stroke = s.color ?? '#222';
                    if (s.kind === 'line') return <line key={i} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke={stroke} />;
                    if (s.kind === 'polyline') return s.closed ? <polygon key={i} points={s.points.join(' ')} stroke={stroke} /> : <polyline key={i} points={s.points.join(' ')} stroke={stroke} />;
                    if (s.kind === 'circle') return <circle key={i} cx={s.cx} cy={s.cy} r={s.r} stroke={stroke} />;
                    if (s.kind === 'arc') {
                      const rad = (a: number) => (a * Math.PI) / 180;
                      const span = (((s.end - s.start) % 360) + 360) % 360 || 360;
                      const a0 = { x: s.cx + s.r * Math.cos(rad(s.start)), y: s.cy - s.r * Math.sin(rad(s.start)) };
                      const a1 = { x: s.cx + s.r * Math.cos(rad(s.end)), y: s.cy - s.r * Math.sin(rad(s.end)) };
                      return <path key={i} d={`M ${a0.x} ${a0.y} A ${s.r} ${s.r} 0 ${span > 180 ? 1 : 0} 0 ${a1.x} ${a1.y}`} stroke={stroke} />;
                    }
                    return null;
                  })}
                </g>
              </svg>
              <span className={form.note}>A pré-visualização tem o formato do papel escolhido; o desenho entra como grupo no canto da folha.</span>
            </div>
          </DialogContent>
          <DialogActions>
            <Button appearance="primary" disabled={!file || !count} onClick={save}>
              Importar
            </Button>
            <Button onClick={onClose}>Cancelar</Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
