import type { Domain } from './types.ts';

/**
 * Contexto de fluido de uma classe, usado para interpretar unidades ambíguas
 * como "l/min" (vazão mássica normal na pneumática, volumétrica na hidráulica).
 */
export function fluidContextOf(domains: readonly Domain[]): 'pneumatic' | 'hydraulic' | 'none' {
  const pneu = domains.includes('pneumatic');
  const hyd = domains.includes('hydraulic');
  if (pneu && !hyd) return 'pneumatic';
  if (hyd) return 'hydraulic';
  return 'none';
}
