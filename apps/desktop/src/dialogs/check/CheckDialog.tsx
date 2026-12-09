/**
 * Verificar desenho (5.14, F6): as mensagens da página ativa, agrupadas
 * pela verificação. Ao fechar, os objetos envolvidos ficam selecionados:
 * os da mensagem escolhida ou, sem escolha, os de todas. Duplo clique numa
 * mensagem fecha e seleciona os objetos dela. Antes de simular (8.2), só os
 * avisos relevantes para a física, com Continuar e Cancelar.
 */
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, makeStyles, MessageBar, MessageBarBody, tokens } from '@fluentui/react-components';
import { CHECK_INFO, type CheckCode, type CheckMessage, type PageEditor, type DisplayUnits, type CheckContext } from '@sf/editor';
import { useMemo, useState } from 'react';
import { useFormStyles } from '../component/fields.tsx';

const useStyles = makeStyles({
  surface: { width: '640px', maxWidth: '95vw' },
  list: {
    maxHeight: '360px',
    overflowY: 'auto',
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusMedium,
    marginBottom: tokens.spacingVerticalS,
  },
  head: {
    padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalS}`,
    fontWeight: tokens.fontWeightSemibold,
    backgroundColor: tokens.colorNeutralBackground3,
  },
  row: {
    display: 'block',
    width: '100%',
    boxSizing: 'border-box',
    whiteSpace: 'normal',
    overflowWrap: 'anywhere',
    textAlign: 'left',
    border: 'none',
    background: 'none',
    font: 'inherit',
    color: 'inherit',
    cursor: 'pointer',
    padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalL}`,
    ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover },
  },
  chosen: { backgroundColor: tokens.colorNeutralBackground1Selected },
});

interface Props {
  editor: PageEditor;
  /** Origens dos rótulos (tabela do núcleo), para a nº 20. */
  signalOut?: (classId: string, connector: string) => boolean;
  /** Verificação antes de simular: Continuar inicia, Cancelar fica na edição. */
  onContinue?: () => void;
  /** Mensagens ligadas nas opções (4.8, Avisos); ausente, todas. */
  enabled?: ReadonlySet<CheckCode>;
  /** Unidades de exibição (4.9) dos valores nas mensagens. */
  units?: DisplayUnits;
  /** Páginas do projeto: verificações do projeto inteiro (referências, bornes, cabos). */
  project?: CheckContext['project'];
  onClose: () => void;
}

export function CheckDialog({ editor, signalOut, onContinue, enabled, units, project, onClose }: Props) {
  const styles = useStyles();
  const form = useFormStyles();
  const before = onContinue !== undefined;
  const messages = useMemo(() => editor.check({ ...(before ? { physicalOnly: true } : {}), ...(signalOut ? { signalOut } : {}), ...(enabled ? { enabled } : {}), ...(units ? { units } : {}), ...(project ? { project } : {}) }), [editor, before, signalOut, enabled, units, project]);
  const groups = useMemo(() => {
    const by = new Map<string, { label: string; items: { m: CheckMessage; i: number }[] }>();
    messages.forEach((m, i) => {
      const info = CHECK_INFO.get(m.code);
      const g = by.get(m.code) ?? { label: info ? `${info.number}. ${info.label}` : m.code, items: [] };
      g.items.push({ m, i });
      by.set(m.code, g);
    });
    return [...by.values()];
  }, [messages]);
  const [chosen, setChosen] = useState<number>();

  const close = (pick = chosen) => {
    const m = pick === undefined ? undefined : messages[pick];
    editor.selectObjects(m ? m.objects : messages.flatMap((x) => x.objects));
    onClose();
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && close()}>
      <DialogSurface className={styles.surface}>
        <DialogBody>
          <DialogTitle>{before ? 'Avisos antes de simular' : 'Verificar desenho'}</DialogTitle>
          <DialogContent>
            {messages.length === 0 ? (
              <MessageBar intent="success">
                <MessageBarBody>Nenhum problema encontrado.</MessageBarBody>
              </MessageBar>
            ) : (
              <>
                <div className={styles.list} role="list" aria-label="Mensagens">
                  {groups.map((g) => (
                    <div key={g.label} role="listitem">
                      <div className={styles.head}>
                        {g.label} ({g.items.length})
                      </div>
                      {g.items.map(({ m, i }) => (
                        <button
                          key={i}
                          type="button"
                          aria-pressed={chosen === i}
                          className={chosen === i ? `${styles.row} ${styles.chosen}` : styles.row}
                          onClick={() => setChosen(chosen === i ? undefined : i)}
                          onDoubleClick={() => close(i)}
                        >
                          {m.text}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
                <span className={form.note}>
                  {messages.length} {messages.length > 1 ? 'mensagens' : 'mensagem'}. Ao fechar, ficam selecionados os objetos da mensagem escolhida ou, sem escolha, os de
                  todas.
                </span>
              </>
            )}
          </DialogContent>
          <DialogActions>
            {onContinue ? (
              <>
                <Button
                  appearance="primary"
                  onClick={() => {
                    onClose();
                    onContinue();
                  }}
                >
                  Continuar
                </Button>
                <Button onClick={() => close()}>Cancelar</Button>
              </>
            ) : (
              <Button appearance="primary" onClick={() => close()}>
                Fechar
              </Button>
            )}
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
