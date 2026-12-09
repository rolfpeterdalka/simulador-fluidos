/**
 * Imprimir (6.10): impressora e propriedades (diálogo do sistema), páginas
 * do projeto (a ativa, todas ou escolhidas), cópias e agrupamento, papel e
 * orientação, escala (a página que não cabe é dividida em várias folhas,
 * com as divisões na pré-visualização), margens adicionais e pré-visualização
 * com escolha da folha. Papel, orientação, margens e impressora ficam
 * lembrados nas opções. Imprimir em arquivo grava as folhas em PDF.
 */
import { Button, Checkbox, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, makeStyles, Radio, RadioGroup, Select, tokens } from '@fluentui/react-components';
import { ChevronLeftRegular, ChevronRightRegular } from '@fluentui/react-icons';
import { loadPageImages, type PageEditor, recordPage, drawingToSvg, areaMm, imageDataUrl } from '@sf/editor';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import type { App } from '../app/app.ts';
import { desktopApi, type DesktopPrinter } from '../desktop/api.ts';
import { useFormStyles } from '../dialogs/component/fields.tsx';
import { NumberField } from '../dialogs/frame/fields.tsx';
import { outputPages, outputPaint, pageFileName } from '../export/output.ts';
import type { PrintSettings } from '../settings/settings.ts';
import { pageSheets, paperOf, type PrintChoice, printSheets, sheetSvg, sheetsPdf, tilingOf } from './print.ts';
import { marginsProblem, PAPER_FORMATS } from './sheets.ts';

const useStyles = makeStyles({
  body: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 320px', gap: tokens.spacingHorizontalXL },
  preview: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS, alignItems: 'center' },
  paper: { position: 'relative', background: '#fff', boxShadow: tokens.shadow8, outline: `1px solid ${tokens.colorNeutralStroke2}` },
  margin: { position: 'absolute', outline: `1px dashed ${tokens.colorNeutralStroke1}`, pointerEvents: 'none' },
  img: { position: 'absolute', inset: 0, width: '100%', height: '100%' },
  overview: { position: 'relative', background: '#fff', outline: `1px solid ${tokens.colorNeutralStroke2}`, cursor: 'pointer' },
  cell: { position: 'absolute', outline: `1px dashed ${tokens.colorPaletteRedBorder2}`, boxSizing: 'border-box' },
  current: { background: 'rgba(0, 99, 177, 0.15)', outline: `2px solid ${tokens.colorBrandStroke1}` },
  nav: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalS },
  pages: { maxHeight: '120px', overflowY: 'auto', display: 'flex', flexDirection: 'column', paddingLeft: tokens.spacingHorizontalL },
  margins: { display: 'grid', gridTemplateColumns: 'repeat(4, auto)', gap: tokens.spacingHorizontalS, justifyContent: 'start' },
});

type Which = 'active' | 'all' | 'chosen';

/** Endereço de um SVG para <img>. */
function useSvgUrl(svg: string | undefined): string | undefined {
  return useMemo(() => (svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : undefined), [svg]);
}

/** Cabe `w × h` (mm) em `box` px. */
const fit = (w: number, h: number, box: number) => {
  const k = box / Math.max(w, h);
  return { width: w * k, height: h * k, k };
};

export function PrintDialog({ app, editor, onClose }: { app: App; editor: PageEditor; onClose: () => void }) {
  const form = useFormStyles();
  const css = useStyles();
  const api = desktopApi();
  const all = useMemo(() => outputPages(app), [app]);
  const [settings, setSettings] = useState<PrintSettings>(() => app.settings.value.print);
  const [which, setWhich] = useState<Which>('active');
  const [chosen, setChosen] = useState<ReadonlySet<PageEditor>>(() => new Set([editor]));
  const [copies, setCopies] = useState(1);
  const [collate, setCollate] = useState(true);
  const [fitMode, setFitMode] = useState(true);
  const [percent, setPercent] = useState(100);
  const [grid, setGrid] = useState(false);
  const [printers, setPrinters] = useState<DesktopPrinter[]>();
  const [previewPage, setPreviewPage] = useState(0);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [loaded, setLoaded] = useState(0);

  useEffect(() => {
    if (api) void api.printers().then(setPrinters);
  }, [api]);

  const editors = which === 'active' ? [editor] : which === 'all' ? all.map((p) => p.editor) : all.filter((p) => chosen.has(p.editor)).map((p) => p.editor);
  const choice: PrintChoice = { settings, scale: fitMode ? 'fit' : percent, copies, collate, grid };
  const paper = paperOf(choice, editor);
  const marginError = marginsProblem(paper, settings.margins);
  const shown = editors[Math.min(previewPage, editors.length - 1)];
  const tiling = shown && !marginError ? tilingOf(choice, paper, shown) : undefined;
  const sheetCount = tiling?.sheets.length ?? 0;
  const sheetAt = Math.min(sheetIndex, Math.max(0, sheetCount - 1));
  const totalSheets = marginError ? 0 : editors.reduce((n, e) => n + tilingOf(choice, paper, e).sheets.length, 0);
  const setMargin = (k: keyof PrintSettings['margins'], v: number) => setSettings((s) => ({ ...s, margins: { ...s.margins, [k]: v } }));

  useEffect(() => {
    if (!shown) return;
    let live = true;
    void loadPageImages(shown.state, outputPaint(app, shown, { grid, transparent: false })).then(() => live && setLoaded((n) => n + 1));
    return () => {
      live = false;
    };
  }, [app, shown, grid]);

  const sheetPicture = useMemo(() => {
    if (!shown || !tiling || !tiling.sheets[sheetAt]) return undefined;
    const drawing = pageSheets(app, shown, choice, paper)[sheetAt];
    return drawing && sheetSvg(drawing, paper);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app, shown, sheetAt, JSON.stringify(choice), paper.width, paper.height, loaded, shown?.state]);
  const pagePicture = useMemo(() => {
    if (!shown) return undefined;
    const mm = areaMm(shown.state.sheet);
    return drawingToSvg(recordPage(shown.state, outputPaint(app, shown, { grid, transparent: false })), { widthMm: mm.width, heightMm: mm.height, image: imageDataUrl });
  }, [app, shown, grid, loaded, shown?.state]);
  const sheetUrl = useSvgUrl(sheetPicture);
  const pageUrl = useSvgUrl(pagePicture);

  const remember = () => app.settings.update((s) => ({ ...s, print: settings }));
  const title = pageFileName(app, editor);

  const doPrint = async (dialog: boolean) => {
    if (busy || marginError || !editors.length) return;
    remember();
    setBusy(true);
    setError(undefined);
    try {
      if (await printSheets(app, editors, choice, paper, dialog, title)) onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const toFile = async () => {
    if (busy || marginError || !editors.length) return;
    remember();
    setBusy(true);
    setError(undefined);
    try {
      const bytes = await sheetsPdf(app, editors, choice, paper, title);
      if (await app.files.host.save(bytes, title, 'pdf', undefined, true)) onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void doPrint(false);
  };

  const big = shown ? fit(paper.width, paper.height, 300) : undefined;
  const pageMmSize = shown ? areaMm(shown.state.sheet) : undefined;
  const small = pageMmSize ? fit(pageMmSize.width, pageMmSize.height, 150) : undefined;

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && !busy && onClose()}>
      <DialogSurface style={{ width: 860, maxWidth: '96vw' }}>
        <form onSubmit={submit}>
          <DialogBody>
            <DialogTitle>Imprimir</DialogTitle>
            <DialogContent>
              <div className={css.body}>
                <div className={form.form}>
                  {api ? (
                    <div className={form.row}>
                      <Field label="Impressora" className={form.grow}>
                        <Select value={settings.printer} onChange={(_, d) => setSettings((s) => ({ ...s, printer: d.value }))}>
                          <option value="">Padrão do sistema</option>
                          {(printers ?? []).map((p) => (
                            <option key={p.name} value={p.name}>
                              {p.displayName}
                              {p.isDefault ? ' (padrão)' : ''}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <Button disabled={busy || !!marginError} onClick={() => void doPrint(true)}>
                        Propriedades…
                      </Button>
                    </div>
                  ) : (
                    <div className={form.note}>A impressora e as propriedades dela são escolhidas no diálogo de impressão do navegador.</div>
                  )}
                  <Field label="Páginas">
                    <RadioGroup value={which} onChange={(_, d) => setWhich(d.value as Which)} layout="horizontal">
                      <Radio value="active" label="Página ativa" />
                      <Radio value="all" label={`Todas (${all.length})`} disabled={all.length < 2} />
                      <Radio value="chosen" label="Escolher" disabled={all.length < 2} />
                    </RadioGroup>
                  </Field>
                  {which === 'chosen' && (
                    <div className={css.pages}>
                      {all.map((p) => (
                        <Checkbox
                          key={p.label + all.indexOf(p)}
                          label={p.label}
                          checked={chosen.has(p.editor)}
                          onChange={(_, d) =>
                            setChosen((s) => {
                              const next = new Set(s);
                              if (d.checked === true) next.add(p.editor);
                              else next.delete(p.editor);
                              return next;
                            })
                          }
                        />
                      ))}
                    </div>
                  )}
                  <div className={form.row}>
                    <NumberField label="Cópias" value={copies} integer min={1} max={99} width={70} onChange={setCopies} />
                    <Checkbox label="Agrupar" checked={collate} disabled={copies < 2} onChange={(_, d) => setCollate(d.checked === true)} />
                  </div>
                  <div className={form.row}>
                    <Field label="Papel">
                      <Select value={settings.paper} onChange={(_, d) => setSettings((s) => ({ ...s, paper: d.value }))}>
                        {PAPER_FORMATS.map((p) => (
                          <option key={p.name} value={p.name}>
                            {p.name} ({p.width} × {p.height} mm)
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Orientação">
                      <Select value={settings.orientation} onChange={(_, d) => setSettings((s) => ({ ...s, orientation: d.value as PrintSettings['orientation'] }))}>
                        <option value="auto">Automática (a da página)</option>
                        <option value="portrait">Retrato</option>
                        <option value="landscape">Paisagem</option>
                      </Select>
                    </Field>
                  </div>
                  <Field label="Escala">
                    <RadioGroup value={fitMode ? 'fit' : 'percent'} onChange={(_, d) => setFitMode(d.value === 'fit')} layout="horizontal">
                      <Radio value="fit" label="Ajustar à folha" />
                      <Radio value="percent" label="Percentual do tamanho real" />
                    </RadioGroup>
                  </Field>
                  {!fitMode && <NumberField label="Escala (%)" value={percent} min={5} max={1000} width={80} onChange={setPercent} hint="Acima do que cabe, a página é dividida em várias folhas." />}
                  <Field label="Margens adicionais (mm)" {...(marginError ? { validationMessage: marginError } : {})}>
                    <div className={css.margins}>
                      <NumberField label="Esquerda" value={settings.margins.left} max={200} width={70} onChange={(v) => setMargin('left', v)} />
                      <NumberField label="Superior" value={settings.margins.top} max={200} width={70} onChange={(v) => setMargin('top', v)} />
                      <NumberField label="Direita" value={settings.margins.right} max={200} width={70} onChange={(v) => setMargin('right', v)} />
                      <NumberField label="Inferior" value={settings.margins.bottom} max={200} width={70} onChange={(v) => setMargin('bottom', v)} />
                    </div>
                  </Field>
                  <Checkbox label="Imprimir a grade" checked={grid} onChange={(_, d) => setGrid(d.checked === true)} />
                  {error && <div style={{ color: tokens.colorPaletteRedForeground1 }}>{error}</div>}
                </div>
                <div className={css.preview}>
                  {editors.length > 1 && (
                    <div className={css.nav}>
                      <Button size="small" icon={<ChevronLeftRegular />} disabled={previewPage <= 0} aria-label="Página anterior" onClick={() => (setPreviewPage((i) => i - 1), setSheetIndex(0))} />
                      <span>
                        Página {Math.min(previewPage, editors.length - 1) + 1} de {editors.length}
                      </span>
                      <Button size="small" icon={<ChevronRightRegular />} disabled={previewPage >= editors.length - 1} aria-label="Próxima página" onClick={() => (setPreviewPage((i) => i + 1), setSheetIndex(0))} />
                    </div>
                  )}
                  {big && tiling && (
                    <div className={css.paper} style={{ width: big.width, height: big.height }} aria-label="Pré-visualização da folha">
                      {sheetUrl && <img className={css.img} src={sheetUrl} alt="" />}
                      <div className={css.margin} style={{ left: tiling.printable.x * big.k, top: tiling.printable.y * big.k, width: tiling.printable.w * big.k, height: tiling.printable.h * big.k }} />
                    </div>
                  )}
                  {tiling && (
                    <div className={css.nav}>
                      <Button size="small" icon={<ChevronLeftRegular />} disabled={sheetAt <= 0} aria-label="Folha anterior" onClick={() => setSheetIndex(sheetAt - 1)} />
                      <span>
                        Folha {sheetAt + 1} de {sheetCount}
                        {tiling.cols * tiling.rows > 1 ? ` (${tiling.cols} × ${tiling.rows})` : ''}
                      </span>
                      <Button size="small" icon={<ChevronRightRegular />} disabled={sheetAt >= sheetCount - 1} aria-label="Próxima folha" onClick={() => setSheetIndex(sheetAt + 1)} />
                    </div>
                  )}
                  {small && tiling && pageMmSize && (
                    <div className={css.overview} style={{ width: small.width, height: small.height }} title="Divisão da página em folhas: clique para ver uma">
                      {pageUrl && <img className={css.img} src={pageUrl} alt="" />}
                      {tiling.sheets.map((s, i) => (
                        <div
                          key={`${s.col}.${s.row}`}
                          className={i === sheetAt ? `${css.cell} ${css.current}` : css.cell}
                          style={{ left: s.area.x * small.k, top: s.area.y * small.k, width: s.area.w * small.k, height: s.area.h * small.k }}
                          onClick={() => setSheetIndex(i)}
                        />
                      ))}
                    </div>
                  )}
                  <div className={form.note}>
                    {tiling ? `Escala ${Math.round(tiling.scale * 1000) / 10}% · ${totalSheets * Math.max(1, copies)} folha(s) no total` : ' '}
                  </div>
                </div>
              </div>
            </DialogContent>
            <DialogActions>
              <Button type="submit" appearance="primary" disabled={busy || !!marginError || !editors.length}>
                Imprimir
              </Button>
              <Button disabled={busy || !!marginError || !editors.length} onClick={() => void toFile()}>
                Imprimir em arquivo…
              </Button>
              <Button disabled={busy} onClick={onClose}>
                Cancelar
              </Button>
            </DialogActions>
          </DialogBody>
        </form>
      </DialogSurface>
    </Dialog>
  );
}
