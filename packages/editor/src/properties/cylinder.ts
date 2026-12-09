/**
 * Editor de cilindro (5.7, 15.13): tipo (simples ou dupla ação), mola de
 * retorno, amortecimento (ajustável ou não), ímã, haste (de um lado,
 * passante ou sem haste, com carro por fenda ou acoplamento magnético) e
 * posição do êmbolo no desenho em passos de 25 %. A estrutura vai nos
 * parâmetros booleanos da classe (D47); o que é só de desenho, em
 * `editor-config` (D91).
 */
import { getClass } from '@sf/catalog';
import type { ComponentObject } from '@sf/document';
import type { CylinderDrawing } from '@sf/symbols';
import { editorConfigOf } from '../editor-config.ts';

const CYLINDER = /^(Pneu|Hyd)\.Actuator\.CYL_CONF$/;
export const isConfigurableCylinder = (classId: string | undefined): boolean => classId !== undefined && CYLINDER.test(classId);

/** Parâmetros que o editor de cilindro cuida e que saem da aba Parâmetros. */
export const CYLINDER_PARAMS: ReadonlySet<string> = new Set(['connector_left', 'connector_right', 'rod_left', 'rod_right', 'spring_left', 'spring_right', 'damping_left', 'damping_right']);

export type Action = 'double' | 'single';
export type Side = 'none' | 'left' | 'right';
export type Rod = 'right' | 'left' | 'through' | 'none';
/** Ligação do carro ao êmbolo num cilindro sem haste. */
export type Coupling = 'carriage' | 'magnetic';
export type Damping = 'none' | 'left' | 'right' | 'both';

export interface CylinderSetup {
  action: Action;
  /** Mola de retorno; na simples ação, o lado da mola define o lado da via. */
  spring: Side;
  rod: Rod;
  /** Só vale sem haste. */
  coupling: Coupling;
  damping: Damping;
  adjustable: boolean;
  magnet: boolean;
  /** Posição do êmbolo no desenho: 0, 0,25, 0,5, 0,75 ou 1. */
  drawn: number;
}

export const DRAWN_STEPS = [0, 0.25, 0.5, 0.75, 1];

function flag(o: ComponentObject, ident: string): boolean {
  const raw = o.parameters.find((p) => p.ident === ident)?.value ?? (o.objectRef ? getClass(o.objectRef)?.parameters.find((p) => p.ident === ident)?.default : undefined);
  return (raw ?? '').toLowerCase() === 'true' || raw === '1';
}

function number(o: ComponentObject, ident: string): number | undefined {
  const raw = o.consts.find((c) => c.ident === ident)?.value ?? o.parameters.find((p) => p.ident === ident)?.value ?? (o.objectRef ? getClass(o.objectRef)?.parameters.find((p) => p.ident === ident)?.default : undefined);
  const n = raw === undefined ? NaN : Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

const nearestStep = (v: number) => DRAWN_STEPS.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a), 0);

export function readCylinder(o: ComponentObject): CylinderSetup {
  const left = flag(o, 'connector_left');
  const right = flag(o, 'connector_right');
  const sl = flag(o, 'spring_left');
  const sr = flag(o, 'spring_right');
  const rl = flag(o, 'rod_left');
  const rr = flag(o, 'rod_right');
  const dl = flag(o, 'damping_left');
  const dr = flag(o, 'damping_right');
  const look = (editorConfigOf(o) ?? {}) as CylinderDrawing;
  const xMax = number(o, 'xMax') ?? 0;
  const start = xMax > 0 ? (number(o, 'xStart') ?? 0) / xMax : 0;
  return {
    action: left && right ? 'double' : 'single',
    spring: sl ? 'left' : sr ? 'right' : 'none',
    rod: rl && rr ? 'through' : rr ? 'right' : rl ? 'left' : 'none',
    coupling: look.rodless === 'magnetic' ? 'magnetic' : 'carriage',
    damping: dl && dr ? 'both' : dl ? 'left' : dr ? 'right' : 'none',
    adjustable: !!look.adjustable,
    magnet: !!look.magnet,
    drawn: typeof look.drawn === 'number' ? nearestStep(look.drawn) : nearestStep(Math.min(1, Math.max(0, start))),
  };
}

/** Simples ação precisa de mola, que fica do lado oposto à via. */
export function cylinderIssue(s: CylinderSetup): string | undefined {
  return s.action === 'single' && s.spring === 'none' ? 'Cilindro de simples ação precisa de mola de retorno.' : undefined;
}

/** Parâmetros booleanos e a configuração de desenho da montagem escolhida. */
export function cylinderWrite(s: CylinderSetup): { params: Map<string, { value: string }>; config: CylinderDrawing } {
  const b = (v: boolean) => ({ value: v ? 'true' : 'false' });
  const single = s.action === 'single';
  const params = new Map<string, { value: string }>([
    ['connector_left', b(!single || s.spring === 'right')],
    ['connector_right', b(!single || s.spring === 'left')],
    ['spring_left', b(s.spring === 'left')],
    ['spring_right', b(s.spring === 'right')],
    ['rod_left', b(s.rod === 'through' || s.rod === 'left')],
    ['rod_right', b(s.rod === 'through' || s.rod === 'right')],
    ['damping_left', b(s.damping === 'left' || s.damping === 'both')],
    ['damping_right', b(s.damping === 'right' || s.damping === 'both')],
  ]);
  const config: CylinderDrawing = {
    drawn: s.drawn,
    ...(s.magnet ? { magnet: true } : {}),
    ...(s.adjustable && s.damping !== 'none' ? { adjustable: true } : {}),
    ...(s.rod === 'none' && s.coupling === 'magnetic' ? { rodless: 'magnetic' as const } : {}),
  };
  return { params, config };
}
