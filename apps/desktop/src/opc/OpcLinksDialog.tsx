/**
 * Variáveis OPC (13.2): as ligações do cliente OPC UA dos componentes da
 * página ou do projeto. Cada linha liga uma variável do simulador a um nó
 * de um servidor, para ler ou escrever, com fator e deslocamento. Procurar
 * lista os servidores anunciados e abre a árvore de um deles.
 */
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Input, makeStyles, Select, Spinner, tokens } from '@fluentui/react-components';
import { AddRegular, ChevronDownRegular, ChevronRightRegular, DeleteRegular, SearchRegular } from '@fluentui/react-icons';
import { commands } from '@sf/document';
import type { PageEditor } from '@sf/editor';
import { useEffect, useMemo, useState } from 'react';
import type { App } from '../app/app.ts';
import { linksOf, linksText, linkVariables, OPC_KEY, type OpcLink } from './links.ts';
import type { OpcNode } from './types.ts';
import { userDesignation } from './variables.ts';

const useStyles = makeStyles({
  table: { display: 'grid', gridTemplateColumns: 'minmax(90px,1fr) minmax(90px,1fr) 120px minmax(150px,1.4fr) minmax(150px,1.6fr) 64px 64px auto', gap: '4px 6px', alignItems: 'center', fontSize: tokens.fontSizeBase200 },
  head: { fontWeight: tokens.fontWeightSemibold },
  chosen: { outline: `2px solid ${tokens.colorBrandStroke1}`, borderRadius: tokens.borderRadiusSmall },
  browser: { border: `1px solid ${tokens.colorNeutralStroke2}`, marginTop: '10px', padding: '6px', display: 'grid', gridTemplateColumns: '220px 1fr', gap: '8px', height: '200px' },
  pane: { overflowY: 'auto', fontSize: tokens.fontSizeBase200 },
  node: { display: 'flex', alignItems: 'center', gap: '2px', cursor: 'pointer', padding: '1px 2px', ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover } },
  note: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200 },
});

interface Row extends OpcLink {
  key: number;
  page: number;
  ident: string;
}

let nextKey = 1;

interface Target {
  page: number;
  ident: string;
  label: string;
  classId: string;
}

function TreeNode({ app, url, node, depth, onPick }: { app: App; url: string; node: OpcNode; depth: number; onPick: (n: OpcNode) => void }) {
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const [kids, setKids] = useState<OpcNode[] | string>();
  const toggle = async () => {
    if (!node.folder) return onPick(node);
    setOpen(!open);
    if (kids === undefined) {
      const r = await app.opc.api?.browse(url, node.nodeId);
      setKids(!r ? 'indisponível' : 'error' in r ? r.error : r);
    }
  };
  return (
    <>
      <div className={styles.node} style={{ paddingLeft: depth * 14 }} role="treeitem" aria-expanded={node.folder ? open : undefined} tabIndex={0} onClick={() => void toggle()} title={node.nodeId}>
        {node.folder ? open ? <ChevronDownRegular /> : <ChevronRightRegular /> : <span style={{ width: 16 }} />}
        {node.name}
        {node.dataType && <span className={styles.note}>({node.dataType})</span>}
      </div>
      {open && typeof kids === 'string' && <div className={styles.note} style={{ paddingLeft: depth * 14 + 18 }}>{kids}</div>}
      {open && Array.isArray(kids) && kids.map((k) => <TreeNode key={k.nodeId} app={app} url={url} node={k} depth={depth + 1} onPick={onPick} />)}
    </>
  );
}

export function OpcLinksDialog({ app, onClose }: { app: App; onClose: () => void }) {
  const styles = useStyles();
  // Páginas lidas uma vez: o diálogo é modal e a lista não muda enquanto ele está aberto.
  const [projectEditors] = useState(() => app.project.allEditors());
  const [pageEditor] = useState(() => app.editor);
  const [scope, setScope] = useState<'page' | 'project'>('page');
  const editors: PageEditor[] = useMemo(() => (scope === 'project' && projectEditors.length ? projectEditors : pageEditor ? [pageEditor] : []), [scope, projectEditors, pageEditor]);
  const targets: Target[] = useMemo(
    () =>
      editors.flatMap((ed, page) =>
        [...ed.state.scene.components].flatMap(([ident, item]) => {
          const cls = item.object.objectRef;
          if (!cls || !linkVariables(cls).length) return [];
          const d = userDesignation(item.object) ?? ident;
          return [{ page, ident, classId: cls, label: editors.length > 1 ? `${d} (pág. ${page + 1})` : d }];
        }),
      ),
    [editors],
  );
  const load = () => editors.flatMap((ed, page) => [...ed.state.scene.components].flatMap(([ident, item]) => linksOf(item.object).map((l) => ({ ...l, page, ident, key: nextKey++ }))));
  const [rows, setRows] = useState<Row[]>(load);
  useEffect(() => setRows(load()), [editors]);
  const [chosen, setChosen] = useState<number>();
  const [url, setUrl] = useState('opc.tcp://localhost:4840');
  const [servers, setServers] = useState<string>();
  const [tree, setTree] = useState<OpcNode[] | string>();
  const [busy, setBusy] = useState(false);
  const api = app.opc.api;
  useEffect(() => () => api?.browseEnd(), [api]);

  const set = (key: number, change: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...change } : r)));
  const add = () => {
    const t = targets[0];
    if (!t) return;
    const v = linkVariables(t.classId)[0];
    const row: Row = { key: nextKey++, page: t.page, ident: t.ident, variable: v?.name ?? '', url, nodeId: '', direction: v?.writable ? 'read' : 'write', factor: 1, offset: 0 };
    setRows((rs) => [...rs, row]);
    setChosen(row.key);
  };
  const browse = async () => {
    if (!api) return;
    setBusy(true);
    const found = await api.discover(url);
    setServers(Array.isArray(found) ? found.map((s) => `${s.name} — ${s.url}`).join('\n') || 'Nenhum servidor anunciado.' : `Sem resposta: ${found.error}`);
    const r = await api.browse(url);
    setTree(Array.isArray(r) ? r : `Sem resposta de ${url}: ${r.error}`);
    setBusy(false);
  };
  const pick = (n: OpcNode) => {
    if (!n.variable || chosen === undefined) return;
    set(chosen, { url, nodeId: n.nodeId });
  };

  const save = () => {
    const byComp = new Map<string, Row[]>();
    for (const r of rows) {
      const k = `${r.page}\u0000${r.ident}`;
      byComp.set(k, [...(byComp.get(k) ?? []), r]);
    }
    editors.forEach((ed, page) => {
      const changes: [string, string][] = [];
      for (const [ident, item] of ed.state.scene.components) {
        const next = linksText((byComp.get(`${page}\u0000${ident}`) ?? []).filter((r) => r.variable && r.nodeId && /^opc\.tcp:\/\//.test(r.url)));
        if (next !== linksText(linksOf(item.object))) changes.push([ident, next]);
      }
      if (changes.length) ed.apply('Variáveis OPC', (p) => changes.forEach(([ident, text]) => commands.setUserAttribute(p, ident, OPC_KEY, text)));
    });
    onClose();
  };

  const numeric = (v: string, fallback: number) => (Number.isFinite(Number(v.replace(',', '.'))) && v.trim() !== '' ? Number(v.replace(',', '.')) : fallback);

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 1000, maxWidth: '98vw' }}>
        <DialogBody>
          <DialogTitle>Variáveis OPC</DialogTitle>
          <DialogContent>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
              <Select value={scope} onChange={(_, d) => setScope(d.value as 'page' | 'project')} aria-label="Abrangência" disabled={!projectEditors.length}>
                <option value="page">Página atual</option>
                <option value="project">Projeto</option>
              </Select>
              <Button icon={<AddRegular />} disabled={!targets.length} onClick={add}>
                Acrescentar
              </Button>
              {!api && <span className={styles.note}>As ligações ficam no documento, mas só funcionam no aplicativo de desktop.</span>}
            </div>
            <div className={styles.table} role="table" aria-label="Ligações">
              {['Componente', 'Variável', 'Sentido', 'Servidor', 'Nó', 'Fator', 'Desloc.', ''].map((h) => (
                <span key={h} className={styles.head}>
                  {h}
                </span>
              ))}
              {rows.map((r) => {
                const t = targets.find((x) => x.page === r.page && x.ident === r.ident);
                const vars = linkVariables(t?.classId);
                const v = vars.find((x) => x.name === r.variable);
                return (
                  <div key={r.key} role="row" style={{ display: 'contents' }} onFocus={() => setChosen(r.key)} onClick={() => setChosen(r.key)}>
                    <Select
                      size="small"
                      className={chosen === r.key ? styles.chosen : undefined}
                      value={`${r.page}:${r.ident}`}
                      aria-label="Componente"
                      onChange={(_, d) => {
                        const n = targets.find((x) => `${x.page}:${x.ident}` === d.value);
                        if (n) set(r.key, { page: n.page, ident: n.ident, variable: linkVariables(n.classId)[0]?.name ?? '' });
                      }}
                    >
                      {targets.map((x) => (
                        <option key={`${x.page}:${x.ident}`} value={`${x.page}:${x.ident}`}>
                          {x.label}
                        </option>
                      ))}
                    </Select>
                    <Select size="small" value={r.variable} aria-label="Variável do simulador" onChange={(_, d) => set(r.key, { variable: d.value, ...(vars.find((x) => x.name === d.value)?.writable ? {} : { direction: 'write' }) })}>
                      {vars.map((x) => (
                        <option key={x.name} value={x.name}>
                          {x.name === x.label ? x.name : `${x.name} — ${x.label}`}
                        </option>
                      ))}
                    </Select>
                    <Select size="small" value={r.direction} aria-label="Sentido" onChange={(_, d) => set(r.key, { direction: d.value === 'read' ? 'read' : 'write' })}>
                      <option value="read" disabled={!v?.writable}>
                        Ler do servidor
                      </option>
                      <option value="write">Escrever no servidor</option>
                    </Select>
                    <Input size="small" value={r.url} aria-label="Servidor" onChange={(_, d) => set(r.key, { url: d.value })} />
                    <Input size="small" value={r.nodeId} aria-label="Nó do servidor" placeholder="ns=2;s=…" onChange={(_, d) => set(r.key, { nodeId: d.value })} />
                    <Input size="small" defaultValue={String(r.factor)} aria-label="Fator" onChange={(_, d) => set(r.key, { factor: numeric(d.value, 1) })} />
                    <Input size="small" defaultValue={String(r.offset)} aria-label="Deslocamento" onChange={(_, d) => set(r.key, { offset: numeric(d.value, 0) })} />
                    <Button size="small" icon={<DeleteRegular />} aria-label="Remover a ligação" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} />
                  </div>
                );
              })}
            </div>
            {!rows.length && <p className={styles.note}>{targets.length ? 'Nenhuma ligação. Use Acrescentar.' : 'Não há componentes com variáveis nesta abrangência.'}</p>}
            <p className={styles.note}>Destino = fator · origem + deslocamento. Os valores do simulador estão nas unidades do modelo (SI; pressões absolutas, em Pa).</p>
            {api && (
              <>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <Input value={url} aria-label="Endereço do servidor a procurar" style={{ flexGrow: 1 }} onChange={(_, d) => setUrl(d.value)} />
                  <Button icon={<SearchRegular />} disabled={busy || !/^opc\.tcp:\/\//.test(url)} onClick={() => void browse()}>
                    Procurar
                  </Button>
                  {busy && <Spinner size="tiny" />}
                </div>
                {tree !== undefined && (
                  <div className={styles.browser}>
                    <div className={styles.pane} style={{ whiteSpace: 'pre-wrap' }}>
                      <b>Servidores anunciados</b>
                      {'\n'}
                      {servers}
                    </div>
                    <div className={styles.pane} role="tree" aria-label="Nós do servidor">
                      {typeof tree === 'string' ? tree : tree.map((n) => <TreeNode key={n.nodeId} app={app} url={url} node={n} depth={0} onPick={pick} />)}
                      <div className={styles.note}>{chosen === undefined ? 'Escolha uma linha e clique numa variável para ligá-la.' : 'Clique numa variável para ligá-la à linha escolhida.'}</div>
                    </div>
                  </div>
                )}
              </>
            )}
          </DialogContent>
          <DialogActions>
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
