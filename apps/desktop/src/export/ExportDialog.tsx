/**
 * Exportar página (6.11): formato, resolução, profundidade de cor, fundo
 * transparente e grade; no PDF, a página ativa ou todas. A imagem grande é
 * desenhada em faixas, com progresso, e pode ser cancelada. As escolhas
 * valem até fechar o programa.
 */
import { Button, Checkbox, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, ProgressBar, Radio, RadioGroup, Select } from '@fluentui/react-components';
import { type ColorDepth, FORMAT_DEPTHS, type PageEditor, rasterProblem, rasterSize } from '@sf/editor';
import { type FormEvent, useState } from 'react';
import type { App } from '../app/app.ts';
import { useFormStyles } from '../dialogs/component/fields.tsx';
import { NumberField } from '../dialogs/frame/fields.tsx';
import { type ExportChoice, type ExportFormat, exportBytes, FORMAT_KIND, outputPages, pageFileName } from './output.ts';

const FORMATS: readonly [ExportFormat, string][] = [
  ['png', 'PNG (imagem)'],
  ['jpeg', 'JPEG (imagem com perdas)'],
  ['bmp', 'BMP (imagem sem compressão)'],
  ['tiff', 'TIFF (imagem)'],
  ['gif', 'GIF (imagem de 256 cores)'],
  ['svg', 'SVG (desenho vetorial)'],
  ['pdf', 'PDF (documento vetorial)'],
  ['wmf', 'WMF (metarquivo vetorial)'],
];

export const DEPTH_LABEL: Record<ColorDepth, string> = {
  rgba: '32 bits (cores e transparência)',
  rgb: '24 bits (16,7 milhões de cores)',
  palette: '8 bits (256 cores)',
  gray: '8 bits (256 tons de cinza)',
  mono: '1 bit (preto e branco)',
};

let last: ExportChoice = { format: 'png', dpi: 150, depth: 'rgba', quality: 90, transparent: false, grid: false, allPages: false };

const isRaster = (f: ExportFormat): f is Exclude<ExportFormat, 'svg' | 'pdf' | 'wmf'> => f !== 'svg' && f !== 'pdf' && f !== 'wmf';

/** A profundidade vale para o formato; senão a padrão dele. */
function fixDepth(c: ExportChoice): ExportChoice {
  if (!isRaster(c.format)) return c;
  const depths = FORMAT_DEPTHS[c.format];
  return depths.includes(c.depth) ? c : { ...c, depth: depths[0] as ColorDepth };
}

/** O formato guarda transparência com essa profundidade. */
export function canBeTransparent(c: ExportChoice): boolean {
  if (c.format === 'wmf') return false;
  if (!isRaster(c.format)) return true;
  if (c.format === 'jpeg' || c.format === 'bmp') return false;
  return c.depth === 'rgba' || c.depth === 'palette';
}

export function ExportDialog({ app, editor, onClose }: { app: App; editor: PageEditor; onClose: () => void }) {
  const form = useFormStyles();
  const [choice, setChoice] = useState<ExportChoice>(() => fixDepth(last));
  const [busy, setBusy] = useState<{ done: number; abort: AbortController }>();
  const [error, setError] = useState<string>();
  const set = (p: Partial<ExportChoice>) => setChoice((c) => fixDepth({ ...c, ...p }));
  const rasterFormat = isRaster(choice.format) ? choice.format : undefined;
  const raster = rasterFormat !== undefined;
  const size = rasterSize(editor.state.sheet, choice.dpi);
  const problem = rasterFormat ? rasterProblem(rasterFormat, size) : undefined;
  const transparent = canBeTransparent(choice);
  const pageCount = outputPages(app).length;
  const dpiOk = Number.isInteger(choice.dpi) && choice.dpi >= 10 && choice.dpi <= 2400;

  const run = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || problem || !dpiOk) return;
    last = choice;
    const abort = new AbortController();
    setBusy({ done: 0, abort });
    setError(undefined);
    try {
      const name = pageFileName(app, editor);
      const bytes = await exportBytes(app, editor, { ...choice, transparent: transparent && choice.transparent }, name, {
        signal: abort.signal,
        onProgress: (done) => setBusy((b) => b && { ...b, done }),
      });
      if (abort.signal.aborted) return;
      const saved = await app.files.host.save(bytes, name, FORMAT_KIND[choice.format], undefined, true);
      if (saved) onClose();
      else setBusy(undefined);
    } catch (err) {
      setBusy(undefined);
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const cancel = () => {
    if (busy) {
      busy.abort.abort();
      setBusy(undefined);
    } else onClose();
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && cancel()}>
      <DialogSurface style={{ width: 460, maxWidth: '95vw' }}>
        <form onSubmit={run}>
          <DialogBody>
            <DialogTitle>Exportar página</DialogTitle>
            <DialogContent>
              <div className={form.form}>
                <Field label="Formato">
                  <Select value={choice.format} disabled={!!busy} onChange={(_, d) => set({ format: d.value as ExportFormat })}>
                    {FORMATS.map(([f, label]) => (
                      <option key={f} value={f}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </Field>
                {choice.format === 'pdf' && pageCount > 1 && (
                  <Field label="Páginas">
                    <RadioGroup value={choice.allPages ? 'all' : 'one'} disabled={!!busy} onChange={(_, d) => set({ allPages: d.value === 'all' })}>
                      <Radio value="one" label="Página ativa" />
                      <Radio value="all" label={`Todas as páginas (${pageCount})`} />
                    </RadioGroup>
                  </Field>
                )}
                {rasterFormat && (
                  <>
                    <div className={form.row}>
                      <NumberField label="Resolução (pontos por polegada)" value={choice.dpi} integer min={10} max={2400} width={110} onChange={(dpi) => set({ dpi })} />
                      {choice.format === 'jpeg' ? (
                        <NumberField label="Qualidade (%)" value={choice.quality} integer min={1} max={100} width={80} onChange={(quality) => set({ quality })} />
                      ) : (
                        <Field label="Profundidade de cor" className={form.grow}>
                          <Select value={choice.depth} disabled={!!busy} onChange={(_, d) => set({ depth: d.value as ColorDepth })}>
                            {FORMAT_DEPTHS[rasterFormat].map((d) => (
                              <option key={d} value={d}>
                                {DEPTH_LABEL[d]}
                              </option>
                            ))}
                          </Select>
                        </Field>
                      )}
                    </div>
                    <div className={form.note}>{problem ?? `Imagem de ${size.width} × ${size.height} pixels.`}</div>
                  </>
                )}
                <Checkbox label="Fundo transparente" disabled={!transparent || !!busy} checked={transparent && choice.transparent} onChange={(_, d) => set({ transparent: d.checked === true })} />
                <Checkbox label="Imprimir a grade" disabled={!!busy} checked={choice.grid} onChange={(_, d) => set({ grid: d.checked === true })} />
                {busy && <ProgressBar value={busy.done} thickness="large" />}
                {error && <div style={{ color: 'var(--colorPaletteRedForeground1)' }}>{error}</div>}
              </div>
            </DialogContent>
            <DialogActions>
              <Button type="submit" appearance="primary" disabled={!!busy || !!problem || (raster && !dpiOk)}>
                Exportar…
              </Button>
              <Button onClick={cancel}>{busy ? 'Parar' : 'Cancelar'}</Button>
            </DialogActions>
          </DialogBody>
        </form>
      </DialogSurface>
    </Dialog>
  );
}
