/**
 * Gerenciar cabos do projeto (6.6): listar, criar, renomear (os símbolos
 * que apontam para o cabo seguem) e as propriedades — nome, número de fios,
 * descrição e número da peça. À direita, os símbolos do cabo nas páginas,
 * com quantas linhas cada um cruza; Localizar mostra o símbolo. Chicotes
 * ficam de fora. OK grava tudo.
 */
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, Input, makeStyles, tokens } from '@fluentui/react-components';
import { pageNumber } from '@sf/document';
import { type CableEntry, cableEntries, type PageEditor, type ProjectCable } from '@sf/editor';
import { useMemo, useState } from 'react';
import type { App } from '../../app/app.ts';
import { useFormStyles } from '../component/fields.tsx';

const useStyles = makeStyles({
  body: { display: 'flex', gap: tokens.spacingHorizontalL, minHeight: '300px' },
  list: { width: '160px', flexShrink: 0, border: `1px solid ${tokens.colorNeutralStroke2}`, overflowY: 'auto', maxHeight: '50vh' },
  item: { padding: '4px 8px', cursor: 'pointer', ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover } },
  chosen: { backgroundColor: tokens.colorNeutralBackground1Selected },
  muted: { color: tokens.colorNeutralForeground3 },
  right: { flexGrow: 1, display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS, minWidth: 0 },
  wrap: { maxHeight: '28vh', overflow: 'auto', border: `1px solid ${tokens.colorNeutralStroke2}` },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: tokens.fontSizeBase200 },
  head: { position: 'sticky', top: 0, background: tokens.colorNeutralBackground3, textAlign: 'left', padding: '4px 6px' },
  cell: { padding: '2px 6px', borderTop: `1px solid ${tokens.colorNeutralStroke3}` },
});

interface Props {
  app: App;
  editor: PageEditor;
  onClose: () => void;
}

export function CablesDialog({ app, editor, onClose }: Props) {
  const styles = useStyles();
  const form = useFormStyles();
  const editors = useMemo(() => app.references.editorsOf(editor), [app, editor]);
  const project = useMemo(() => app.references.projectOf(editor), [app, editor]);
  const symbols = useMemo(() => cableEntries(project.sources).filter((e) => !e.harness), [project]);
  const inProject = app.project.pageOf(editor) !== undefined;
  const [draft, setDraft] = useState<{ from: string; cable: ProjectCable; stored: boolean }[]>(() => {
    const list = project.cables.map((c) => ({ from: c.name, cable: { ...c }, stored: true }));
    for (const s of symbols) if (s.cable && !list.some((d) => d.from === s.cable)) list.push({ from: s.cable, cable: { name: s.cable, wires: 0, description: '', partNumber: '' }, stored: false });
    return list;
  });
  const [chosen, setChosen] = useState(0);
  const current = draft[chosen];
  const mine: CableEntry[] = current ? symbols.filter((s) => s.cable === current.from && current.from !== '') : [];

  const patch = (p: Partial<ProjectCable>) => setDraft((d) => d.map((x, i) => (i === chosen ? { ...x, cable: { ...x.cable, ...p } } : x)));
  const add = () => {
    let n = draft.length + 1;
    while (draft.some((d) => d.cable.name === `W${n}`)) n++;
    setDraft([...draft, { from: '', cable: { name: `W${n}`, wires: 3, description: '', partNumber: '' }, stored: true }]);
    setChosen(draft.length);
  };
  const remove = () => {
    if (!current || mine.length) return;
    setDraft(draft.filter((_, i) => i !== chosen));
    setChosen(Math.max(0, chosen - 1));
  };
  const numberOf = (i: number) => {
    const src = project.sources[i];
    return src ? pageNumber(src.page.properties) : '';
  };

  function save() {
    const names = new Set<string>();
    const list = draft.filter((d) => d.cable.name.trim() && !names.has(d.cable.name.trim()) && names.add(d.cable.name.trim())).map((d) => ({ ...d.cable, name: d.cable.name.trim() }));
    if (inProject) app.project.setCables(list);
    const renames = new Map(draft.filter((d) => d.from && d.from !== d.cable.name.trim() && d.cable.name.trim()).map((d) => [d.from, d.cable.name.trim()]));
    if (!renames.size) return;
    editors.forEach((e, page) => {
      const hits = symbols.filter((s) => s.page === page && renames.has(s.cable));
      if (!hits.length) return;
      e.batch('Renomear cabo', () => {
        for (const s of hits) {
          const to = renames.get(s.cable) as string;
          e.applyComponentProperties([s.ident], { params: new Map([['cable', { value: to }]]), ...(s.designation === s.cable ? { designation: to } : {}) });
        }
      });
    });
  }

  const locate = (s: CableEntry) => {
    save();
    onClose();
    app.references.jump(editor, s.page, s.ident);
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 760, maxWidth: '96vw' }}>
        <DialogBody>
          <DialogTitle>Cabos do projeto</DialogTitle>
          <DialogContent>
            <div className={styles.body}>
              <div className={form.form} style={{ gap: 6 }}>
                <div className={styles.list}>
                  {draft.map((d, i) => (
                    <div key={`${d.from}:${i}`} className={`${styles.item} ${i === chosen ? styles.chosen : ''}`} onClick={() => setChosen(i)}>
                      {d.cable.name || '(sem nome)'}
                      {!d.stored && <span className={styles.muted}> (só nos símbolos)</span>}
                    </div>
                  ))}
                  {!draft.length && <div className={`${styles.item} ${styles.muted}`}>Nenhum cabo.</div>}
                </div>
                <div className={form.row}>
                  <Button size="small" disabled={!inProject} onClick={add}>
                    Novo
                  </Button>
                  <Button size="small" disabled={!current || mine.length > 0} onClick={remove}>
                    Excluir
                  </Button>
                </div>
              </div>
              {current ? (
                <div className={styles.right}>
                  <div className={form.row}>
                    <Field label="Nome" className={form.grow}>
                      <Input value={current.cable.name} onChange={(_, d) => patch({ name: d.value })} />
                    </Field>
                    <Field label="Número de fios">
                      <Input type="number" min={0} value={String(current.cable.wires)} style={{ width: 100 }} onChange={(_, d) => patch({ wires: Math.max(0, Math.round(Number(d.value)) || 0) })} />
                    </Field>
                  </div>
                  <Field label="Descrição">
                    <Input value={current.cable.description} onChange={(_, d) => patch({ description: d.value })} />
                  </Field>
                  <Field label="Número da peça">
                    <Input value={current.cable.partNumber} onChange={(_, d) => patch({ partNumber: d.value })} />
                  </Field>
                  <div className={styles.wrap}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          {['Símbolo', 'Página', 'Linhas', ''].map((h) => (
                            <th key={h} className={styles.head}>
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {mine.map((s) => (
                          <tr key={`${s.page}:${s.ident}`}>
                            <td className={styles.cell}>{s.designation || s.ident}</td>
                            <td className={styles.cell}>{numberOf(s.page)}</td>
                            <td className={styles.cell}>{s.lines.length}</td>
                            <td className={styles.cell}>
                              <Button size="small" appearance="subtle" onClick={() => locate(s)}>
                                Localizar
                              </Button>
                            </td>
                          </tr>
                        ))}
                        {!mine.length && (
                          <tr>
                            <td className={styles.cell} colSpan={4}>
                              Nenhum símbolo aponta para este cabo.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </div>
          </DialogContent>
          <DialogActions>
            <Button
              appearance="primary"
              onClick={() => {
                save();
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
