/**
 * Valores de grandezas (8.7): uma linha por grandeza com o modo (nenhum,
 * individual ou todos), a unidade, se mostra a unidade e as casas decimais.
 * A tecla de cada grandeza alterna o modo sem abrir o diálogo.
 */
import {
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  makeStyles,
  Select,
  SpinButton,
  tokens,
} from '@fluentui/react-components';
import { QUANTITIES, type QuantityKey, type QuantityMode, type QuantitySetting, type QuantitySettings } from '@sf/editor';
import { useState } from 'react';
import type { App } from '../../app/app.ts';
import { unitsFromQuantities } from '../../settings/units.ts';
import { useFormStyles } from '../component/fields.tsx';

export const MODE_LABEL: Record<QuantityMode, string> = { none: 'Nenhum', individual: 'Individual', all: 'Todos' };

const useStyles = makeStyles({
  table: { width: '100%', borderCollapse: 'collapse', marginBottom: tokens.spacingVerticalS },
  head: { textAlign: 'left', fontWeight: tokens.fontWeightSemibold, padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalS}` },
  cell: { padding: `2px ${tokens.spacingHorizontalS}` },
  key: { color: tokens.colorNeutralForeground3, textAlign: 'center' },
});

export function QuantitiesDialog({ app, onClose }: { app: App; onClose: () => void }) {
  const styles = useStyles();
  const form = useFormStyles();
  const [draft, setDraft] = useState<QuantitySettings>(app.display.state.quantities);
  const set = (key: QuantityKey, patch: Partial<QuantitySetting>) => setDraft({ ...draft, [key]: { ...draft[key], ...patch } });

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 680, maxWidth: '95vw' }}>
        <DialogBody>
          <DialogTitle>Valores de grandezas</DialogTitle>
          <DialogContent>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th className={styles.head}>Grandeza</th>
                  <th className={styles.head}>Exibir</th>
                  <th className={styles.head}>Unidade</th>
                  <th className={styles.head}>Mostrar unidade</th>
                  <th className={styles.head}>Casas decimais</th>
                  <th className={styles.head}>Tecla</th>
                </tr>
              </thead>
              <tbody>
                {QUANTITIES.map((q) => {
                  const s = draft[q.key];
                  const digital = q.key === 'digital';
                  return (
                    <tr key={q.key}>
                      <td className={styles.cell}>{q.label}</td>
                      <td className={styles.cell}>
                        <Select size="small" aria-label={`${q.label}: exibir`} value={s.mode} onChange={(_, d) => set(q.key, { mode: d.value as QuantityMode })}>
                          {(Object.keys(MODE_LABEL) as QuantityMode[]).map((m) => (
                            <option key={m} value={m}>
                              {MODE_LABEL[m]}
                            </option>
                          ))}
                        </Select>
                      </td>
                      <td className={styles.cell}>
                        {digital ? (
                          '—'
                        ) : (
                          <Select size="small" aria-label={`${q.label}: unidade`} value={s.unit} onChange={(_, d) => set(q.key, { unit: d.value })}>
                            {q.units.map((u) => (
                              <option key={u} value={u}>
                                {u}
                              </option>
                            ))}
                          </Select>
                        )}
                      </td>
                      <td className={styles.cell}>
                        <Checkbox aria-label={`${q.label}: mostrar unidade`} checked={s.showUnit} disabled={digital} onChange={(_, d) => set(q.key, { showUnit: d.checked === true })} />
                      </td>
                      <td className={styles.cell}>
                        <SpinButton
                          size="small"
                          aria-label={`${q.label}: casas decimais`}
                          min={0}
                          max={6}
                          value={s.decimals}
                          disabled={digital}
                          style={{ width: 72 }}
                          onChange={(_, d) => {
                            const n = d.value ?? Number(d.displayValue);
                            if (Number.isFinite(n)) set(q.key, { decimals: Math.max(0, Math.min(6, Math.round(n))) });
                          }}
                        />
                      </td>
                      <td className={`${styles.cell} ${styles.key}`}>{q.shortcut}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <span className={form.note}>
              Individual: só nos conectores marcados no diálogo do conector. Vazões e correntes são positivas entrando no componente; pressões são relativas.
            </span>
          </DialogContent>
          <DialogActions>
            <Button
              appearance="primary"
              onClick={() => {
                const synced = unitsFromQuantities(app.display.state.units, app.display.state.quantities, draft);
                app.display.update(synced);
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
