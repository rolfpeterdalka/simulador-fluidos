/**
 * Registro de comandos: a faixa de opções, a barra de acesso rápido, os
 * menus e os atalhos usam todos o mesmo comando pelo id. Um comando novo é
 * registrado uma vez (pasta `commands/`) e entra na faixa pelo id em
 * `ribbon/layout.ts`.
 */
import type { FluentIcon } from '@fluentui/react-icons';
import type { App } from './app.ts';

/** Categoria; as de edição ficam desabilitadas durante a simulação (4.2). */
export type CommandKind = 'file' | 'edit' | 'view' | 'simulation' | 'help';

/** Como o comando foi escolhido: com Shift, os modos de desenho ficam ligados (5.11). */
export interface RunContext {
  shift: boolean;
}

/** Opção de uma lista de escolha da faixa. */
export interface Choice {
  value: string;
  label: string;
  /** Amostra de cor (CSS) ao lado do nome. */
  swatch?: string;
}

export interface Command {
  id: string;
  label: string;
  kind: CommandKind;
  /** "Ctrl+S", "F9", "Shift+A", "Del" ou uma letra ("R": só na área de desenho, 4.2). */
  shortcut?: string;
  icon?: FluentIcon;
  enabled?: (app: App) => boolean;
  /** Comandos de estado (liga e desliga). */
  checked?: (app: App) => boolean;
  /** Lista de escolha (atributos de traço, 5.11): a faixa mostra um menu; `run` não é chamado. */
  choices?: {
    options: (app: App) => readonly Choice[];
    value: (app: App) => string;
    choose: (app: App, value: string) => void;
  };
  run: (app: App, ctx: RunContext) => void;
}

export class CommandRegistry {
  readonly #commands = new Map<string, Command>();
  /** Atalhos mudados pelo perfil (4.2): comando → atalho ("" tira). */
  #overrides: Readonly<Record<string, string>> = {};

  setOverrides(map: Readonly<Record<string, string>>): void {
    this.#overrides = map;
  }

  /** Atalho que vale para o comando: o do perfil ou o de fábrica. */
  shortcut(c: Command): string | undefined {
    const o = this.#overrides[c.id];
    return o === undefined ? c.shortcut : o || undefined;
  }

  register(...commands: Command[]): void {
    for (const c of commands) this.#commands.set(c.id, c);
  }

  get(id: string): Command | undefined {
    return this.#commands.get(id);
  }

  all(): Command[] {
    return [...this.#commands.values()];
  }

  byShortcut(shortcut: string): Command | undefined {
    return this.all().find((c) => this.shortcut(c) === shortcut);
  }
}

const KEY_NAMES: Record<string, string> = { Delete: 'Del', Escape: 'Esc', ' ': 'Space' };

/** Atalho de um evento de teclado no formato dos comandos ("Ctrl+Shift+P"). */
export function shortcutOf(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>): string | undefined {
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return undefined;
  const key = KEY_NAMES[e.key] ?? (e.key.length === 1 ? e.key.toUpperCase() : e.key);
  const mods = [e.ctrlKey || e.metaKey ? 'Ctrl' : '', e.shiftKey ? 'Shift' : '', e.altKey ? 'Alt' : ''].filter(Boolean);
  return [...mods, key].join('+');
}

/**
 * Atalhos sem Ctrl e sem tecla de função (letras, Del, Home, End, setas)
 * só valem com o foco na área de desenho e fora de campos de texto (4.2).
 */
export function drawingOnly(shortcut: string): boolean {
  return !shortcut.startsWith('Ctrl+') && !/(^|\+)F\d+$/.test(shortcut);
}

/** Atalhos que um campo de texto em edição trata sozinho. */
export function textFieldOwns(shortcut: string): boolean {
  return /^Ctrl\+(Shift\+)?[ACVXZY]$/.test(shortcut) || drawingOnly(shortcut);
}
