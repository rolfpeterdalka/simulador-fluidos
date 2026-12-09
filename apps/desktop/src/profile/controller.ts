/**
 * Perfis gravados e o perfil ativo (7.2, D150), o modo de configuração e
 * "mostrar todas as configurações" (7.1). Os perfis ficam no armazenamento
 * do usuário (a "pasta pessoal"); abrir um arquivo de perfil copia ele para
 * lá. Na primeira partida entram os perfis prontos.
 */
import { allEntries } from '@sf/catalog';
import { Store } from '../app/store.ts';
import { builtInProfiles, type Profile, type ProfileCategory, readProfile } from './profile.ts';

const STORAGE_KEY = 'sfd.profiles.v1';

interface Saved {
  profiles: Profile[];
  active: string;
}

export interface ProfileBackend {
  load(): unknown;
  save(data: Saved): void;
}

export function localProfiles(): ProfileBackend {
  const storage = typeof localStorage === 'undefined' ? undefined : localStorage;
  return {
    load: () => {
      try {
        const raw = storage?.getItem(STORAGE_KEY);
        return raw ? (JSON.parse(raw) as unknown) : undefined;
      } catch {
        return undefined;
      }
    },
    save: (data) => {
      try {
        storage?.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch {
        // Sem espaço: os perfis valem até fechar.
      }
    },
  };
}

const seeds = (): Profile[] => builtInProfiles(allEntries().map((e) => ({ id: e.id, profiles: e.profiles })));

export class ProfileController {
  readonly list: Store<readonly Profile[]>;
  readonly active: Store<Profile>;
  /** Modo de configuração (7.1): aparece o que está oculto, com as caixas de visibilidade. */
  readonly configMode = new Store(false);
  /** Mostrar todas as configurações: o oculto aparece até desligar (se o perfil deixa). */
  readonly showAll = new Store(false);
  readonly #backend: ProfileBackend;

  constructor(backend: ProfileBackend = localProfiles()) {
    this.#backend = backend;
    const raw = backend.load() as Partial<Saved> | undefined;
    const read = (Array.isArray(raw?.profiles) ? raw.profiles : []).map(readProfile).filter((p): p is Profile => p !== undefined);
    const profiles = read.length ? read : seeds();
    this.list = new Store<readonly Profile[]>(profiles);
    const first = profiles.find((p) => p.id === raw?.active) ?? profiles.find((p) => p.id === 'padrao') ?? (profiles[0] as Profile);
    this.active = new Store(first);
    if (!read.length) this.#persist();
  }

  get value(): Profile {
    return this.active.state;
  }

  #persist(): void {
    this.#backend.save({ profiles: [...this.list.state], active: this.active.state.id });
  }

  /** Grava (cria ou troca) um perfil; se for o ativo, a interface muda junto. */
  save(p: Profile): void {
    const list = this.list.state;
    this.list.set(list.some((x) => x.id === p.id) ? list.map((x) => (x.id === p.id ? p : x)) : [...list, p]);
    if (p.id === this.active.state.id) this.active.set(p);
    this.#persist();
  }

  remove(id: string): boolean {
    if (id === this.active.state.id || this.list.state.length < 2) return false;
    this.list.set(this.list.state.filter((p) => p.id !== id));
    this.#persist();
    return true;
  }

  /** Troca de perfil (a interface recarrega pelo `active`). A senha já foi conferida por quem chama. */
  switchTo(id: string): boolean {
    const next = this.list.state.find((p) => p.id === id);
    if (!next || next.id === this.active.state.id) return false;
    this.configMode.set(false);
    this.showAll.set(false);
    this.active.set(next);
    this.#persist();
    return true;
  }

  /** Volta aos perfis prontos (Restaurar configurações padrão). */
  resetAll(): void {
    const profiles = seeds();
    this.list.set(profiles);
    this.active.set(profiles.find((p) => p.id === 'padrao') ?? (profiles[0] as Profile));
    this.configMode.set(false);
    this.showAll.set(false);
    this.#persist();
  }

  uniqueId(base: string): string {
    const stem = base.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'perfil';
    let id = stem;
    for (let n = 2; this.list.state.some((p) => p.id === id); n++) id = `${stem}-${n}`;
    return id;
  }

  uniqueTitle(base: string): string {
    let t = base;
    for (let n = 2; this.list.state.some((p) => p.title === t); n++) t = `${base} (${n})`;
    return t;
  }

  /** O oculto da categoria aparece: modo de configuração, ou "mostrar todas" se o perfil deixa. */
  revealed(c: ProfileCategory): boolean {
    return this.configMode.state || (this.showAll.state && this.value.categories[c].showAll);
  }

  /** A categoria vale (salva no perfil); senão, tudo visível. */
  #applies(c: ProfileCategory): boolean {
    return this.value.categories[c].saved && !this.revealed(c);
  }

  /** Biblioteca padrão: item (classe) e pasta (`pasta:caminho`). */
  libraryHidden(key: string): boolean {
    return this.value.categories.library.saved && this.value.library.hidden.includes(key);
  }

  libraryVisible(classId: string, folders: readonly string[]): boolean {
    if (!this.#applies('library')) return true;
    const lib = this.value.library;
    if (lib.only && !lib.only.includes(classId)) return false;
    return !lib.hidden.includes(classId) && !folders.some((f) => lib.hidden.includes(`pasta:${f}`));
  }

  paramVisible(classId: string, ident: string): boolean {
    return !this.#applies('dialogs') || !(this.value.dialogs.params[classId] ?? []).includes(ident);
  }

  tabVisible(classId: string, tab: string): boolean {
    if (!this.#applies('dialogs')) return true;
    const t = this.value.dialogs.tabs;
    return !(t[classId] ?? []).includes(tab) && !(t['*'] ?? []).includes(tab);
  }

  propertyTabVisible(key: string): boolean {
    return !this.#applies('dialogs') || !this.value.dialogs.pageTabs.includes(key);
  }

  optionVisible(page: string): boolean {
    return !this.#applies('options') || !this.value.options.hidden.includes(page);
  }

  exerciseVisible(path: string): boolean {
    return !this.#applies('exercises') || !this.value.exercises.hidden.some((h) => path === h || path.startsWith(`${h}/`));
  }

  /** Liga ou desliga uma chave numa lista do perfil ativo (modo de configuração). */
  toggle(change: (p: Profile) => Profile): void {
    this.save(change(this.value));
  }
}

/** Uma chave a mais ou a menos numa lista. */
export function flip(list: readonly string[], key: string, hide: boolean): string[] {
  const rest = list.filter((k) => k !== key);
  return hide ? [...rest, key] : rest;
}
