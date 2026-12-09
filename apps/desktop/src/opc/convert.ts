/**
 * Conversões do OPC UA (13.2, D162), usadas pela interface e pelo processo
 * principal. As variáveis do simulador são Double, Int32 ou Boolean; as do
 * outro programa, também Float, inteiros de outros tamanhos e Byte.
 */

export type SimType = 'Double' | 'Int32' | 'Boolean';

/** Tipos aceitos do outro lado; o resto é lido como número quando der. */
export const EXTERNAL_TYPES = ['Double', 'Float', 'Int64', 'Int32', 'Int16', 'SByte', 'UInt64', 'UInt32', 'UInt16', 'Byte', 'Boolean'] as const;
export type ExternalType = (typeof EXTERNAL_TYPES)[number];

const RANGES: Partial<Record<ExternalType, [number, number]>> = {
  Int64: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  Int32: [-2147483648, 2147483647],
  Int16: [-32768, 32767],
  SByte: [-128, 127],
  UInt64: [0, Number.MAX_SAFE_INTEGER],
  UInt32: [0, 4294967295],
  UInt16: [0, 65535],
  Byte: [0, 255],
};

/** Número de um valor lido: booleano dá 1 ou 0; Int64 em dois pedaços (alto, baixo) também. */
export function toNumber(v: unknown): number | undefined {
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (typeof v === 'bigint') return Number(v);
  if (Array.isArray(v) && v.length === 2 && typeof v[0] === 'number' && typeof v[1] === 'number') return v[0] * 4294967296 + v[1];
  return undefined;
}

/** `valor_destino = fator · valor_origem + deslocamento` (13.2). */
export const scaled = (value: number, factor: number, offset: number): number => factor * value + offset;

/** Número para booleano: |x| ≥ 1 é verdadeiro (13.2). */
export const toBoolean = (x: number): boolean => Math.abs(x) >= 1;

/** O número no tipo de destino: inteiros arredondados e limitados à faixa do tipo. */
export function toType(x: number, type: ExternalType | SimType): number | boolean {
  if (type === 'Boolean') return toBoolean(x);
  if (type === 'Double' || type === 'Float') return Number.isFinite(x) ? x : 0;
  const [lo, hi] = RANGES[type] ?? [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER];
  const n = Number.isFinite(x) ? Math.round(x) : 0;
  return Math.max(lo, Math.min(hi, n));
}

/** Tipo do simulador de um parâmetro do catálogo; texto não entra no OPC UA. */
export function simTypeOf(catalogType: string): SimType | undefined {
  if (catalogType === 'Real') return 'Double';
  if (catalogType === 'Boolean') return 'Boolean';
  if (catalogType === 'String') return undefined;
  // Integer e enumerações.
  return 'Int32';
}
