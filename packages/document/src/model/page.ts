/** Página nova com as propriedades padrão de 19.2. */
import { newFileId } from './ids.ts';
import { defaultPageProperties } from './properties.ts';
import type { CircuitPage } from './types.ts';

/** Camada 0: quadro de desenho, não editável; camada 1: padrão dos objetos (19.2). */
export const FRAME_LAYER = '0';
export const DEFAULT_LAYER = '1';

export function createPage(pageNumber = '1'): CircuitPage {
  return {
    fileId: newFileId(),
    rootExtra: [],
    properties: defaultPageProperties(pageNumber),
    symbols: [],
    failureConfigurations: [],
    layers: [
      { ident: FRAME_LAYER, name: 'Quadro de desenho', editable: false, extra: [] },
      { ident: DEFAULT_LAYER, name: 'Padrão', editable: true, extra: [] },
    ],
    objects: [],
    sectionExtra: {},
    extraSections: [],
    origin: 'own',
  };
}
