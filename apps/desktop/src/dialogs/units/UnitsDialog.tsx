/**
 * Unidades de exibição (4.9): uma linha por grandeza com a unidade dos
 * diálogos, dos valores (8.7) e dos instrumentos; "Do Anexo A" deixa cada
 * parâmetro na unidade de tela do catálogo. Conjuntos prontos no topo.
 */
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, makeStyles, Select, tokens } from '@fluentui/react-components';
import { useState } from 'react';
import type { App } from '../../app/app.ts';
import { matchSystem, quantitiesWithUnits, systemUnits, type UnitChoices, UNIT_ROWS, UNIT_SYSTEMS, unitOptions } from '../../settings/units.ts';
import { useFormStyles } from '../component/fields.tsx';

const ANNEX = '';

const useStyles = makeStyles({
  table: { width: '100%', borderCollapse: 'collapse', marginTop: tokens.spacingVerticalS },
  head: { textAlign: 'left', fontWeight: tokens.fontWeightSemibold, padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalS}` },
  cell: { padding: `2px ${tokens.spacingHorizontalS}` },
});

/** Nome da unidade como se escreve (m3 → m³, s2 → s²). */
export function unitLabel(unit: string): string {
  return unit.replace(/([a-z])3\b/g, '$1³').replace(/([a-z])2\b/g, '$1²');
}

export function UnitsDialog({ app, onClose }: { app: App; onClose: () => void }) {
  const styles = useStyles();
  const form = useFormStyles();
  const [draft, setDraft] = useState<UnitChoices>(app.display.state.units);
  const system = matchSystem(draft) ?? '';

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ maxWidth: 520 }}>
        <DialogBody>
          <DialogTitle>Unidades de exibição</DialogTitle>
          <DialogContent>
            <Field label="Conjunto">
              <Select value={system} onChange={(_, d) => d.value && setDraft(systemUnits(d.value))}>
                {system === '' && <option value="">Personalizado</option>}
                {UNIT_SYSTEMS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </Field>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th className={styles.head}>Grandeza</th>
                  <th className={styles.head}>Unidade</th>
                </tr>
              </thead>
              <tbody>
                {UNIT_ROWS.map((r) => (
                  <tr key={r.key}>
                    <td className={styles.cell}>{r.label}</td>
                    <td className={styles.cell}>
                      <Select aria-label={r.label} size="small" value={draft[r.key]} onChange={(_, d) => setDraft({ ...draft, [r.key]: d.value })}>
                        <option value={ANNEX}>Do Anexo A</option>
                        {unitOptions(r.key).map((u) => (
                          <option key={u} value={u}>
                            {unitLabel(u)}
                          </option>
                        ))}
                      </Select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <span className={form.note}>
              Vale para os campos dos diálogos, os valores de grandezas e os instrumentos virtuais. Os arquivos guardam sempre a unidade do modelo. A vazão pneumática é na condição normal (3.2).
            </span>
          </DialogContent>
          <DialogActions>
            <Button
              appearance="primary"
              onClick={() => {
                app.display.update({ units: draft, quantities: quantitiesWithUnits(app.display.state.quantities, draft) });
                onClose();
              }}
            >
              OK
            </Button>
            <Button onClick={onClose}>Cancelar</Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
