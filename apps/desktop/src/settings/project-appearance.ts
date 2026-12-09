/** Página Aparência do projeto das opções (4.8). */

export interface ProjectAppearance {
  /** Saltos (pontes) onde duas linhas se cruzam sem junção. */
  lineJumps: boolean;
  /** Vários atributos numa linha de texto ligado, separados por `separator`. */
  multiAttributes: boolean;
  separator: string;
  /** Portas digitais numeradas a partir de 1 (padrão: 0). */
  digitalFromOne: boolean;
  /** Portas digitais e analógicas do módulo de E/S numeradas a partir de 1. */
  ioModuleFromOne: boolean;
}

export const defaultProjectAppearance = (): ProjectAppearance => ({ lineJumps: false, multiAttributes: false, separator: ';', digitalFromOne: false, ioModuleFromOne: false });
