/**
 * O que se insere a partir das bibliotecas (4.3): uma classe nova da
 * biblioteca padrão, ou cópias dos objetos de um símbolo de biblioteca do
 * usuário (componentes, grupos, linhas e textos, como na área de
 * transferência).
 */
import type { CircuitObject } from '@sf/document';

export type InsertSource = { classId: string } | { objects: readonly CircuitObject[] };

/** Aceita o identificador da classe, como antes das bibliotecas do usuário. */
export function insertSourceOf(src: string | InsertSource): InsertSource {
  return typeof src === 'string' ? { classId: src } : src;
}
