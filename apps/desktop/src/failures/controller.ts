/**
 * Falhas no aplicativo (11.2, 11.3): a configuração escolhida em cada página
 * (lista da faixa), a senha do gerenciamento e a abertura dos diálogos. A
 * senha não fica no arquivo: só o resumo SHA-256 dela com um prefixo fixo.
 */
import { allowsIntact, type FailureConfiguration, failureConfiguration, failureSettingsOf, initialFailureChoice } from '@sf/document';
import type { PageEditor } from '@sf/editor';
import { Store } from '../app/store.ts';
import type { DialogRequest } from '../dialogs/dialogs.ts';

/** Resumo da senha do gerenciamento, em hexadecimal. */
export async function passwordHash(password: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`sf-falhas:${password}`));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export class FailureController {
  /** Escolha de cada página ('' = sem falhas); sem escolha, a inicial (11.2). */
  readonly choices = new Store<ReadonlyMap<PageEditor, string>>(new Map());
  readonly #dialog: Store<DialogRequest | undefined>;

  constructor(dialog: Store<DialogRequest | undefined>) {
    this.#dialog = dialog;
  }

  /** Título escolhido ('' = sem falhas), válido para a página como ela está agora. */
  choice(editor: PageEditor): string {
    const page = editor.state.page;
    const chosen = this.choices.state.get(editor);
    if (chosen === '' && allowsIntact(page)) return '';
    if (chosen && failureConfiguration(page, chosen)) return chosen;
    return initialFailureChoice(page);
  }

  choose(editor: PageEditor, title: string): void {
    this.choices.set(new Map(this.choices.state).set(editor, title));
  }

  /** Configuração usada ao iniciar a simulação da página (11.3). */
  active(editor: PageEditor): FailureConfiguration | undefined {
    return failureConfiguration(editor.state.page, this.choice(editor));
  }

  /** Página fechada. */
  forget(editor: PageEditor): void {
    if (!this.choices.state.has(editor)) return;
    const next = new Map(this.choices.state);
    next.delete(editor);
    this.choices.set(next);
  }

  /** Gerenciar falhas (11.2): com senha gravada, ela é pedida antes. */
  manage(editor: PageEditor): void {
    const hash = failureSettingsOf(editor.state.page).passwordHash;
    const open = () => this.#dialog.set({ kind: 'failures', editor });
    if (!hash) return open();
    this.#dialog.set({ kind: 'password', title: 'Gerenciar falhas', check: async (password) => (await passwordHash(password)) === hash, onOk: open });
  }
}
