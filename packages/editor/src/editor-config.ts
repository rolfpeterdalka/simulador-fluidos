/** Configuração dos editores de 5.7 (válvula, cilindro) gravada no componente (D91). */
import type { ComponentObject } from '@sf/document';

/** Parâmetro que guarda o JSON da configuração; fica fora da aba Parâmetros. */
export const EDITOR_CONFIG = 'editor-config';

/** A configuração lida do componente; ausente ou inválida, undefined (o símbolo usa a inicial). */
export function editorConfigOf(o: ComponentObject): unknown {
  const raw = o.parameters.find((p) => p.ident === EDITOR_CONFIG)?.value;
  if (!raw) return undefined;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return undefined;
  }
}
