/**
 * Circuitos de exercício (7.4): os do programa e os do professor (pastas de
 * modelos do tipo Exercícios), por pacote, com miniatura e enunciado. O
 * perfil esconde pacotes e circuitos; no modo de configuração cada um ganha
 * a caixa de visibilidade.
 */
import { Button, Checkbox, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, makeStyles, tokens } from '@fluentui/react-components';
import { type CircuitPage, createPage, loadPage } from '@sf/document';
import { PageEditor } from '@sf/editor';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { App } from '../app/app.ts';
import { useStore } from '../app/store.ts';
import { desktopApi } from '../desktop/api.ts';
import { drawPageThumb } from '../library/SymbolThumb.tsx';
import { flip } from '../profile/controller.ts';
import { fromBase64, TEMPLATE_KINDS } from '../templates/templates.ts';
import { BUILTIN_EXERCISES, buildExercise, type ExerciseSpec } from './exercises.ts';

const useStyles = makeStyles({
  body: { display: 'grid', gridTemplateColumns: '220px 1fr', gap: '10px', height: '420px' },
  pane: { border: `1px solid ${tokens.colorNeutralStroke2}`, overflowY: 'auto', padding: '4px 0' },
  row: { display: 'flex', alignItems: 'center', gap: '4px', padding: '3px 8px', cursor: 'pointer', ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover } },
  chosen: { backgroundColor: tokens.colorNeutralBackground1Selected },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '8px', padding: '8px' },
  card: { border: `1px solid ${tokens.colorNeutralStroke2}`, borderRadius: tokens.borderRadiusMedium, padding: '6px', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: '4px', ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover } },
  cardChosen: { outline: `2px solid ${tokens.colorBrandStroke1}` },
  title: { fontSize: tokens.fontSizeBase200, fontWeight: tokens.fontWeightSemibold },
  text: { fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground2, marginTop: '6px' },
});

interface Exercise {
  /** `pacote/título`: a chave do perfil. */
  path: string;
  pkg: string;
  title: string;
  text?: string;
  spec?: ExerciseSpec;
  bytes?: Uint8Array;
}

const built = new Map<string, CircuitPage>();

/** Página do exercício (a do programa é montada uma vez). */
function pageOf(e: Exercise): CircuitPage | undefined {
  if (e.spec) {
    let p = built.get(e.spec.id);
    if (!p) {
      const ed = new PageEditor(createPage());
      buildExercise(ed, e.spec);
      p = ed.state.page;
      built.set(e.spec.id, p);
    }
    return p;
  }
  try {
    return e.bytes ? loadPage(e.bytes).page : undefined;
  } catch {
    return undefined;
  }
}

function Thumb({ exercise }: { exercise: Exercise }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext('2d');
    const page = pageOf(exercise);
    if (!canvas || !g || !page) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = 130 * dpr;
    canvas.height = 130 * dpr;
    drawPageThumb(g, page, 130, dpr, getComputedStyle(canvas).color);
  }, [exercise]);
  return <canvas ref={ref} aria-hidden style={{ width: 130, height: 130, alignSelf: 'center', color: tokens.colorNeutralForeground1 }} />;
}

export function ExercisesDialog({ app, onClose }: { app: App; onClose: () => void }) {
  const styles = useStyles();
  const profile = useStore(app.profiles.active);
  const config = useStore(app.profiles.configMode);
  const templates = useStore(app.templates.state);
  const [disk, setDisk] = useState<Exercise[]>([]);
  const [pkg, setPkg] = useState<string>();
  const [chosen, setChosen] = useState<string>();
  const ext = TEMPLATE_KINDS.find((k) => k.kind === 'exercise')?.extension ?? '.sfdc';

  // Pastas do disco apontadas no gerenciador de modelos.
  useEffect(() => {
    const api = desktopApi();
    if (!api) return;
    void (async () => {
      await api.templateFolders();
      const out: Exercise[] = [];
      for (const f of templates.folders.filter((x) => x.disk)) {
        const got = await api.readFolder(f.disk as string, [ext.slice(1)]);
        for (const file of got?.files ?? []) {
          const title = (file.rel.at(-1) ?? '').replace(/\.[^.]*$/, '');
          out.push({ path: `${f.name}/${title}`, pkg: f.name, title, bytes: file.bytes });
        }
      }
      setDisk(out);
    })();
  }, [templates.folders, ext]);

  const all = useMemo<Exercise[]>(() => {
    const own = BUILTIN_EXERCISES.map((s) => ({ path: `Exemplos/${s.package}/${s.title}`, pkg: `Exemplos/${s.package}`, title: s.title, text: s.text, spec: s }));
    const stored = templates.items
      .filter((i) => i.kind === 'exercise')
      .map((i) => {
        const folder = templates.folders.find((f) => f.id === i.folder)?.name ?? '';
        return { path: `${folder}/${i.name}`, pkg: folder, title: i.name, bytes: fromBase64(i.data) };
      });
    return [...own, ...stored, ...disk];
  }, [templates, disk]);

  const visible = (path: string) => config || app.profiles.exerciseVisible(path);
  const packages = [...new Set(all.map((e) => e.pkg))].filter((p) => visible(p));
  const current = pkg && packages.includes(pkg) ? pkg : packages[0];
  const shown = all.filter((e) => e.pkg === current && visible(e.path));
  const pick = shown.find((e) => e.path === chosen);
  const hidden = (path: string) => profile.exercises.hidden.includes(path);
  const toggle = (path: string, show: boolean) => app.profiles.toggle((p) => ({ ...p, exercises: { hidden: flip(p.exercises.hidden, path, !show) } }));

  const open = (e: Exercise | undefined) => {
    if (!e) return;
    if (e.spec) {
      const editor = app.files.newLoosePage();
      buildExercise(editor, e.spec);
      editor.fitOnShow();
    } else if (e.bytes) app.files.openPageTemplate(e.bytes, e.title);
    onClose();
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 820, maxWidth: '96vw' }}>
        <DialogBody>
          <DialogTitle>Circuitos de exercício</DialogTitle>
          <DialogContent>
            <div className={styles.body}>
              <div className={styles.pane} role="tree" aria-label="Pacotes">
                {packages.map((p) => (
                  <div key={p} role="treeitem" aria-selected={p === current} tabIndex={0} className={`${styles.row} ${p === current ? styles.chosen : ''}`} onClick={() => setPkg(p)}>
                    {config && <Checkbox checked={!hidden(p)} aria-label={`Mostrar ${p}`} onChange={(_, d) => toggle(p, d.checked === true)} onClick={(e) => e.stopPropagation()} />}
                    {p}
                  </div>
                ))}
                {!packages.length && <div className={styles.text} style={{ padding: 8 }}>Nenhum exercício visível neste perfil.</div>}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                <div className={styles.pane} style={{ flexGrow: 1 }}>
                  <div className={styles.grid} role="listbox" aria-label="Exercícios">
                    {shown.map((e) => (
                      <div key={e.path} role="option" aria-selected={e.path === chosen} tabIndex={0} className={`${styles.card} ${e.path === chosen ? styles.cardChosen : ''}`} onClick={() => setChosen(e.path)} onDoubleClick={() => open(e)}>
                        <Thumb exercise={e} />
                        <span className={styles.title}>
                          {config && <Checkbox checked={!hidden(e.path)} aria-label={`Mostrar ${e.title}`} onChange={(_, d) => toggle(e.path, d.checked === true)} onClick={(ev) => ev.stopPropagation()} />}
                          {e.title}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className={styles.text}>{pick?.text ?? 'Os circuitos do professor ficam no gerenciador de modelos, no tipo Exercícios (pastas pessoais ou do disco).'}</div>
              </div>
            </div>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => app.dialog.set({ kind: 'templates' })}>Gerenciar…</Button>
            <Button appearance="primary" disabled={!pick} onClick={() => open(pick)}>
              Abrir
            </Button>
            <Button onClick={onClose}>Fechar</Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
