/**
 * Tabela de traduções do projeto (D145): cada chave "~Nome" com o texto
 * exibido no lugar dela nos textos, descrições e atributos. "Chaves usadas"
 * acrescenta as chaves das páginas ainda sem tradução (verificação 18).
 */
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Input, makeStyles, tokens } from '@fluentui/react-components';
import { DeleteRegular } from '@fluentui/react-icons';
import { type PageEditor, type Translation } from '@sf/editor';
import { useState } from 'react';
import type { App } from '../../app/app.ts';
import { useFormStyles } from '../component/fields.tsx';

const useStyles = makeStyles({
  wrap: { maxHeight: '50vh', overflowY: 'auto', border: `1px solid ${tokens.colorNeutralStroke2}` },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: tokens.fontSizeBase200 },
  head: { position: 'sticky', top: 0, zIndex: 1, background: tokens.colorNeutralBackground3, textAlign: 'left', padding: '4px 6px' },
  cell: { padding: '2px 6px', borderTop: `1px solid ${tokens.colorNeutralStroke3}` },
});

interface Props {
  app: App;
  editor: PageEditor;
  onClose: () => void;
}

export function TranslationsDialog({ app, editor, onClose }: Props) {
  const styles = useStyles();
  const form = useFormStyles();
  const inProject = app.project.pageOf(editor) !== undefined;
  const [rows, setRows] = useState<Translation[]>(() => app.project.translations());
  const patch = (i: number, p: Partial<Translation>) => setRows(rows.map((r, k) => (k === i ? { ...r, ...p } : r)));
  const used = () => {
    const known = new Set(rows.map((r) => r.key));
    const keys = new Set<string>();
    for (const e of app.references.editorsOf(editor))
      for (const m of e.check({ enabled: new Set(['missing-translation']) })) {
        const key = /(~\S+)/.exec(m.text)?.[1];
        if (key && !known.has(key)) keys.add(key);
      }
    setRows([...rows, ...[...keys].sort().map((key) => ({ key, text: key.slice(1) }))]);
  };
  const save = () => {
    const seen = new Set<string>();
    const list = rows
      .map((r) => ({ key: r.key.trim().startsWith('~') ? r.key.trim() : `~${r.key.trim()}`, text: r.text }))
      .filter((r) => r.key.length > 1 && !seen.has(r.key) && seen.add(r.key));
    app.project.setTranslations(list);
    onClose();
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 640, maxWidth: '96vw' }}>
        <DialogBody>
          <DialogTitle>Tabela de traduções</DialogTitle>
          <DialogContent>
            <div className={form.form}>
              <span className={form.note}>{inProject ? 'Textos, descrições e atributos que começam com "~" são chaves: a página mostra o texto daqui e o arquivo guarda a chave. Sem tradução, aparece a chave sem o "~".' : 'A tabela de traduções fica no projeto: abra a página num projeto para editá-la.'}</span>
              <div className={styles.wrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      {['Chave', 'Texto', ''].map((h) => (
                        <th key={h} className={styles.head}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={i}>
                        <td className={styles.cell}>
                          <Input size="small" value={r.key} disabled={!inProject} onChange={(_, d) => patch(i, { key: d.value })} />
                        </td>
                        <td className={styles.cell} style={{ width: '60%' }}>
                          <Input size="small" style={{ width: '100%' }} value={r.text} disabled={!inProject} onChange={(_, d) => patch(i, { text: d.value })} />
                        </td>
                        <td className={styles.cell}>
                          <Button size="small" appearance="subtle" icon={<DeleteRegular />} aria-label="Excluir" disabled={!inProject} onClick={() => setRows(rows.filter((_, k) => k !== i))} />
                        </td>
                      </tr>
                    ))}
                    {!rows.length && (
                      <tr>
                        <td className={styles.cell} colSpan={3}>
                          Nenhuma tradução.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className={form.row}>
                <Button size="small" disabled={!inProject} onClick={() => setRows([...rows, { key: '~', text: '' }])}>
                  Nova
                </Button>
                <Button size="small" disabled={!inProject} onClick={used}>
                  Chaves usadas sem tradução
                </Button>
              </div>
            </div>
          </DialogContent>
          <DialogActions>
            <Button appearance="primary" disabled={!inProject} onClick={save}>
              OK
            </Button>
            <Button onClick={onClose}>Cancelar</Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
