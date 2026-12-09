/**
 * Diálogos de perfil (7.2): criar ou editar (nome do arquivo, título único,
 * categorias salvas e "mostrar todas as configurações" por categoria, senha,
 * impedir troca), a lista de perfis e a escolha da inicialização automática.
 */
import { Button, Checkbox, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, Input, makeStyles, tokens } from '@fluentui/react-components';
import { useState } from 'react';
import type { App } from '../../app/app.ts';
import { useStore } from '../../app/store.ts';
import { editProfile, exportProfile, importProfile, requestProfile } from '../../profile/actions.ts';
import { hashPassword, type Profile, PROFILE_CATEGORIES, PROFILE_EXTENSION } from '../../profile/profile.ts';
import { useFormStyles } from '../component/fields.tsx';

const useStyles = makeStyles({
  table: { borderCollapse: 'collapse', fontSize: tokens.fontSizeBase300 },
  cell: { padding: '2px 8px', borderTop: `1px solid ${tokens.colorNeutralStroke3}` },
  list: { border: `1px solid ${tokens.colorNeutralStroke2}`, maxHeight: '320px', overflowY: 'auto', minWidth: '320px' },
  item: { padding: '4px 8px', cursor: 'pointer', ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover } },
  chosen: { backgroundColor: tokens.colorNeutralBackground1Selected },
});

interface EditProps {
  app: App;
  mode: 'new' | 'edit';
  id?: string;
  onClose: () => void;
}

export function ProfileDialog({ app, mode, id, onClose }: EditProps) {
  const styles = useStyles();
  const form = useFormStyles();
  const profiles = app.profiles;
  const source = (id ? profiles.list.state.find((p) => p.id === id) : undefined) ?? profiles.value;
  const [p, setP] = useState<Profile>(() => (mode === 'new' ? { ...structuredClone(source), id: profiles.uniqueId('meu-perfil'), title: profiles.uniqueTitle('Meu perfil'), lockSwitch: false } : structuredClone(source)));
  const [pass, setPass] = useState({ a: '', b: '', remove: false });
  const [use, setUse] = useState(true);
  const others = profiles.list.state.filter((x) => x.id !== (mode === 'edit' ? source.id : ''));
  const idError = mode === 'new' && (!/^[\w.-]{1,60}$/.test(p.id) ? 'Use letras, números, ponto, hífen ou sublinhado.' : others.some((x) => x.id === p.id) ? 'Já existe um perfil com este nome de arquivo.' : undefined);
  const titleError = !p.title.trim() ? 'Digite um título.' : others.some((x) => x.title === p.title.trim()) ? 'O título precisa ser único.' : undefined;
  const passError = pass.a !== pass.b ? 'As senhas não conferem.' : undefined;

  const save = async () => {
    if (idError || titleError || passError) return;
    let next: Profile = { ...p, title: p.title.trim() };
    if (pass.remove) delete next.password;
    else if (pass.a) next = { ...next, password: await hashPassword(pass.a) };
    // As opções vão com o perfil quando a categoria é salva (7.2).
    if (next.categories.options.saved && (mode === 'new' || next.id === profiles.value.id)) next = { ...next, options: { ...next.options, values: app.settings.value } };
    profiles.save(next);
    if (mode === 'new' && use) profiles.switchTo(next.id);
    onClose();
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 560, maxWidth: '95vw' }}>
        <DialogBody>
          <DialogTitle>{mode === 'new' ? 'Novo perfil' : `Editar perfil "${source.title}"`}</DialogTitle>
          <DialogContent>
            <div className={form.form}>
              <div className={form.row}>
                <Field label={`Nome do arquivo (${PROFILE_EXTENSION})`} {...(idError ? { validationMessage: idError } : {})}>
                  <Input value={p.id} disabled={mode === 'edit'} onChange={(_, d) => setP({ ...p, id: d.value })} />
                </Field>
                <Field label="Título" {...(titleError ? { validationMessage: titleError } : {})}>
                  <Input value={p.title} onChange={(_, d) => setP({ ...p, title: d.value })} />
                </Field>
              </div>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th className={styles.cell}>Categoria</th>
                    <th className={styles.cell}>Salva no perfil</th>
                    <th className={styles.cell}>Pode mostrar todas</th>
                  </tr>
                </thead>
                <tbody>
                  {PROFILE_CATEGORIES.map((c) => (
                    <tr key={c.id}>
                      <td className={styles.cell}>{c.label}</td>
                      <td className={styles.cell}>
                        <Checkbox aria-label={`${c.label}: salva`} checked={p.categories[c.id].saved} onChange={(_, d) => setP({ ...p, categories: { ...p.categories, [c.id]: { ...p.categories[c.id], saved: d.checked === true } } })} />
                      </td>
                      <td className={styles.cell}>
                        <Checkbox aria-label={`${c.label}: mostrar todas`} checked={p.categories[c.id].showAll} disabled={!p.categories[c.id].saved} onChange={(_, d) => setP({ ...p, categories: { ...p.categories, [c.id]: { ...p.categories[c.id], showAll: d.checked === true } } })} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className={form.row}>
                <Field label={p.password ? 'Nova senha (vazia mantém a atual)' : 'Senha para sair ou editar (opcional)'} {...(passError ? { validationMessage: passError } : {})}>
                  <Input type="password" value={pass.a} disabled={pass.remove} onChange={(_, d) => setPass({ ...pass, a: d.value })} />
                </Field>
                <Field label="Confirmar senha">
                  <Input type="password" value={pass.b} disabled={pass.remove} onChange={(_, d) => setPass({ ...pass, b: d.value })} />
                </Field>
              </div>
              {p.password && <Checkbox label="Remover a senha" checked={pass.remove} onChange={(_, d) => setPass({ ...pass, remove: d.checked === true })} />}
              <Checkbox label="Impedir a troca de perfil" checked={p.lockSwitch} onChange={(_, d) => setP({ ...p, lockSwitch: d.checked === true })} />
              {mode === 'new' && <Checkbox label="Usar este perfil agora" checked={use} onChange={(_, d) => setUse(d.checked === true)} />}
              <span className={form.note}>O perfil novo começa com a faixa, a biblioteca, os diálogos e as opções do perfil atual. Ajuste-os depois no modo de configuração e em Personalizar faixa de opções.</span>
            </div>
          </DialogContent>
          <DialogActions>
            <Button appearance="primary" disabled={!!(idError || titleError || passError)} onClick={() => void save()}>
              OK
            </Button>
            <Button onClick={onClose}>Cancelar</Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}

/** Lista de perfis: usar, editar, excluir, abrir e gravar arquivos. */
export function ProfilesDialog({ app, only, onClose }: { app: App; only?: readonly string[]; onClose: () => void }) {
  const styles = useStyles();
  const form = useFormStyles();
  const all = useStore(app.profiles.list);
  const active = useStore(app.profiles.active);
  const list = only ? all.filter((p) => only.includes(p.id)) : all;
  const [chosen, setChosen] = useState(active.id);
  const pick = list.find((p) => p.id === chosen);
  const use = () => {
    onClose();
    if (only) app.profiles.switchTo(chosen);
    else requestProfile(app, chosen);
  };
  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 560, maxWidth: '95vw' }}>
        <DialogBody>
          <DialogTitle>{only ? 'Escolher o perfil' : 'Perfis'}</DialogTitle>
          <DialogContent>
            <div className={form.row} style={{ alignItems: 'flex-start' }}>
              <div className={styles.list} role="listbox" aria-label="Perfis">
                {list.map((p) => (
                  <div key={p.id} role="option" aria-selected={p.id === chosen} className={`${styles.item} ${p.id === chosen ? styles.chosen : ''}`} onClick={() => setChosen(p.id)} onDoubleClick={use}>
                    {p.title}
                    {p.id === active.id ? ' (ativo)' : ''}
                    {p.password ? ' 🔒' : ''}
                  </div>
                ))}
              </div>
              {!only && (
                <div className={form.form}>
                  <Button onClick={() => app.dialog.set({ kind: 'profile', mode: 'new' })}>Novo…</Button>
                  <Button disabled={!pick} onClick={() => editProfile(app, chosen)}>
                    Editar…
                  </Button>
                  <Button disabled={!pick || chosen === active.id} onClick={() => app.profiles.remove(chosen)}>
                    Excluir
                  </Button>
                  <Button onClick={() => void importProfile(app)}>Abrir arquivo…</Button>
                  <Button disabled={!pick} onClick={() => void exportProfile(app, chosen)}>
                    Salvar em arquivo…
                  </Button>
                </div>
              )}
            </div>
          </DialogContent>
          <DialogActions>
            <Button appearance="primary" disabled={!pick} onClick={use}>
              Usar
            </Button>
            {!only && <Button onClick={onClose}>Fechar</Button>}
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
