/**
 * Nomes do formato próprio (19.1): raízes XML e extensões.
 *
 * O nome do produto ainda é provisório ("sfd"). Para renomear, mude só este
 * arquivo: leitores e gravadores usam estas constantes.
 */
export const FORMAT = {
  /** Geração do formato, gravada no atributo `format` da raiz. */
  generation: 1,
  creator: 'simulador-fluidos',
  version: '0.1.0.0',
  roots: {
    page: 'sfd-circuit',
    project: 'sfd-project',
    projectTemplate: 'sfd-project-template',
    library: 'sfd-library',
    /** Quadro de desenho (6.2): uma página com o quadro nas propriedades e os objetos extras. */
    frame: 'sfd-frame',
  },
  extensions: {
    page: '.sfdc',
    project: '.sfdp',
    projectTemplate: '.sfdt',
    library: '.sfdl',
    frame: '.sfdq',
  },
} as const;

/** Comentário gravado no início de cada página (ignorado na leitura). */
export const COORDINATE_COMMENT = 'Coordenadas em unidades de 0,25 mm; 1 M = 6 unidades = 1,5 mm';

/**
 * Raízes do programa de referência: nome de família seguido do número de
 * geração (19.1). O nome da família não é conhecido (mascarado), então
 * aceitamos qualquer nome terminado em dígitos e conferimos a estrutura.
 */
export function looksLikeReferenceRoot(name: string): boolean {
  return /^[A-Za-z][\w.-]*\d$/.test(name);
}
