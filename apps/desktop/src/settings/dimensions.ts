/** Página Cotas das opções (4.8): o que as cotas novas recebem (5.13). */
import { DEFAULT_DIMENSIONS, type DimensionDefaults } from '@sf/editor';

export type DimensionSettings = DimensionDefaults;

export const defaultDimensions = (): DimensionSettings => ({ ...DEFAULT_DIMENSIONS });
