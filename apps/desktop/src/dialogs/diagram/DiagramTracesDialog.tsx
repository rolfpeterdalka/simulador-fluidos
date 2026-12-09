/**
 * Escolha das grandezas de um componente no diagrama de estados (9.3):
 * aberta ao soltar o componente sobre o diagrama, e reaberta ao soltá-lo
 * de novo. Cada grandeza marcada vira uma curva com a cor dela; as
 * desmarcadas saem do diagrama.
 */
import { Button, Checkbox, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, makeStyles, tokens } from '@fluentui/react-components';
import { diagramOutputs, nextTraceColor, objectName, type PageEditor, traceColor } from '@sf/editor';
import { type FormEvent, useState } from 'react';
import { useFormStyles } from '../component/fields.tsx';

const useStyles = makeStyles({
  list: { display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center', columnGap: tokens.spacingHorizontalM },
  color: { width: '32px', height: '24px', padding: 0, border: 'none', background: 'none' },
});

interface Row {
  output: string;
  label: string;
  on: boolean;
  color: string;
}

interface Props {
  editor: PageEditor;
  diagram: string;
  component: string;
  onClose: () => void;
}

export function DiagramTracesDialog({ editor, diagram, component, onClose }: Props) {
  const form = useFormStyles();
  const styles = useStyles();
  const d = editor.diagramItem(diagram)?.object;
  const c = editor.state.scene.components.get(component)?.object;
  const [rows, setRows] = useState<Row[]>(() => {
    if (!d || !c) return [];
    // As grandezas novas ganham cores que as outras curvas não usam.
    const others = { ...d, traces: d.traces.filter((t) => t.object !== component) };
    const taken: string[] = [];
    return diagramOutputs(c.objectRef).map((o) => {
      const t = d.traces.find((x) => x.object === component && x.output === o.output);
      const color = t ? traceColor(d, t) : nextTraceColor(others, taken);
      taken.push(color);
      return { output: o.output, label: o.unit ? `${o.label} [${o.unit}]` : o.label, on: t !== undefined, color };
    });
  });
  if (!d || !c) return null;

  const set = (i: number, patch: Partial<Row>) => setRows(rows.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    editor.setDiagramTraces(
      diagram,
      component,
      rows.filter((r) => r.on).map((r) => ({ object: component, output: r.output, color: r.color })),
    );
    onClose();
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, x) => !x.open && onClose()}>
      <DialogSurface style={{ width: 420, maxWidth: '95vw' }}>
        <form onSubmit={submit}>
          <DialogBody>
            <DialogTitle>Grandezas de {objectName(c, component)}</DialogTitle>
            <DialogContent>
              <div className={form.form}>
                {rows.length === 0 ? (
                  <span className={form.note}>Este componente não tem grandezas para o diagrama de estados.</span>
                ) : (
                  <div className={styles.list}>
                    {rows.map((r, i) => (
                      <div key={r.output} style={{ display: 'contents' }}>
                        <Checkbox label={r.label} checked={r.on} onChange={(_, x) => set(i, { on: x.checked === true })} />
                        <input type="color" className={styles.color} aria-label={`Cor de ${r.label}`} value={r.color} onChange={(e) => set(i, { color: e.target.value, on: true })} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </DialogContent>
            <DialogActions>
              <Button type="submit" appearance="primary" disabled={rows.length === 0}>
                OK
              </Button>
              <Button onClick={onClose}>Cancelar</Button>
            </DialogActions>
          </DialogBody>
        </form>
      </DialogSurface>
    </Dialog>
  );
}
