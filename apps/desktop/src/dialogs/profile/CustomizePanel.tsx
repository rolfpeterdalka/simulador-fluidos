/**
 * Personalizar o diálogo de propriedades (7.1): no modo de configuração, à
 * esquerda os parâmetros e as abas só deste tipo de componente; à direita
 * as abas que valem para todos os diálogos de componente. Marcado é visível.
 */
import { Checkbox, makeStyles, tokens } from '@fluentui/react-components';
import type { App } from '../../app/app.ts';
import { useStore } from '../../app/store.ts';
import { flip } from '../../profile/controller.ts';

const useStyles = makeStyles({
  cols: { display: 'flex', gap: tokens.spacingHorizontalXXL, alignItems: 'flex-start' },
  col: { display: 'flex', flexDirection: 'column', maxHeight: '52vh', overflowY: 'auto', minWidth: '240px' },
  head: { fontWeight: tokens.fontWeightSemibold, margin: '6px 0 2px' },
});

interface Props {
  app: App;
  /** Classe do componente; sem ela só a coluna geral. */
  classId?: string;
  params: readonly { ident: string; label: string }[];
  tabs: readonly { id: string; label: string }[];
}

export function CustomizePanel({ app, classId, params, tabs }: Props) {
  const styles = useStyles();
  const p = useStore(app.profiles.active);
  const d = p.dialogs;
  const set = (change: (x: typeof d) => typeof d) => app.profiles.toggle((q) => ({ ...q, categories: { ...q.categories, dialogs: { ...q.categories.dialogs, saved: true } }, dialogs: change(q.dialogs) }));
  const hiddenParams = classId ? (d.params[classId] ?? []) : [];
  const hiddenTabs = (key: string) => d.tabs[key] ?? [];
  return (
    <div className={styles.cols}>
      {classId && (
        <div className={styles.col}>
          <span className={styles.head}>Somente este tipo de componente</span>
          <span>Parâmetros</span>
          {params.map((f) => (
            <Checkbox key={f.ident} label={f.label} checked={!hiddenParams.includes(f.ident)} onChange={(_, e) => set((x) => ({ ...x, params: { ...x.params, [classId]: flip(x.params[classId] ?? [], f.ident, !e.checked) } }))} />
          ))}
          <span>Abas</span>
          {tabs.map((t) => (
            <Checkbox key={t.id} label={t.label} checked={!hiddenTabs(classId).includes(t.id)} onChange={(_, e) => set((x) => ({ ...x, tabs: { ...x.tabs, [classId]: flip(x.tabs[classId] ?? [], t.id, !e.checked) } }))} />
          ))}
        </div>
      )}
      <div className={styles.col}>
        <span className={styles.head}>Todos os diálogos de componente</span>
        {tabs.map((t) => (
          <Checkbox key={t.id} label={t.label} checked={!hiddenTabs('*').includes(t.id)} onChange={(_, e) => set((x) => ({ ...x, tabs: { ...x.tabs, '*': flip(x.tabs['*'] ?? [], t.id, !e.checked) } }))} />
        ))}
      </div>
    </div>
  );
}

/** Abas de propriedades de página e de nó: ligar e desligar no modo de configuração. */
export function PropertyTabsPanel({ app, prefix, tabs }: { app: App; prefix: 'page' | 'node'; tabs: readonly { id: string; label: string }[] }) {
  const styles = useStyles();
  const p = useStore(app.profiles.active);
  return (
    <div className={styles.col}>
      <span className={styles.head}>Abas visíveis</span>
      {tabs.map((t) => {
        const key = `${prefix}:${t.id}`;
        return (
          <Checkbox
            key={t.id}
            label={t.label}
            checked={!p.dialogs.pageTabs.includes(key)}
            onChange={(_, e) => app.profiles.toggle((q) => ({ ...q, categories: { ...q.categories, dialogs: { ...q.categories.dialogs, saved: true } }, dialogs: { ...q.dialogs, pageTabs: flip(q.dialogs.pageTabs, key, !e.checked) } }))}
          />
        );
      })}
    </div>
  );
}
