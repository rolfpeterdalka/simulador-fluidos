/**
 * Gerenciar falhas (11.2): lista das configurações da página (nova, editar,
 * excluir) e as opções da seção: mostrar a lista na faixa, proibir alteração
 * do circuito, permitir simulação sem falhas, configuração padrão ao abrir e
 * senha do gerenciamento. Tudo vale no OK, numa entrada só de desfazer.
 */
import { Button, Checkbox, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, Input, makeStyles, Select, tokens } from '@fluentui/react-components';
import { AddRegular, DeleteRegular, EditRegular } from '@fluentui/react-icons';
import { emptyConfiguration, type FailureConfiguration, type FailureSettings, failureSettingsOf, uniqueTitle } from '@sf/document';
import type { PageEditor } from '@sf/editor';
import { type FormEvent, useState } from 'react';
import { passwordHash } from '../../failures/controller.ts';
import { useFormStyles } from '../component/fields.tsx';
import { ConfigurationDialog } from './ConfigurationDialog.tsx';

const useStyles = makeStyles({
  surface: { width: '640px', maxWidth: '95vw' },
  columns: { display: 'grid', gridTemplateColumns: '1fr auto', gap: tokens.spacingHorizontalM, alignItems: 'start' },
  list: {
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusMedium,
    height: '180px',
    overflowY: 'auto',
    padding: tokens.spacingVerticalXXS,
  },
  item: { padding: `${tokens.spacingVerticalXXS} ${tokens.spacingHorizontalS}`, cursor: 'default', borderRadius: tokens.borderRadiusSmall, userSelect: 'none' },
  selected: { backgroundColor: tokens.colorNeutralBackground1Selected },
  buttons: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS },
});

interface Props {
  editor: PageEditor;
  onClose: () => void;
}

/** Opções sem os valores padrão: o arquivo só grava o que foi ligado. */
function cleanSettings(s: FailureSettings): FailureSettings | undefined {
  const out: FailureSettings = {
    ...(s.locked ? { locked: true } : {}),
    ...(s.allowIntact ? { allowIntact: true } : {}),
    ...(s.defaultConfiguration ? { defaultConfiguration: s.defaultConfiguration } : {}),
    ...(s.passwordHash ? { passwordHash: s.passwordHash } : {}),
    ...(s.showList === false ? { showList: false } : {}),
  };
  return Object.keys(out).length ? out : undefined;
}

export function FailuresDialog({ editor, onClose }: Props) {
  const styles = useStyles();
  const form = useFormStyles();
  const page = editor.state.page;
  const [configs, setConfigs] = useState<FailureConfiguration[]>(() => page.failureConfigurations.map((f) => structuredClone(f)));
  const [settings, setSettings] = useState<FailureSettings>(() => ({ ...failureSettingsOf(page) }));
  const [selected, setSelected] = useState(0);
  /** Configuração aberta no diálogo dela; índice −1 é uma nova. */
  const [editing, setEditing] = useState<{ config: FailureConfiguration; index: number }>();
  const [password, setPassword] = useState({ first: '', second: '' });
  const [passwordError, setPasswordError] = useState<string>();
  const set = (p: Partial<FailureSettings>) => setSettings((s) => ({ ...s, ...p }));
  const current = configs[selected];

  const save = (config: FailureConfiguration) => {
    if (!editing) return;
    const old = editing.index >= 0 ? configs[editing.index] : undefined;
    const next = editing.index >= 0 ? configs.map((c, i) => (i === editing.index ? config : c)) : [...configs, config];
    setConfigs(next);
    setSelected(editing.index >= 0 ? editing.index : next.length - 1);
    // A configuração padrão acompanha a troca de título.
    if (old && settings.defaultConfiguration === old.title) set({ defaultConfiguration: config.title });
    setEditing(undefined);
  };

  const remove = () => {
    if (!current) return;
    setConfigs(configs.filter((_, i) => i !== selected));
    setSelected(Math.max(0, selected - 1));
    if (settings.defaultConfiguration === current.title) set({ defaultConfiguration: undefined });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    let hash = settings.passwordHash;
    if (password.first || password.second) {
      if (password.first !== password.second) {
        setPasswordError('As senhas não coincidem.');
        return;
      }
      hash = await passwordHash(password.first);
    }
    const final = cleanSettings({ ...settings, passwordHash: hash });
    editor.applyFailures('Configurações de falha', (p) => {
      p.failureConfigurations = configs;
      if (final) p.failureSettings = final;
      else delete p.failureSettings;
    });
    onClose();
  };

  return (
    <>
      <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
        <DialogSurface className={styles.surface}>
          <form onSubmit={(e) => void submit(e)}>
            <DialogBody>
              <DialogTitle>Gerenciar falhas</DialogTitle>
              <DialogContent>
                <div className={form.form}>
                  <Field label="Configurações de falha">
                    <div className={styles.columns}>
                      <div className={styles.list} role="listbox" aria-label="Configurações de falha">
                        {configs.map((c, i) => (
                          <div
                            key={`${i}:${c.title}`}
                            role="option"
                            aria-selected={i === selected}
                            className={`${styles.item} ${i === selected ? styles.selected : ''}`}
                            onClick={() => setSelected(i)}
                            onDoubleClick={() => setEditing({ config: structuredClone(c), index: i })}
                          >
                            {c.title}
                          </div>
                        ))}
                      </div>
                      <div className={styles.buttons}>
                        <Button icon={<AddRegular />} onClick={() => setEditing({ config: emptyConfiguration(uniqueTitle(configs, 'Configuração')), index: -1 })}>
                          Nova
                        </Button>
                        <Button icon={<EditRegular />} disabled={!current} onClick={() => current && setEditing({ config: structuredClone(current), index: selected })}>
                          Editar
                        </Button>
                        <Button icon={<DeleteRegular />} disabled={!current} onClick={remove}>
                          Excluir
                        </Button>
                      </div>
                    </div>
                  </Field>
                  <Checkbox label="Mostrar a lista na faixa de opções" checked={settings.showList !== false} onChange={(_, d) => set({ showList: !!d.checked })} />
                  <Checkbox label="Proibir alteração do circuito (vale ao reabrir o arquivo)" checked={!!settings.locked} onChange={(_, d) => set({ locked: !!d.checked })} />
                  <Checkbox label='Permitir simulação sem falhas (entrada "-" na lista)' checked={!!settings.allowIntact} onChange={(_, d) => set({ allowIntact: !!d.checked })} />
                  <Field label="Configuração ao abrir">
                    <Select value={settings.defaultConfiguration ?? ''} onChange={(_, d) => set({ defaultConfiguration: d.value || undefined })}>
                      <option value="">(automática)</option>
                      {configs.map((c) => (
                        <option key={c.title} value={c.title}>
                          {c.title}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field
                    label={settings.passwordHash ? 'Trocar a senha do gerenciamento' : 'Senha do gerenciamento'}
                    hint={settings.passwordHash ? 'Há senha definida; deixe em branco para mantê-la.' : 'Sem senha, qualquer um abre este diálogo.'}
                    validationState={passwordError ? 'error' : 'none'}
                    validationMessage={passwordError}
                  >
                    <div className={form.row}>
                      <Input type="password" placeholder="Nova senha" value={password.first} onChange={(_, d) => (setPassword({ ...password, first: d.value }), setPasswordError(undefined))} />
                      <Input type="password" placeholder="Repetir" value={password.second} onChange={(_, d) => (setPassword({ ...password, second: d.value }), setPasswordError(undefined))} />
                      {settings.passwordHash && <Button onClick={() => set({ passwordHash: undefined })}>Remover senha</Button>}
                    </div>
                  </Field>
                </div>
              </DialogContent>
              <DialogActions>
                <Button type="submit" appearance="primary">
                  OK
                </Button>
                <Button onClick={onClose}>Cancelar</Button>
              </DialogActions>
            </DialogBody>
          </form>
        </DialogSurface>
      </Dialog>
      {editing && (
        <ConfigurationDialog
          editor={editor}
          config={editing.config}
          taken={configs.filter((_, i) => i !== editing.index).map((c) => c.title)}
          onSave={save}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  );
}
