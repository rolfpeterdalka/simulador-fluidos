/**
 * Ações de perfil que pedem senha ou mostram mensagens (7.2): trocar,
 * editar, entrar no modo de configuração, abrir e gravar arquivos de
 * perfil, perfis de inicialização automática.
 */
import type { App } from '../app/app.ts';
import { desktopApi } from '../desktop/api.ts';
import { openAnyFile, saveAnyFile } from '../files/any.ts';
import { hashPassword, type Profile, PROFILE_EXTENSION, profileFromFile, profileToFile } from './profile.ts';

const FILTER = { name: 'Perfil do usuário', extension: PROFILE_EXTENSION };

function tell(app: App, title: string, message: string): void {
  app.dialog.set({ kind: 'confirm', title, message, yes: 'OK' });
}

/** Pede a senha do perfil, se ele tiver uma, e segue. */
export function withPassword(app: App, p: Profile, title: string, then: () => void): void {
  if (!p.password) {
    then();
    return;
  }
  app.dialog.set({
    kind: 'prompt',
    title,
    label: `Senha do perfil "${p.title}"`,
    value: '',
    password: true,
    onOk: (text) => {
      void hashPassword(text).then((h) => (h === p.password ? then() : tell(app, title, 'Senha incorreta.')));
    },
  });
}

/** Troca de perfil pela lista ou pela barra de acesso rápido. */
export function requestProfile(app: App, id: string): void {
  const cur = app.profiles.value;
  if (id === cur.id) return;
  if (cur.lockSwitch) {
    tell(app, 'Trocar de perfil', `O perfil "${cur.title}" não permite trocar de perfil. Só Restaurar configurações padrão volta aos perfis de fábrica.`);
    return;
  }
  withPassword(app, cur, 'Sair do perfil', () => app.profiles.switchTo(id));
}

/** Modo de configuração (7.1): entrar pede a senha de edição do perfil. */
export function toggleConfigMode(app: App): void {
  const p = app.profiles;
  if (p.configMode.state) p.configMode.set(false);
  else withPassword(app, p.value, 'Modo de configuração', () => p.configMode.set(true));
}

export function editProfile(app: App, id = app.profiles.value.id): void {
  const p = app.profiles.list.state.find((x) => x.id === id);
  if (p) withPassword(app, p, 'Editar perfil', () => app.dialog.set({ kind: 'profile', mode: 'edit', id: p.id }));
}

/** Grava o perfil num arquivo, com as opções atuais se a categoria for salva. */
export async function exportProfile(app: App, id = app.profiles.value.id): Promise<void> {
  const p = app.profiles.list.state.find((x) => x.id === id);
  if (!p) return;
  const full = p.categories.options.saved && p.id === app.profiles.value.id ? { ...p, options: { ...p.options, values: app.settings.value } } : p;
  await saveAnyFile(profileToFile(full), `${p.id}${PROFILE_EXTENSION}`, FILTER);
}

/** Abre um arquivo de perfil: ele é copiado para os perfis do usuário. */
export async function importProfile(app: App): Promise<void> {
  const f = await openAnyFile(FILTER);
  if (!f) return;
  const p = profileFromFile(f.bytes);
  if (!p) {
    tell(app, 'Abrir perfil', `${f.name} não é um arquivo de perfil.`);
    return;
  }
  const exists = app.profiles.list.state.find((x) => x.id === p.id);
  const id = exists ? app.profiles.uniqueId(p.id) : p.id;
  const title = app.profiles.list.state.some((x) => x.title === p.title && x.id !== id) ? app.profiles.uniqueTitle(p.title) : p.title;
  app.profiles.save({ ...p, id, title });
  tell(app, 'Abrir perfil', `Perfil "${title}" copiado para os seus perfis.`);
}

/**
 * Inicialização automática (7.2): com um perfil na pasta `autostart`, ele
 * entra ao iniciar; com vários, o usuário escolhe. Os perfis de lá
 * substituem os de mesmo nome de arquivo.
 */
export async function autostartProfiles(app: App): Promise<void> {
  const files = (await desktopApi()?.autostartProfiles()) ?? [];
  const found = files.map((f) => profileFromFile(f.bytes)).filter((p): p is Profile => p !== undefined);
  if (!found.length) return;
  for (const p of found) app.profiles.save(p);
  if (found.length === 1) app.profiles.switchTo((found[0] as Profile).id);
  else app.dialog.set({ kind: 'profile-choice', ids: found.map((p) => p.id) });
}
