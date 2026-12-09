/**
 * Janela da ajuda (7.5): índice com busca à esquerda, o tópico à direita,
 * voltar e fechar. Fica sobre a área de trabalho e sobre os diálogos, para
 * o F1 de dentro de um diálogo; Esc fecha.
 */
import { Button, Input, makeStyles, Portal, tokens } from '@fluentui/react-components';
import { ArrowLeftRegular, DismissRegular, SearchRegular } from '@fluentui/react-icons';
import { useEffect, useMemo, useState } from 'react';
import type { App } from '../app/app.ts';
import { useStore } from '../app/store.ts';
import { SymbolThumb } from '../library/SymbolThumb.tsx';
import { componentIndex, escapeHtml, type HelpTopic, TOPICS, topicById } from './topics.ts';

const useStyles = makeStyles({
  window: {
    position: 'fixed',
    top: '56px',
    right: '12px',
    bottom: '36px',
    width: 'min(760px, 70vw)',
    zIndex: 2147483000,
    display: 'flex',
    flexDirection: 'column',
    background: tokens.colorNeutralBackground1,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    boxShadow: tokens.shadow28,
    borderRadius: tokens.borderRadiusLarge,
  },
  bar: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '6px 8px',
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  title: { fontWeight: tokens.fontWeightSemibold, flexGrow: 1 },
  body: { display: 'flex', flexGrow: 1, minHeight: 0 },
  index: {
    width: '230px',
    flexShrink: 0,
    overflowY: 'auto',
    borderRight: `1px solid ${tokens.colorNeutralStroke2}`,
    fontSize: tokens.fontSizeBase200,
  },
  entry: {
    padding: '3px 8px',
    cursor: 'pointer',
    ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover },
  },
  chosen: { backgroundColor: tokens.colorNeutralBackground1Selected },
  content: {
    flexGrow: 1,
    overflowY: 'auto',
    padding: '8px 18px',
    lineHeight: '1.45',
    '& table': { borderCollapse: 'collapse', fontSize: tokens.fontSizeBase200 },
    '& td, & th': {
      border: `1px solid ${tokens.colorNeutralStroke2}`,
      padding: '2px 6px',
      textAlign: 'left',
    },
    '& code': {
      fontFamily: 'Consolas, monospace',
      background: tokens.colorNeutralBackground3,
      padding: '0 3px',
    },
  },
});

/** Tópico dos atalhos, com os do perfil atual. */
function shortcutsTopic(app: App): HelpTopic {
  const rows = app.commands
    .all()
    .flatMap((c) => {
      const k = app.commands.shortcut(c);
      return k ? [[c.label, k] as const] : [];
    })
    .sort((a, b) => a[0].localeCompare(b[0], 'pt'))
    .map(([l, k]) => `<tr><td>${escapeHtml(l)}</td><td><code>${escapeHtml(k)}</code></td></tr>`)
    .join('');
  return {
    id: 'atalhos',
    title: 'Atalhos de teclado',
    html: `<p>Atalhos de uma letra valem só com o foco na área de desenho, fora de campos de texto.</p><table><thead><tr><th>Comando</th><th>Atalho</th></tr></thead><tbody>${rows}</tbody></table>`,
  };
}

export function HelpWindow({ app }: { app: App }) {
  const styles = useStyles();
  const current = useStore(app.help);
  const [history, setHistory] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const components = useMemo(() => componentIndex(), []);
  useEffect(() => {
    if (!current) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        app.help.set(undefined);
      }
    };
    window.addEventListener('keydown', esc, true);
    return () => window.removeEventListener('keydown', esc, true);
  }, [current, app]);
  if (!current) return null;
  const topic = current === 'atalhos' ? shortcutsTopic(app) : (topicById(current) ?? topicById('inicio'));
  const go = (id: string) => {
    setHistory((h) => [...h, current]);
    app.help.set(id);
  };
  const back = () => {
    const prev = history.at(-1);
    if (prev) {
      setHistory((h) => h.slice(0, -1));
      app.help.set(prev);
    }
  };
  const q = query.trim().toLowerCase();
  const match = (t: { title: string; html?: string }) => !q || t.title.toLowerCase().includes(q) || (t.html ?? '').toLowerCase().includes(q);
  const general = TOPICS.filter((t) => match(t));
  const comps = q ? components.filter((c) => c.title.toLowerCase().includes(q) || c.id.toLowerCase().includes(q)).slice(0, 200) : current.startsWith('classe:') ? components.filter((c) => c.id === current) : [];
  const entry = (id: string, title: string, depth: number) => (
    <div key={id} role="link" tabIndex={0} className={`${styles.entry} ${id === current ? styles.chosen : ''}`} style={{ paddingLeft: 8 + depth * 12 }} onClick={() => go(id)} onKeyDown={(e) => e.key === 'Enter' && go(id)}>
      {title}
    </div>
  );
  // O Portal do Fluent leva o tema (cores e fontes) para fora da janela principal.
  return (
    <Portal>
      <div className={styles.window} role="dialog" aria-label="Ajuda">
        <div className={styles.bar}>
          <Button size="small" appearance="subtle" icon={<ArrowLeftRegular />} aria-label="Voltar" disabled={!history.length} onClick={back} />
          <span className={styles.title}>{`Ajuda — ${topic?.title ?? ''}`}</span>
          <Input size="small" contentBefore={<SearchRegular />} placeholder="Procurar na ajuda" value={query} onChange={(_, d) => setQuery(d.value)} style={{ width: 200 }} />
          <Button size="small" appearance="subtle" icon={<DismissRegular />} aria-label="Fechar a ajuda" onClick={() => app.help.set(undefined)} />
        </div>
        <div className={styles.body}>
          <nav className={styles.index} aria-label="Índice da ajuda">
            {general.map((t) => entry(t.id, t.title, t.parent ? 1 : 0))}
            {comps.length > 0 && (
              <div className={styles.entry} style={{ fontWeight: 600 }}>
                Componentes encontrados
              </div>
            )}
            {comps.map((c) => entry(c.id, c.title, 1))}
          </nav>
          <div className={styles.content}>
            {/* Descrição do componente (7.4): o símbolo desenhado pelo programa. */}
            {current.startsWith('classe:') && (
              <div style={{ float: 'right', margin: '8px 0 8px 12px' }}>
                <SymbolThumb classId={current.slice(7)} size={120} />
              </div>
            )}
            {/* Conteúdo próprio do programa; o texto do catálogo é escapado. */}
            <article dangerouslySetInnerHTML={{ __html: `<h2>${escapeHtml(topic?.title ?? '')}</h2>${topic?.html ?? ''}` }} />
          </div>
        </div>
      </div>
    </Portal>
  );
}

/** F1 (7.5): o tópico do diálogo aberto, do componente escolhido ou o início. */
export function contextTopic(app: App, dialogTopics: Readonly<Record<string, string>>): string {
  const d = app.dialog.state;
  if (d && dialogTopics[d.kind]) {
    if (d.kind === 'component' && 'idents' in d && d.idents.length === 1) {
      const id = d.idents[0] as string;
      const cls = d.editor.state.scene.components.get(id)?.object.objectRef;
      if (cls && topicById(`classe:${cls}`)) return `classe:${cls}`;
    }
    return dialogTopics[d.kind] as string;
  }
  const ed = app.editor;
  if (ed && ed.state.selection.size === 1) {
    const id = [...ed.state.selection][0] as string;
    const cls = ed.state.scene.components.get(id)?.object.objectRef;
    if (cls && topicById(`classe:${cls}`)) return `classe:${cls}`;
  }
  return 'inicio';
}
