/**
 * Personalizar a faixa de opções (4.2, D151): à esquerda os comandos, à
 * direita a árvore de páginas, grupos e comandos (criar, renomear, remover,
 * mover, ícone pequeno ou grande), a barra de acesso rápido e os atalhos
 * (atribuir pela tecla, remover, restaurar). Restaurar padrão, importar e
 * exportar a configuração. OK grava no perfil ativo.
 */
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Input, makeStyles, Tab, TabList, tokens } from '@fluentui/react-components';
import { ArrowDownRegular, ArrowUpRegular, ChevronRightRegular } from '@fluentui/react-icons';
import { type KeyboardEvent, useMemo, useState } from 'react';
import type { App } from '../../app/app.ts';
import { type Command, shortcutOf } from '../../app/commands.ts';
import { openAnyFile, saveAnyFile } from '../../files/any.ts';
import type { RibbonLayout } from '../../profile/profile.ts';
import { QUICK_ACCESS, RIBBON } from '../../ribbon/layout.ts';
import { useFormStyles } from '../component/fields.tsx';

const useStyles = makeStyles({
  body: { display: 'flex', gap: tokens.spacingHorizontalM, minHeight: '420px' },
  pane: { border: `1px solid ${tokens.colorNeutralStroke2}`, overflowY: 'auto', height: '400px', flexGrow: 1, flexBasis: 0, fontSize: tokens.fontSizeBase200 },
  row: { padding: '2px 6px', cursor: 'pointer', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover } },
  chosen: { backgroundColor: tokens.colorNeutralBackground1Selected },
  page: { fontWeight: tokens.fontWeightSemibold },
  side: { display: 'flex', flexDirection: 'column', gap: '4px', justifyContent: 'center' },
  key: { color: tokens.colorNeutralForeground3, marginLeft: '8px' },
  warn: { color: tokens.colorPaletteRedForeground1 },
});

type Sel = { page: number; group?: number; item?: number } | undefined;
/** `.sfdu` (interface): `.sfdr` é dos modelos de relatório (7.3). */
const FILTER = { name: 'Faixa de opções', extension: '.sfdu' };

const clone = (l: RibbonLayout): RibbonLayout => structuredClone(l);
const factory = (): RibbonLayout => ({ pages: structuredClone(RIBBON), quick: [...QUICK_ACCESS], small: [] });

function move<T>(list: T[], i: number, d: number): T[] {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const out = [...list];
  [out[i], out[j]] = [out[j] as T, out[i] as T];
  return out;
}

export function RibbonDialog({ app, onClose }: { app: App; onClose: () => void }) {
  const styles = useStyles();
  const form = useFormStyles();
  const [layout, setLayout] = useState<RibbonLayout>(() => clone(app.ribbonLayout()));
  const [keys, setKeys] = useState<Record<string, string>>(() => ({ ...app.profiles.value.shortcuts }));
  const [tab, setTab] = useState<'ribbon' | 'quick' | 'keys'>('ribbon');
  const [query, setQuery] = useState('');
  const [cmd, setCmd] = useState<string | undefined>();
  const [sel, setSel] = useState<Sel>({ page: 0 });
  const [quickSel, setQuickSel] = useState<number | undefined>();
  const [message, setMessage] = useState('');
  const commands = useMemo(() => app.commands.all().sort((a, b) => a.label.localeCompare(b.label, 'pt')), [app]);
  const shown = commands.filter((c) => !query || `${c.label} ${c.id}`.toLowerCase().includes(query.toLowerCase()));
  const label = (id: string) => app.commands.get(id)?.label ?? `${id} (indisponível)`;
  const keyOf = (c: Command) => (c.id in keys ? keys[c.id] || undefined : c.shortcut);

  const edit = (change: (l: RibbonLayout) => void) => {
    const next = clone(layout);
    change(next);
    setLayout(next);
  };
  // Nome de página ou grupo: campo na própria janela (o Electron não tem window.prompt).
  const [naming, setNaming] = useState<{ title: string; value: string; done: (v: string) => void } | undefined>();
  const ask = (title: string, value: string, done: (v: string) => void) => setNaming({ title, value, done });
  const page = sel ? layout.pages[sel.page] : undefined;
  const group = sel?.group !== undefined ? page?.groups[sel.group] : undefined;

  const ops = {
    newPage: () => ask('Nome da página', 'Nova página', (name) => edit((l) => {
      const at = sel ? sel.page + 1 : l.pages.length;
      l.pages.splice(at, 0, { id: `pagina-${Date.now().toString(36)}`, label: name, groups: [] });
      setSel({ page: at });
    })),
    newGroup: () => sel && ask('Nome do grupo', 'Novo grupo', (name) => edit((l) => {
      const p = l.pages[sel.page];
      if (!p) return;
      const at = sel.group !== undefined ? sel.group + 1 : p.groups.length;
      p.groups.splice(at, 0, { label: name, commands: [] });
      setSel({ page: sel.page, group: at });
    })),
    rename: () => {
      if (!sel || sel.item !== undefined) return;
      const target = group ?? page;
      if (target) ask('Novo nome', target.label, (name) => edit((l) => {
        const p = l.pages[sel.page];
        const g = sel.group !== undefined ? p?.groups[sel.group] : undefined;
        if (g) g.label = name;
        else if (p) p.label = name;
      }));
    },
    remove: () => sel && edit((l) => {
      const p = l.pages[sel.page];
      if (!p) return;
      if (sel.item !== undefined && sel.group !== undefined) p.groups[sel.group]?.commands.splice(sel.item, 1);
      else if (sel.group !== undefined) p.groups.splice(sel.group, 1);
      else l.pages.splice(sel.page, 1);
      setSel(undefined);
    }),
    move: (d: number) => sel && edit((l) => {
      const p = l.pages[sel.page];
      if (!p) return;
      if (sel.item !== undefined && sel.group !== undefined) {
        const g = p.groups[sel.group];
        if (!g) return;
        g.commands = move(g.commands, sel.item, d);
        setSel({ ...sel, item: Math.max(0, Math.min(g.commands.length - 1, sel.item + d)) });
      } else if (sel.group !== undefined) {
        p.groups = move(p.groups, sel.group, d);
        setSel({ ...sel, group: Math.max(0, Math.min(p.groups.length - 1, sel.group + d)) });
      } else {
        l.pages = move(l.pages, sel.page, d);
        setSel({ page: Math.max(0, Math.min(l.pages.length - 1, sel.page + d)) });
      }
    }),
    add: () => {
      if (!cmd) return;
      if (tab === 'quick') {
        if (!layout.quick.includes(cmd)) edit((l) => void l.quick.push(cmd));
        return;
      }
      if (!sel || sel.group === undefined) {
        setMessage('Escolha um grupo à direita para receber o comando.');
        return;
      }
      setMessage('');
      edit((l) => {
        const g = l.pages[sel.page]?.groups[sel.group as number];
        if (g && !g.commands.includes(cmd)) g.commands.splice(sel.item !== undefined ? sel.item + 1 : g.commands.length, 0, cmd);
      });
    },
    size: () => {
      const id = sel?.item !== undefined ? group?.commands[sel.item] : undefined;
      if (id) edit((l) => void (l.small = l.small.includes(id) ? l.small.filter((x) => x !== id) : [...l.small, id]));
    },
  };

  /** Atalho: a tecla apertada vai para o comando escolhido; quem a tinha perde. */
  const assign = (e: KeyboardEvent) => {
    if (!cmd || e.key === 'Tab') return;
    e.preventDefault();
    const k = shortcutOf(e.nativeEvent);
    if (!k) return;
    const owner = commands.find((c) => c.id !== cmd && keyOf(c) === k);
    const next = { ...keys, [cmd]: k };
    if (owner) next[owner.id] = '';
    setKeys(next);
    setMessage(owner ? `${k} saiu de "${owner.label}".` : `${k} atribuído.`);
  };

  const exportLayout = () => void saveAnyFile(new TextEncoder().encode(JSON.stringify({ format: 'sf-faixa', version: 1, ribbon: layout, shortcuts: keys }, null, 2)), `faixa${FILTER.extension}`, FILTER);
  const importLayout = async () => {
    const f = await openAnyFile(FILTER);
    if (!f) return;
    try {
      const v = JSON.parse(new TextDecoder().decode(f.bytes)) as { format?: string; ribbon?: RibbonLayout; shortcuts?: Record<string, string> };
      if (v.format !== 'sf-faixa' || !Array.isArray(v.ribbon?.pages)) throw new Error();
      setLayout({ pages: v.ribbon.pages, quick: v.ribbon.quick ?? [], small: v.ribbon.small ?? [] });
      setKeys(v.shortcuts ?? {});
      setMessage(`${f.name} importado.`);
    } catch {
      setMessage(`${f.name} não é uma configuração da faixa.`);
    }
  };
  const save = () => {
    const p = app.profiles.value;
    app.profiles.save({ ...p, ribbon: layout, shortcuts: Object.fromEntries(Object.entries(keys).filter(([id, k]) => k !== app.commands.get(id)?.shortcut)), categories: { ...p.categories, ribbon: { ...p.categories.ribbon, saved: true } } });
    onClose();
  };

  const isSel = (s: Sel) => JSON.stringify(s) === JSON.stringify(sel);
  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 980, maxWidth: '97vw' }}>
        <DialogBody>
          <DialogTitle>{`Personalizar faixa de opções — perfil "${app.profiles.value.title}"`}</DialogTitle>
          <DialogContent>
            <TabList size="small" selectedValue={tab} onTabSelect={(_, d) => setTab(d.value as typeof tab)}>
              <Tab value="ribbon">Faixa de opções</Tab>
              <Tab value="quick">Barra de acesso rápido</Tab>
              <Tab value="keys">Atalhos de teclado</Tab>
            </TabList>
            <div className={form.row} style={{ margin: '6px 0' }}>
              <Input placeholder="Procurar comando" value={query} onChange={(_, d) => setQuery(d.value)} style={{ width: 260 }} />
              <span className={message.includes('não') || message.includes('Escolha') ? styles.warn : form.note}>{message}</span>
            </div>
            {naming && (
              <div className={form.row} style={{ marginBottom: 6 }}>
                <span>{naming.title}</span>
                <Input
                  autoFocus
                  aria-label={naming.title}
                  value={naming.value}
                  onChange={(_, d) => setNaming({ ...naming, value: d.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && naming.value.trim()) {
                      e.preventDefault();
                      naming.done(naming.value.trim());
                      setNaming(undefined);
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      e.stopPropagation();
                      setNaming(undefined);
                    }
                  }}
                />
                <Button
                  size="small"
                  disabled={!naming.value.trim()}
                  onClick={() => {
                    naming.done(naming.value.trim());
                    setNaming(undefined);
                  }}
                >
                  Aplicar
                </Button>
                <Button size="small" onClick={() => setNaming(undefined)}>
                  Cancelar
                </Button>
              </div>
            )}
            <div className={styles.body}>
              <div className={styles.pane} role="listbox" aria-label="Comandos">
                {shown.map((c) => (
                  <div key={c.id} role="option" aria-selected={cmd === c.id} className={`${styles.row} ${cmd === c.id ? styles.chosen : ''}`} onClick={() => setCmd(c.id)} onDoubleClick={ops.add}>
                    {c.label}
                    {keyOf(c) && <span className={styles.key}>{keyOf(c)}</span>}
                  </div>
                ))}
              </div>
              {tab !== 'keys' && (
                <div className={styles.side}>
                  <Button icon={<ChevronRightRegular />} disabled={!cmd} onClick={ops.add}>
                    Adicionar
                  </Button>
                </div>
              )}
              {tab === 'ribbon' && (
                <>
                  <div className={styles.pane} role="tree" aria-label="Faixa de opções">
                    {layout.pages.map((p, pi) => (
                      <div key={`${p.id}-${pi}`}>
                        <div role="treeitem" className={`${styles.row} ${styles.page} ${isSel({ page: pi }) ? styles.chosen : ''}`} onClick={() => setSel({ page: pi })}>
                          {p.label}
                        </div>
                        {p.groups.map((g, gi) => (
                          <div key={gi}>
                            <div role="treeitem" style={{ paddingLeft: 18 }} className={`${styles.row} ${isSel({ page: pi, group: gi }) ? styles.chosen : ''}`} onClick={() => setSel({ page: pi, group: gi })}>
                              {g.label}
                            </div>
                            {g.commands.map((id, ci) => (
                              <div key={id} role="treeitem" style={{ paddingLeft: 36 }} className={`${styles.row} ${isSel({ page: pi, group: gi, item: ci }) ? styles.chosen : ''}`} onClick={() => setSel({ page: pi, group: gi, item: ci })}>
                                {label(id)}
                                {layout.small.includes(id) && <span className={styles.key}>ícone pequeno</span>}
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                  <div className={styles.side}>
                    <Button onClick={ops.newPage}>Nova página</Button>
                    <Button disabled={!sel} onClick={ops.newGroup}>
                      Novo grupo
                    </Button>
                    <Button disabled={!sel || sel.item !== undefined} onClick={ops.rename}>
                      Renomear
                    </Button>
                    <Button disabled={!sel} onClick={ops.remove}>
                      Remover
                    </Button>
                    <Button icon={<ArrowUpRegular />} disabled={!sel} onClick={() => ops.move(-1)}>
                      Subir
                    </Button>
                    <Button icon={<ArrowDownRegular />} disabled={!sel} onClick={() => ops.move(1)}>
                      Descer
                    </Button>
                    <Button disabled={sel?.item === undefined} onClick={ops.size}>
                      Ícone pequeno ou grande
                    </Button>
                  </div>
                </>
              )}
              {tab === 'quick' && (
                <>
                  <div className={styles.pane} role="listbox" aria-label="Barra de acesso rápido">
                    {layout.quick.map((id, i) => (
                      <div key={id} role="option" aria-selected={quickSel === i} className={`${styles.row} ${quickSel === i ? styles.chosen : ''}`} onClick={() => setQuickSel(i)}>
                        {label(id)}
                      </div>
                    ))}
                  </div>
                  <div className={styles.side}>
                    <Button disabled={quickSel === undefined} onClick={() => quickSel !== undefined && (edit((l) => void l.quick.splice(quickSel, 1)), setQuickSel(undefined))}>
                      Remover
                    </Button>
                    <Button icon={<ArrowUpRegular />} disabled={quickSel === undefined} onClick={() => quickSel !== undefined && (edit((l) => void (l.quick = move(l.quick, quickSel, -1))), setQuickSel(Math.max(0, quickSel - 1)))}>
                      Subir
                    </Button>
                    <Button icon={<ArrowDownRegular />} disabled={quickSel === undefined} onClick={() => quickSel !== undefined && (edit((l) => void (l.quick = move(l.quick, quickSel, 1))), setQuickSel(Math.min(layout.quick.length - 1, quickSel + 1)))}>
                      Descer
                    </Button>
                  </div>
                </>
              )}
              {tab === 'keys' && (
                <div className={styles.side} style={{ justifyContent: 'flex-start', width: 300 }}>
                  <span>{cmd ? app.commands.get(cmd)?.label : 'Escolha um comando à esquerda.'}</span>
                  <span className={form.note}>{cmd ? `Atalho atual: ${(() => { const c = app.commands.get(cmd); return (c && keyOf(c)) ?? 'nenhum'; })()}` : ''}</span>
                  <Input placeholder="Aperte a nova combinação aqui" disabled={!cmd} onKeyDown={assign} value="" readOnly />
                  <Button disabled={!cmd} onClick={() => cmd && setKeys({ ...keys, [cmd]: '' })}>
                    Remover atalho
                  </Button>
                  <Button
                    disabled={!cmd}
                    onClick={() => {
                      if (!cmd) return;
                      const next = { ...keys };
                      delete next[cmd];
                      setKeys(next);
                    }}
                  >
                    Restaurar atalho de fábrica
                  </Button>
                  <span className={form.note}>Letras sozinhas (R, S, C...) valem só na área de desenho, fora de campos de texto.</span>
                </div>
              )}
            </div>
          </DialogContent>
          <DialogActions>
            <Button
              onClick={() => {
                setLayout(factory());
                setKeys({});
                setSel({ page: 0 });
                setMessage('Faixa e atalhos de fábrica.');
              }}
            >
              Restaurar padrão
            </Button>
            <Button onClick={() => void importLayout()}>Importar…</Button>
            <Button onClick={exportLayout}>Exportar…</Button>
            <Button appearance="primary" onClick={save}>
              OK
            </Button>
            <Button onClick={onClose}>Cancelar</Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
