/**
 * Estado observável pela interface. A lógica fica fora do React; os
 * componentes leem com `useStore` (que usa useSyncExternalStore).
 */
import { useSyncExternalStore } from 'react';

export class Store<T> {
  #state: T;
  readonly #listeners = new Set<() => void>();

  constructor(initial: T) {
    this.#state = initial;
  }

  get state(): T {
    return this.#state;
  }

  set(next: T | ((s: T) => T)): void {
    const value = typeof next === 'function' ? (next as (s: T) => T)(this.#state) : next;
    if (Object.is(value, this.#state)) return;
    this.#state = value;
    for (const l of this.#listeners) l();
  }

  /** Atualiza campos de um estado em forma de objeto. */
  update(patch: Partial<T>): void {
    this.set({ ...this.#state, ...patch });
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };
}

/** Lê o estado (ou uma parte estável dele) e redesenha quando muda. */
export function useStore<T, S = T>(store: Store<T>, select?: (s: T) => S): S {
  return useSyncExternalStore(store.subscribe, () => (select ? select(store.state) : (store.state as unknown as S)));
}
