/**
 * Apresentações (7.4): o diálogo monta a sequência (página atual, descrição
 * do componente escolhido, tópico da ajuda, ilustração, filme), abre e grava
 * o arquivo; a barra de apresentação, sem bloquear o programa, mostra os
 * itens com início, anterior e próximo.
 */
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Input, makeStyles, Portal, Select, tokens, useThemeClassName } from '@fluentui/react-components';
import { ArrowDownRegular, ArrowUpRegular, ChevronLeftRegular, ChevronRightRegular, DeleteRegular, DismissRegular, PlayRegular, PreviousRegular } from '@fluentui/react-icons';
import { pageDescription, savePage } from '@sf/document';
import { useEffect, useState } from 'react';
import type { App } from '../app/app.ts';
import { useStore } from '../app/store.ts';
import { openAnyFile, saveAnyFile } from '../files/any.ts';
import { TOPICS } from '../help/topics.ts';
import { fromBase64, toBase64 } from '../templates/templates.ts';
import { emptyPresentation, ITEM_LABEL, moveItem, type Presentation, PRESENTATION_EXTENSION, type PresentationItem, presentationToFile, readPresentation } from './presentation.ts';

const useStyles = makeStyles({
  body: { display: 'grid', gridTemplateColumns: '1fr 220px', gap: '10px', height: '340px', marginTop: '8px' },
  list: { border: `1px solid ${tokens.colorNeutralStroke2}`, overflowY: 'auto' },
  row: { padding: '4px 8px', cursor: 'pointer', ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover } },
  chosen: { backgroundColor: tokens.colorNeutralBackground1Selected },
  kind: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200 },
  side: { display: 'flex', flexDirection: 'column', gap: '4px' },
  bar: {
    position: 'fixed',
    left: '50%',
    bottom: '40px',
    transform: 'translateX(-50%)',
    // Acima da janela da ajuda, que mostra os tópicos e as descrições.
    zIndex: 2147483100,
    background: tokens.colorNeutralBackground1,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    boxShadow: tokens.shadow28,
    borderRadius: tokens.borderRadiusLarge,
    padding: '6px 10px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    maxWidth: '80vw',
    fontFamily: tokens.fontFamilyBase,
    fontSize: tokens.fontSizeBase300,
    color: tokens.colorNeutralForeground1,
  },
  controls: { display: 'flex', alignItems: 'center', gap: '6px' },
  media: { maxWidth: '70vw', maxHeight: '55vh', alignSelf: 'center' },
});

const fileData = (bytes: Uint8Array, name: string): string => {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  const type = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', svg: 'image/svg+xml', mp4: 'video/mp4', webm: 'video/webm' }[ext] ?? 'application/octet-stream';
  return `data:${type};base64,${toBase64(bytes)}`;
};

export function PresentationDialog({ app, onClose }: { app: App; onClose: () => void }) {
  const styles = useStyles();
  const [p, setP] = useState<Presentation>(() => app.show.state?.p ?? emptyPresentation());
  const [sel, setSel] = useState(-1);
  const [topic, setTopic] = useState(TOPICS[0]?.id ?? 'inicio');
  const [note, setNote] = useState('');
  const add = (item: PresentationItem) => {
    setP({ ...p, items: [...p.items, item] });
    setSel(p.items.length);
  };
  const editor = app.editor;
  const selectedClass = (() => {
    if (!editor || editor.state.selection.size !== 1) return undefined;
    return editor.state.scene.components.get([...editor.state.selection][0] as string)?.object.objectRef;
  })();

  const addPage = () => {
    if (!editor) return setNote('Não há página aberta.');
    add({ kind: 'circuit', title: pageDescription(editor.state.page.properties) || 'Circuito', data: toBase64(savePage(editor.state.page, { compress: true })) });
  };
  const addMedia = async (kind: 'image' | 'film') => {
    const f = await openAnyFile(kind === 'image' ? { name: 'Imagem', extension: '.png' } : { name: 'Filme', extension: '.mp4' });
    if (!f) return;
    if (f.bytes.length > 20_000_000) return setNote('Arquivo grande demais para embutir (limite de 20 MB).');
    add({ kind, title: f.name.replace(/\.[^.]*$/, ''), data: fileData(f.bytes, f.name) });
  };
  const open = async () => {
    const f = await openAnyFile({ name: 'Apresentação', extension: PRESENTATION_EXTENSION });
    if (!f) return;
    const got = readPresentation(f.bytes, f.name);
    if (!got) return setNote(`${f.name}: não é uma apresentação.`);
    setP(got);
    setSel(-1);
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 720, maxWidth: '96vw' }}>
        <DialogBody>
          <DialogTitle>Apresentação</DialogTitle>
          <DialogContent>
            <Input value={p.title} aria-label="Título da apresentação" onChange={(_, d) => setP({ ...p, title: d.value })} style={{ width: '100%' }} />
            <div className={styles.body}>
              <div className={styles.list} role="listbox" aria-label="Itens">
                {p.items.map((it, i) => (
                  <div key={`${i}-${it.title}`} role="option" aria-selected={i === sel} tabIndex={0} className={`${styles.row} ${i === sel ? styles.chosen : ''}`} onClick={() => setSel(i)}>
                    {`${i + 1}. ${it.title}`} <span className={styles.kind}>— {ITEM_LABEL[it.kind]}</span>
                  </div>
                ))}
                {!p.items.length && <div className={styles.kind} style={{ padding: 8 }}>Acrescente itens com os botões ao lado.</div>}
              </div>
              <div className={styles.side}>
                <Button size="small" onClick={addPage}>
                  Página atual
                </Button>
                <Button size="small" disabled={!selectedClass} onClick={() => selectedClass && add({ kind: 'description', title: `Descrição: ${selectedClass}`, classId: selectedClass })}>
                  Descrição do escolhido
                </Button>
                <div style={{ display: 'flex', gap: 4 }}>
                  <Select size="small" value={topic} onChange={(_, d) => setTopic(d.value)} aria-label="Tópico da ajuda" style={{ flexGrow: 1, minWidth: 0 }}>
                    {TOPICS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </Select>
                  <Button size="small" onClick={() => add({ kind: 'topic', title: TOPICS.find((t) => t.id === topic)?.title ?? topic, topic })}>
                    +
                  </Button>
                </div>
                <Button size="small" onClick={() => void addMedia('image')}>
                  Ilustração…
                </Button>
                <Button size="small" onClick={() => void addMedia('film')}>
                  Filme…
                </Button>
                <div style={{ display: 'flex', gap: 4 }}>
                  <Button size="small" icon={<ArrowUpRegular />} aria-label="Subir" disabled={sel <= 0} onClick={() => (setP({ ...p, items: moveItem(p.items, sel, -1) }), setSel(sel - 1))} />
                  <Button size="small" icon={<ArrowDownRegular />} aria-label="Descer" disabled={sel < 0 || sel >= p.items.length - 1} onClick={() => (setP({ ...p, items: moveItem(p.items, sel, 1) }), setSel(sel + 1))} />
                  <Button size="small" icon={<DeleteRegular />} aria-label="Remover" disabled={sel < 0} onClick={() => (setP({ ...p, items: p.items.filter((_, i) => i !== sel) }), setSel(-1))} />
                </div>
                {note && <span className={styles.kind}>{note}</span>}
              </div>
            </div>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => void open()}>Abrir…</Button>
            <Button onClick={() => void saveAnyFile(presentationToFile(p), `${p.title || 'apresentacao'}${PRESENTATION_EXTENSION}`, { name: 'Apresentação', extension: PRESENTATION_EXTENSION })}>Salvar…</Button>
            <Button
              appearance="primary"
              icon={<PlayRegular />}
              disabled={!p.items.length}
              onClick={() => {
                app.show.set({ p, index: Math.max(0, sel) });
                onClose();
              }}
            >
              Apresentar
            </Button>
            <Button onClick={onClose}>Fechar</Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}

/** Mostra o item: circuito numa página nova, descrição e tópico na ajuda; ilustração e filme na barra. */
function showItem(app: App, it: PresentationItem): void {
  if (it.kind === 'circuit') {
    app.help.set(undefined);
    app.files.openPageTemplate(fromBase64(it.data), it.title);
  } else if (it.kind === 'description') app.help.set(`classe:${it.classId}`);
  else if (it.kind === 'topic') app.help.set(it.topic);
  else app.help.set(undefined);
}

/**
 * Camada própria da barra: os portais do Fluent têm todos o mesmo z-index e
 * vence o último no documento (a ajuda, aberta pelo próprio item).
 */
let layer: HTMLDivElement | undefined;
function presentationLayer(): HTMLDivElement {
  if (!layer) {
    layer = document.createElement('div');
    Object.assign(layer.style, { position: 'fixed', left: '0', top: '0', zIndex: '2147483100' });
    document.body.appendChild(layer);
  }
  return layer;
}

/** Barra da apresentação em curso (não bloqueia o programa). */
export function PresentationBar({ app }: { app: App }) {
  const styles = useStyles();
  const show = useStore(app.show);
  const theme = useThemeClassName();
  const [located, setLocated] = useState<string>();
  // As variáveis do tema valem na camada, que fica fora do provedor.
  useEffect(() => {
    presentationLayer().className = theme;
  }, [theme]);
  const item = show?.p.items[show.index];
  useEffect(() => {
    setLocated(undefined);
    if (item) showItem(app, item);
  }, [app, item]);
  if (!show || !item) return null;
  const go = (index: number) => app.show.set({ ...show, index: Math.max(0, Math.min(show.p.items.length - 1, index)) });
  const locate = async () => {
    if (item.kind !== 'file') return;
    const ext = `.${item.path.split('.').pop() ?? ''}`;
    const f = await openAnyFile({ name: item.title, extension: ext });
    if (!f) return;
    if (/\.(png|jpe?g|gif|bmp|svg|mp4|webm)$/i.test(f.name)) setLocated(fileData(f.bytes, f.name));
    else app.files.openPageTemplate(f.bytes, f.name);
  };
  const media = item.kind === 'image' || item.kind === 'film' ? item.data : located;
  return (
    <Portal mountNode={presentationLayer()}>
      <div className={styles.bar} role="region" aria-label="Apresentação">
        {media && (media.startsWith('data:video/') ? <video className={styles.media} src={media} controls autoPlay /> : <img className={styles.media} src={media} alt={item.title} />)}
        <div className={styles.controls}>
          <Button size="small" icon={<PreviousRegular />} aria-label="Início" disabled={show.index === 0} onClick={() => go(0)} />
          <Button size="small" icon={<ChevronLeftRegular />} aria-label="Anterior" disabled={show.index === 0} onClick={() => go(show.index - 1)} />
          <span>{`${show.p.title}: ${show.index + 1} de ${show.p.items.length} — ${item.title}`}</span>
          {item.kind === 'file' && (
            <Button size="small" onClick={() => void locate()}>
              Localizar…
            </Button>
          )}
          <Button size="small" icon={<ChevronRightRegular />} aria-label="Próximo" disabled={show.index >= show.p.items.length - 1} onClick={() => go(show.index + 1)} />
          <Button size="small" icon={<DismissRegular />} aria-label="Encerrar a apresentação" onClick={() => app.show.set(undefined)} />
        </div>
      </div>
    </Portal>
  );
}
