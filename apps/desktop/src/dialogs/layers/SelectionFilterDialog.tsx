/**
 * Filtro de seleção (5.10): os tipos de objeto marcados. "Antes de
 * selecionar" fica ligado (clique, retângulo e Selecionar tudo só pegam
 * esses tipos); "depois de selecionar" restringe a seleção atual, sem
 * acrescentar nada.
 */
import { Button, Checkbox, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Radio, RadioGroup } from '@fluentui/react-components';
import { SELECT_KINDS, type SelectKind } from '@sf/editor';
import { type FormEvent, useState } from 'react';
import type { App } from '../../app/app.ts';

export function SelectionFilterDialog({ app, onClose }: { app: App; onClose: () => void }) {
  const saved = app.display.state.selectionFilter;
  const [types, setTypes] = useState<Record<SelectKind, boolean>>(() => ({ ...saved.types }));
  const [when, setWhen] = useState<'before' | 'after'>(saved.on || !app.editor?.state.selection.size ? 'before' : 'after');
  const chosen = new Set((Object.keys(types) as SelectKind[]).filter((k) => types[k]));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (when === 'before') app.display.update({ selectionFilter: { on: true, types } });
    else {
      app.editor?.filterSelection(chosen);
      app.display.update({ selectionFilter: { on: false, types } });
    }
    onClose();
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 420, maxWidth: '95vw' }}>
        <form onSubmit={submit}>
          <DialogBody>
            <DialogTitle>Filtro de seleção</DialogTitle>
            <DialogContent>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {SELECT_KINDS.map((k) => (
                  <Checkbox key={k.kind} label={k.label} checked={types[k.kind]} onChange={(_, d) => setTypes((old) => ({ ...old, [k.kind]: d.checked === true }))} />
                ))}
                <div style={{ display: 'flex', gap: 8, margin: '4px 0 8px' }}>
                  <Button size="small" onClick={() => setTypes(Object.fromEntries(SELECT_KINDS.map((k) => [k.kind, true])) as Record<SelectKind, boolean>)}>
                    Todos
                  </Button>
                  <Button size="small" onClick={() => setTypes(Object.fromEntries(SELECT_KINDS.map((k) => [k.kind, false])) as Record<SelectKind, boolean>)}>
                    Nenhum
                  </Button>
                </div>
                <RadioGroup value={when} onChange={(_, d) => setWhen(d.value as 'before' | 'after')}>
                  <Radio value="before" label="Antes de selecionar (vale para clique, retângulo e Selecionar tudo)" />
                  <Radio value="after" label="Depois de selecionar (restringe a seleção atual)" disabled={!app.editor?.state.selection.size} />
                </RadioGroup>
              </div>
            </DialogContent>
            <DialogActions>
              <Button type="submit" appearance="primary" disabled={!chosen.size}>
                OK
              </Button>
              {saved.on && (
                <Button
                  onClick={() => {
                    app.display.update({ selectionFilter: { on: false, types } });
                    onClose();
                  }}
                >
                  Desligar filtro
                </Button>
              )}
              <Button onClick={onClose}>Cancelar</Button>
            </DialogActions>
          </DialogBody>
        </form>
      </DialogSurface>
    </Dialog>
  );
}
