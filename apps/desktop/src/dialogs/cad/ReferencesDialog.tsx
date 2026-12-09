/**
 * Gerenciar referências do projeto (6.4): as referências cruzadas e as
 * interrupções de todas as páginas, com rótulo, tipo, página, posição e
 * quantos pares cada uma tem; "somente livres" mostra as sem par. Saltar
 * abre a página e mostra o objeto.
 */
import { Button, Checkbox, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, makeStyles, tokens } from '@fluentui/react-components';
import type { PageEditor } from '@sf/editor';
import { useMemo, useState } from 'react';
import type { App } from '../../app/app.ts';
import type { RefRow } from '../../app/references.ts';
import { useFormStyles } from '../component/fields.tsx';

const useStyles = makeStyles({
  table: { width: '100%', borderCollapse: 'collapse', fontSize: tokens.fontSizeBase200 },
  wrap: { maxHeight: '50vh', overflowY: 'auto', border: `1px solid ${tokens.colorNeutralStroke2}` },
  head: { position: 'sticky', top: 0, background: tokens.colorNeutralBackground3, textAlign: 'left', padding: '4px 6px' },
  cell: { padding: '3px 6px', borderTop: `1px solid ${tokens.colorNeutralStroke3}` },
  row: { cursor: 'pointer', ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover } },
  chosen: { backgroundColor: tokens.colorNeutralBackground1Selected },
});

export const KIND_LABEL: Readonly<Record<string, string>> = {
  pneumatic: 'Interrupção pneumática',
  hydraulic: 'Interrupção hidráulica',
  electric: 'Potencial',
  digital: 'Interrupção digital',
  grafcet: 'Interrupção GRAFCET',
};

export const kindOf = (r: Pick<RefRow, 'kind' | 'type' | 'target'>) => (r.kind === 'crossref' ? (r.target ? 'Referência unidirecional' : 'Referência cruzada') : (KIND_LABEL[r.type] ?? 'Interrupção'));

interface Props {
  app: App;
  editor: PageEditor;
  onClose: () => void;
}

export function ReferencesDialog({ app, editor, onClose }: Props) {
  const styles = useStyles();
  const form = useFormStyles();
  const [onlyFree, setOnlyFree] = useState(false);
  const [chosen, setChosen] = useState<RefRow>();
  const rows = useMemo(
    () =>
      app.references
        .rows(editor)
        .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR', { numeric: true }) || a.page - b.page),
    [app, editor],
  );
  const shown = onlyFree ? rows.filter((r) => !r.target && r.partners === 0) : rows;
  const jump = (r: RefRow | undefined) => {
    if (!r) return;
    onClose();
    app.references.jump(editor, r.page, r.ident);
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 640, maxWidth: '95vw' }}>
        <DialogBody>
          <DialogTitle>Referências do projeto</DialogTitle>
          <DialogContent>
            <div className={form.form}>
              <Checkbox label="Somente livres (sem par)" checked={onlyFree} onChange={(_, d) => setOnlyFree(d.checked === true)} />
              <div className={styles.wrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      {['Rótulo', 'Tipo', 'Página', 'Posição', 'Pares'].map((h) => (
                        <th key={h} className={styles.head}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((r) => (
                      <tr key={`${r.page}:${r.ident}`} className={`${styles.row} ${chosen === r ? styles.chosen : ''}`} onClick={() => setChosen(r)} onDoubleClick={() => jump(r)}>
                        <td className={styles.cell}>{r.label || '(sem rótulo)'}</td>
                        <td className={styles.cell}>{kindOf(r)}</td>
                        <td className={styles.cell}>{r.pageNumber}</td>
                        <td className={styles.cell}>{r.position}</td>
                        <td className={styles.cell}>{r.target ? '—' : r.partners}</td>
                      </tr>
                    ))}
                    {!shown.length && (
                      <tr>
                        <td className={styles.cell} colSpan={5}>
                          Nenhuma referência.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </DialogContent>
          <DialogActions>
            <Button disabled={!chosen} onClick={() => jump(chosen)}>
              Saltar
            </Button>
            <Button appearance="primary" onClick={onClose}>
              Fechar
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
