/**
 * Gerenciar réguas de bornes (6.6). À esquerda, as réguas do projeto (as
 * gravadas e as usadas pelos bornes); à direita, nome, número de bornes e
 * descrição da escolhida e os bornes dela com o alvo externo e o interno:
 * preenchidos quando a fiação é inequívoca, senão escolhidos entre os
 * alcançáveis. Pontes aparecem na coluna própria. Localizar abre a página
 * e mostra o borne. OK grava tudo; renomear a régua renomeia os bornes.
 */
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, Input, makeStyles, Select, tokens } from '@fluentui/react-components';
import { pageNumber } from '@sf/document';
import { type PageEditor, type StripInfo, stripList, type TerminalEntry, terminalEntries, type TerminalStrip } from '@sf/editor';
import { useMemo, useState } from 'react';
import type { App } from '../../app/app.ts';
import { useFormStyles } from '../component/fields.tsx';

const useStyles = makeStyles({
  body: { display: 'flex', gap: tokens.spacingHorizontalL, minHeight: '320px' },
  list: { width: '150px', flexShrink: 0, border: `1px solid ${tokens.colorNeutralStroke2}`, overflowY: 'auto', maxHeight: '52vh' },
  item: { padding: '4px 8px', cursor: 'pointer', ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover } },
  chosen: { backgroundColor: tokens.colorNeutralBackground1Selected },
  muted: { color: tokens.colorNeutralForeground3 },
  right: { flexGrow: 1, display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS, minWidth: 0 },
  wrap: { maxHeight: '36vh', overflow: 'auto', border: `1px solid ${tokens.colorNeutralStroke2}` },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: tokens.fontSizeBase200 },
  head: { position: 'sticky', top: 0, background: tokens.colorNeutralBackground3, textAlign: 'left', padding: '4px 6px' },
  cell: { padding: '2px 6px', borderTop: `1px solid ${tokens.colorNeutralStroke3}`, whiteSpace: 'nowrap' },
});

const BRIDGE_LABEL = { bridge: 'ponte', plug: 'ponte de encaixe', wire: 'ponte de fio' } as const;

interface Props {
  app: App;
  editor: PageEditor;
  onClose: () => void;
}

type Pick = { external?: string; internal?: string };

export function StripsDialog({ app, editor, onClose }: Props) {
  const styles = useStyles();
  const form = useFormStyles();
  const editors = useMemo(() => app.references.editorsOf(editor), [app, editor]);
  const project = useMemo(() => app.references.projectOf(editor), [app, editor]);
  const entries = useMemo(() => terminalEntries(project.sources), [project]);
  const initial = useMemo(() => stripList(entries, project.strips), [entries, project]);
  /** Réguas em edição: nome original → propriedades novas. */
  const [draft, setDraft] = useState<{ from: string; strip: TerminalStrip; stored: boolean }[]>(() => initial.map((s) => ({ from: s.name, strip: { name: s.name, count: s.count, description: s.description }, stored: s.stored })));
  const [chosen, setChosen] = useState(0);
  const [picks, setPicks] = useState<Map<string, Pick>>(new Map());
  const current = draft[chosen];
  const info: StripInfo | undefined = current ? initial.find((s) => s.name === current.from) : undefined;
  const inProject = app.project.pageOf(editor) !== undefined;

  /** Alvos e pontes de cada página, calculados uma vez. */
  const wiring = useMemo(() => {
    const targets = new Map<string, ReturnType<PageEditor['terminalTargets']>>();
    const bridges = new Map<string, string[]>();
    editors.forEach((e, page) => {
      for (const t of entries) if (t.page === page) targets.set(`${page}:${t.ident}`, e.terminalTargets(t.ident));
      for (const b of e.terminalBridges()) {
        for (const t of b.terminals) {
          const others = b.terminals.filter((x) => x !== t).map((x) => entries.find((en) => en.page === page && en.ident === x)).filter((x): x is TerminalEntry => !!x);
          const text = `${BRIDGE_LABEL[b.bridge.kind]}${b.bridge.level ? ` (nível ${b.bridge.level})` : ''}${others.length ? ` com ${others.map((o) => `${o.strip}:${o.position}`).join(', ')}` : ''}`;
          bridges.set(`${page}:${t}`, [...(bridges.get(`${page}:${t}`) ?? []), text]);
        }
      }
    });
    return { targets, bridges };
  }, [editors, entries]);

  const numberOf = (i: number) => {
    const src = project.sources[i];
    return src ? pageNumber(src.page.properties) : '';
  };
  const patch = (p: Partial<TerminalStrip>) => setDraft((d) => d.map((x, i) => (i === chosen ? { ...x, strip: { ...x.strip, ...p } } : x)));
  const add = () => {
    let n = draft.length + 1;
    while (draft.some((d) => d.strip.name === `X${n}`)) n++;
    setDraft([...draft, { from: '', strip: { name: `X${n}`, count: 0, description: '' }, stored: true }]);
    setChosen(draft.length);
  };
  const remove = () => {
    if (!current || info?.terminals.length) return;
    setDraft(draft.filter((_, i) => i !== chosen));
    setChosen(Math.max(0, chosen - 1));
  };
  const pick = (t: TerminalEntry, side: keyof Pick, value: string) => setPicks((m) => new Map(m).set(`${t.page}:${t.ident}`, { ...m.get(`${t.page}:${t.ident}`), [side]: value }));
  const locate = (t: TerminalEntry) => {
    save();
    onClose();
    app.references.jump(editor, t.page, t.ident);
  };

  function save() {
    const names = new Set<string>();
    const stored = draft.filter((d) => d.strip.name.trim() && !names.has(d.strip.name.trim()) && names.add(d.strip.name.trim())).map((d) => ({ ...d.strip, name: d.strip.name.trim() }));
    if (inProject) app.project.setStrips(stored);
    const renames = new Map(draft.filter((d) => d.from && d.from !== d.strip.name.trim() && d.strip.name.trim()).map((d) => [d.from, d.strip.name.trim()]));
    editors.forEach((e, page) => {
      const changes = new Map<string, Map<string, { value: string }>>();
      const designations = new Map<string, string>();
      for (const t of entries) {
        if (t.page !== page) continue;
        const params = new Map<string, { value: string }>();
        const to = renames.get(t.strip);
        if (to) {
          params.set('strip', { value: to });
          if (t.designation === t.strip) designations.set(t.ident, to);
        }
        const p = picks.get(`${page}:${t.ident}`);
        if (p?.external !== undefined) params.set('external', { value: p.external });
        if (p?.internal !== undefined) params.set('internal', { value: p.internal });
        if (params.size) changes.set(t.ident, params);
      }
      if (!changes.size) return;
      e.batch('Réguas de bornes', () => {
        for (const [ident, params] of changes) e.applyComponentProperties([ident], { params, ...(designations.has(ident) ? { designation: designations.get(ident) as string } : {}) });
      });
    });
  }

  const side = (t: TerminalEntry, which: keyof Pick) => {
    const found = wiring.targets.get(`${t.page}:${t.ident}`)?.[which] ?? [];
    const stored = picks.get(`${t.page}:${t.ident}`)?.[which] ?? t[which];
    if (found.length <= 1 && !stored) return <span>{found[0]?.label ?? '—'}</span>;
    return (
      <Select size="small" value={stored} onChange={(_, d) => pick(t, which, d.value)}>
        <option value="">{found.length ? '(escolha)' : '—'}</option>
        {found.map((f) => (
          <option key={f.key} value={f.key}>
            {f.label}
          </option>
        ))}
      </Select>
    );
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 860, maxWidth: '96vw' }}>
        <DialogBody>
          <DialogTitle>Réguas de bornes</DialogTitle>
          <DialogContent>
            <div className={styles.body}>
              <div className={form.form} style={{ gap: 6 }}>
                <div className={styles.list}>
                  {draft.map((d, i) => (
                    <div key={`${d.from}:${i}`} className={`${styles.item} ${i === chosen ? styles.chosen : ''}`} onClick={() => setChosen(i)}>
                      {d.strip.name || '(sem nome)'}
                      {!d.stored && <span className={styles.muted}> (só nos bornes)</span>}
                    </div>
                  ))}
                  {!draft.length && <div className={`${styles.item} ${styles.muted}`}>Nenhuma régua.</div>}
                </div>
                <div className={form.row}>
                  <Button size="small" disabled={!inProject} onClick={add}>
                    Nova
                  </Button>
                  <Button size="small" disabled={!current || !!info?.terminals.length} onClick={remove}>
                    Excluir
                  </Button>
                </div>
              </div>
              {current ? (
                <div className={styles.right}>
                  <div className={form.row}>
                    <Field label="Nome" className={form.grow}>
                      <Input value={current.strip.name} onChange={(_, d) => patch({ name: d.value })} />
                    </Field>
                    <Field label="Número de bornes" hint="0: sem limite">
                      <Input type="number" min={0} value={String(current.strip.count)} style={{ width: 110 }} onChange={(_, d) => patch({ count: Math.max(0, Math.round(Number(d.value)) || 0) })} />
                    </Field>
                  </div>
                  <Field label="Descrição">
                    <Input value={current.strip.description} onChange={(_, d) => patch({ description: d.value })} />
                  </Field>
                  <div className={styles.wrap}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          {['Posição', 'Nível', 'Página', 'Alvo externo', 'Alvo interno', 'Pontes', ''].map((h) => (
                            <th key={h} className={styles.head}>
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {(info?.terminals ?? []).map((t) => (
                          <tr key={`${t.page}:${t.ident}`}>
                            <td className={styles.cell}>{t.position}</td>
                            <td className={styles.cell}>{t.level}</td>
                            <td className={styles.cell}>{numberOf(t.page)}</td>
                            <td className={styles.cell}>{side(t, 'external')}</td>
                            <td className={styles.cell}>{side(t, 'internal')}</td>
                            <td className={styles.cell}>{wiring.bridges.get(`${t.page}:${t.ident}`)?.join('; ') ?? ''}</td>
                            <td className={styles.cell}>
                              <Button size="small" appearance="subtle" onClick={() => locate(t)}>
                                Localizar
                              </Button>
                            </td>
                          </tr>
                        ))}
                        {!info?.terminals.length && (
                          <tr>
                            <td className={styles.cell} colSpan={7}>
                              Nenhum borne nesta régua.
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
