/**
 * Imagem de contatos de uma bobina (6.6): a lista dos contatos de mesmo
 * rótulo no projeto, com o caminho de corrente de cada um e o salto até ele.
 * Na impressão a imagem sai como qualquer texto; numa camada oculta, não sai.
 */
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, makeStyles, tokens } from '@fluentui/react-components';
import type { PageEditor } from '@sf/editor';
import { useMemo } from 'react';
import type { App } from '../../app/app.ts';
import { useFormStyles } from '../component/fields.tsx';

const useStyles = makeStyles({
  wrap: { maxHeight: '40vh', overflowY: 'auto', border: `1px solid ${tokens.colorNeutralStroke2}` },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: tokens.fontSizeBase200 },
  head: { position: 'sticky', top: 0, background: tokens.colorNeutralBackground3, textAlign: 'left', padding: '4px 6px' },
  cell: { padding: '2px 6px', borderTop: `1px solid ${tokens.colorNeutralStroke3}` },
});

const KIND: Record<string, string> = { NA: 'NA', NF: 'NF', CO: 'Comutador' };

interface Props {
  app: App;
  editor: PageEditor;
  coil: string;
  onClose: () => void;
}

export function ContactImageDialog({ app, editor, coil, onClose }: Props) {
  const styles = useStyles();
  const form = useFormStyles();
  const rows = useMemo(() => app.references.contactRows(editor, coil), [app, editor, coil]);
  const item = editor.itemOf(coil);
  const name = (item?.kind === 'component' && item.object.dki?.designation?.value) || coil;

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 560, maxWidth: '95vw' }}>
        <DialogBody>
          <DialogTitle>{`Imagem de contatos de ${name}`}</DialogTitle>
          <DialogContent>
            <div className={form.form}>
              <div className={styles.wrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      {['Tipo', 'Contato', 'Números', 'Página', 'Caminho', ''].map((h) => (
                        <th key={h} className={styles.head}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={`${r.page}:${r.ident}`}>
                        <td className={styles.cell}>{KIND[r.kind]}</td>
                        <td className={styles.cell}>{r.designation || r.ident}</td>
                        <td className={styles.cell}>{r.numbers}</td>
                        <td className={styles.cell}>{r.pageNumber}</td>
                        <td className={styles.cell}>{r.position}</td>
                        <td className={styles.cell}>
                          <Button
                            size="small"
                            appearance="subtle"
                            onClick={() => {
                              onClose();
                              app.references.jump(editor, r.page, r.ident);
                            }}
                          >
                            Saltar
                          </Button>
                        </td>
                      </tr>
                    ))}
                    {!rows.length && (
                      <tr>
                        <td className={styles.cell} colSpan={6}>
                          Nenhum contato com o rótulo desta bobina.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <span className={form.note}>A imagem é um texto ligado à bobina: mova, alinhe ou mude a fonte como texto. Shift+I liga e desliga. Para não imprimir, ponha-a numa camada oculta.</span>
            </div>
          </DialogContent>
          <DialogActions>
            <Button appearance="primary" onClick={onClose}>
              Fechar
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
