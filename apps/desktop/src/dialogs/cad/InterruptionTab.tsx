/**
 * Aba Par do diálogo da interrupção (6.4): as outras interrupções do
 * projeto, com o filtro "somente livres". Escolher uma copia a
 * identificação e o tipo dela, e as duas viram par (o mesmo nó na
 * simulação); Saltar abre a página do par.
 */
import { Button, Checkbox, makeStyles, tokens } from '@fluentui/react-components';
import type { PageEditor } from '@sf/editor';
import { useMemo, useState } from 'react';
import type { App } from '../../app/app.ts';
import type { RefRow } from '../../app/references.ts';
import { useFormStyles } from '../component/fields.tsx';
import { KIND_LABEL } from './ReferencesDialog.tsx';

const useStyles = makeStyles({
  wrap: { maxHeight: '36vh', overflowY: 'auto', border: `1px solid ${tokens.colorNeutralStroke2}` },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: tokens.fontSizeBase200 },
  head: { position: 'sticky', top: 0, background: tokens.colorNeutralBackground3, textAlign: 'left', padding: '4px 6px' },
  cell: { padding: '3px 6px', borderTop: `1px solid ${tokens.colorNeutralStroke3}` },
  row: { cursor: 'pointer', ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover } },
  chosen: { backgroundColor: tokens.colorNeutralBackground1Selected },
});

interface Props {
  app: App;
  editor: PageEditor;
  ident: string;
  /** Identificação e tipo atuais (do rascunho). */
  label: string;
  type: string;
  onPair: (label: string, type: string) => void;
  onJump: (page: number, ident: string) => void;
}

export function InterruptionTab({ app, editor, ident, label, type, onPair, onJump }: Props) {
  const styles = useStyles();
  const form = useFormStyles();
  const [onlyFree, setOnlyFree] = useState(true);
  const [chosen, setChosen] = useState<RefRow>();
  const all = useMemo(() => app.references.rows(editor).filter((r) => r.kind === 'interruption'), [app, editor]);
  const self = all.find((r) => r.ident === ident && r.page === app.references.projectOf(editor).index);
  const others = all.filter((r) => r !== self);
  const shown = onlyFree ? others.filter((r) => r.partners === 0) : others;
  const partners = others.filter((r) => r.label === label && r.type === type);

  return (
    <div className={form.form}>
      <span className={form.note}>
        {partners.length ? `Par atual: ${partners.map((p) => `página ${p.pageNumber} ${p.position}`).join(', ')}.` : 'Sem par: escolha uma interrupção abaixo ou dê a mesma identificação a outra do mesmo tipo.'}
      </span>
      <Checkbox label="Somente livres" checked={onlyFree} onChange={(_, d) => setOnlyFree(d.checked === true)} />
      <div className={styles.wrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              {['Identificação', 'Tipo', 'Página', 'Posição'].map((h) => (
                <th key={h} className={styles.head}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={`${r.page}:${r.ident}`} className={`${styles.row} ${chosen === r ? styles.chosen : ''}`} onClick={() => setChosen(r)} onDoubleClick={() => onPair(r.label, r.type)}>
                <td className={styles.cell}>{r.label}</td>
                <td className={styles.cell}>{KIND_LABEL[r.type] ?? r.type}</td>
                <td className={styles.cell}>{r.pageNumber}</td>
                <td className={styles.cell}>{r.position}</td>
              </tr>
            ))}
            {!shown.length && (
              <tr>
                <td className={styles.cell} colSpan={4}>
                  Nenhuma interrupção.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className={form.row}>
        <Button disabled={!chosen} onClick={() => chosen && onPair(chosen.label, chosen.type)}>
          Usar como par
        </Button>
        <Button disabled={!chosen && !partners[0]} onClick={() => { const r = chosen ?? partners[0]; if (r) onJump(r.page, r.ident); }}>
          Saltar
        </Button>
      </div>
    </div>
  );
}
