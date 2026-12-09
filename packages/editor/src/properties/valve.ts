/**
 * Editor de válvula direcional (5.7): até 4 posições, cada uma com um corpo
 * pronto (vias abertas e setas) escolhido numa lista conforme o número de
 * vias; acionamentos por lado; posição inicial e sinal dominante. A
 * configuração é a de D47, gravada em `editor-config` (D91).
 */
import { normalBox, pinCount, portDesignation, valveConfig, type ValveConfigDesc, type ValveSide } from '@sf/symbols';

export type ValveDomain = 'pneumatic' | 'hydraulic';
export type Pair = [string, string];

export const MAX_POSITIONS = 4;

const VALVE = /^(Pneu|Hyd)\.DirectionalValve\.(Two|Three|Four|Five|Six|Seven|Eight)Pins$/;

export const isConfigurableValve = (classId: string | undefined): boolean => classId !== undefined && VALVE.test(classId);
export const valveDomain = (classId: string): ValveDomain => (classId.startsWith('Hyd.') ? 'hydraulic' : 'pneumatic');

export interface Body {
  label: string;
  pairs: Pair[];
}

const p = (a: number, b: number): Pair => [`C${a}`, `C${b}`];

/** Corpos prontos (5.7) por número de vias: caminhos abertos; vias fora deles ficam bloqueadas. */
function patterns(n: number): Pair[][] {
  switch (n) {
    case 2:
      return [[p(1, 2)], []];
    case 3:
      return [[p(1, 2)], [p(2, 3)], [], [p(1, 2), p(2, 3)]];
    case 4:
      return [[p(1, 2), p(4, 3)], [p(1, 4), p(2, 3)], [], [p(2, 3), p(4, 3)], [p(1, 2), p(1, 4)], [p(1, 3)], [p(1, 2)], [p(1, 4)]];
    case 5:
      return [[p(1, 2), p(4, 5)], [p(1, 4), p(2, 3)], [], [p(2, 3), p(4, 5)], [p(1, 2), p(1, 4)], [p(1, 2)], [p(1, 4)]];
    default: {
      const extra = (cross: boolean) => {
        const out: Pair[] = [];
        for (let a = 5; a + 1 <= n; a += 2) out.push(cross ? p(a + 1, a) : p(a, a + 1));
        return out;
      };
      return [[p(1, 2), p(4, 3), ...extra(false)], [p(1, 4), p(2, 3), ...extra(true)], [], [p(2, 3), p(4, 3)]];
    }
  }
}

/** Nome de um corpo pelas designações das vias: "1→2, 4→3", ou "Todas bloqueadas". */
export function bodyLabel(domain: ValveDomain, pairs: readonly Pair[]): string {
  if (!pairs.length) return 'Todas bloqueadas';
  const d = (c: string) => portDesignation(domain, Number(c.slice(1)) - 1);
  return pairs.map(([a, b]) => `${d(a)}→${d(b)}`).join(', ');
}

/** Chave de um corpo para comparar (a ordem dos pares não importa). */
export const bodyKey = (pairs: readonly Pair[]): string =>
  pairs
    .map(([a, b]) => `${a}>${b}`)
    .sort()
    .join(' ');

export function valveBodies(domain: ValveDomain, n: number): Body[] {
  return patterns(n).map((pairs) => ({ label: bodyLabel(domain, pairs), pairs }));
}

export interface Option {
  value: string;
  label: string;
}

/** Acionamento manual: tipo do modelo (pulsante ou com trava) e forma do desenho. */
export const MANUAL_OPTIONS: Option[] = [
  { value: '', label: 'Nenhum' },
  { value: 'button', label: 'Botão' },
  { value: 'lever', label: 'Alavanca' },
  { value: 'pedal', label: 'Pedal' },
  { value: 'detent', label: 'Botão com trava' },
  { value: 'selector', label: 'Seletor (com trava)' },
];

const MANUAL: Record<string, Pick<ValveSide, 'manual' | 'manualStyle'>> = {
  button: { manual: 'push', manualStyle: 'button' },
  lever: { manual: 'push', manualStyle: 'lever' },
  pedal: { manual: 'push', manualStyle: 'pedal' },
  detent: { manual: 'detent', manualStyle: 'button' },
  selector: { manual: 'detent', manualStyle: 'general' },
};

export function manualOf(side: ValveSide): string {
  if (!side.manual) return '';
  const style = side.manualStyle ?? 'button';
  return Object.entries(MANUAL).find(([, m]) => m.manual === side.manual && m.manualStyle === style)?.[0] ?? (side.manual === 'detent' ? 'detent' : 'button');
}

export function withManual(side: ValveSide, value: string): ValveSide {
  const { manual: _m, manualStyle: _s, ...rest } = side;
  return { ...rest, ...(MANUAL[value] ?? {}) };
}

export const MECHANICAL_OPTIONS: Option[] = [
  { value: '', label: 'Nenhum' },
  { value: 'both', label: 'Rolete' },
  { value: 'plunger', label: 'Apalpador' },
  { value: 'forward', label: 'Rolete escamoteável (no avanço)' },
  { value: 'backward', label: 'Rolete escamoteável (no retorno)' },
];

/** Acionamento mecânico: o apalpador é o `both` do modelo com outro desenho. */
export function mechanicalOf(side: ValveSide): string {
  return side.mechanical === 'both' && side.mechanicalStyle === 'plunger' ? 'plunger' : (side.mechanical ?? '');
}

export function withMechanical(side: ValveSide, value: string): ValveSide {
  const { mechanical: _m, mechanicalStyle: _s, ...rest } = side;
  if (value === 'plunger') return { ...rest, mechanical: 'both', mechanicalStyle: 'plunger' };
  return value ? { ...rest, mechanical: value as NonNullable<ValveSide['mechanical']> } : rest;
}

/** Escape do pré-estágio piloto (só com servocomando). */
export const EXHAUST_OPTIONS: Option[] = [
  { value: '', label: 'Nenhum' },
  { value: 'symbol', label: 'Símbolo de escape' },
  { value: 'ducted', label: 'Canalizado (conector extra)' },
];

export const hasServo = (side: ValveSide | undefined): boolean => side?.pilot === 'internal' || side?.pilot === 'external';

/** Pilotagem por lado: servocomando ou mola pneumática (excludentes no modelo, D47). */
export function pilotOptions(domain: ValveDomain, n: number): Option[] {
  const out: Option[] = [
    { value: '', label: 'Nenhuma' },
    { value: 'internal', label: 'Servocomando, piloto interno' },
  ];
  if (n > 2) out.push({ value: 'external', label: 'Servocomando, piloto externo (conector extra)' });
  if (domain === 'pneumatic') {
    out.push({ value: 'airSpringInternal', label: 'Mola pneumática' });
    out.push({ value: 'airSpringExternal', label: 'Mola pneumática, alimentação externa (conector extra)' });
  }
  return out;
}

/** Lado sem campos vazios, como vai para o arquivo. */
function cleanSide(side: ValveSide | undefined): ValveSide | undefined {
  if (!side) return undefined;
  const out: ValveSide = {};
  if (side.solenoid) out.solenoid = true;
  if (side.manual) {
    out.manual = side.manual;
    if (side.manualStyle && side.manualStyle !== 'button') out.manualStyle = side.manualStyle;
  }
  if (side.mechanical) {
    out.mechanical = side.mechanical;
    if (side.mechanical === 'both' && side.mechanicalStyle === 'plunger') out.mechanicalStyle = 'plunger';
  }
  if (side.pneumatic) out.pneumatic = true;
  if (side.spring) out.spring = true;
  if (side.pilot) out.pilot = side.pilot;
  if (side.pilotExhaust && hasServo(side)) out.pilotExhaust = side.pilotExhaust;
  return Object.keys(out).length ? out : undefined;
}

const hasSpring = (cfg: ValveConfigDesc) => !!cfg.left?.spring || !!cfg.right?.spring;

/** Configuração como vai para o arquivo: sem posição inicial quando as molas a definem. */
export function normalizeValve(cfg: ValveConfigDesc): ValveConfigDesc {
  const left = cleanSide(cfg.left);
  const right = cleanSide(cfg.right);
  return {
    boxes: cfg.boxes.map((b) => b.map(([a, c]) => [a, c] as Pair)),
    ...(left ? { left } : {}),
    ...(right ? { right } : {}),
    ...(!hasSpring(cfg) && cfg.posNoInit !== undefined ? { posNoInit: cfg.posNoInit } : {}),
    ...(cfg.dominant ? { dominant: cfg.dominant } : {}),
  };
}

/** Configuração gravada no componente (ou a inicial da classe). */
export function readValve(classId: string, config: unknown): ValveConfigDesc {
  return valveConfig(pinCount(classId), config);
}

/** Posição em repouso (1 = primeira), pela regra do núcleo (D53). */
export const restPosition = (cfg: ValveConfigDesc): number => normalBox(cfg) + 1;

const commands = (s: ValveSide | undefined) => !!s && (!!s.solenoid || !!s.manual || !!s.mechanical || !!s.pneumatic || s.pilot === 'internal' || s.pilot === 'external');

/** Problemas que impedem gravar (`error`) ou merecem aviso. */
export function valveIssues(domain: ValveDomain, n: number, cfg: ValveConfigDesc): { error?: string; warnings: string[] } {
  const warnings: string[] = [];
  let error: string | undefined;
  if (cfg.boxes.length < 2) error = 'Escolha um corpo para pelo menos duas posições.';
  else if (cfg.boxes.length > MAX_POSITIONS) error = `No máximo ${MAX_POSITIONS} posições.`;
  for (const side of [cfg.left, cfg.right]) {
    if (n === 2 && side?.pilot === 'external') error = 'A válvula de 2 vias não aceita piloto externo.';
    if (domain === 'hydraulic' && (side?.pilot === 'airSpringInternal' || side?.pilot === 'airSpringExternal')) error = 'Mola pneumática só existe na pneumática.';
  }
  if (!commands(cfg.left) && !commands(cfg.right)) warnings.push('Sem acionamento: a válvula nunca sai da posição inicial.');
  if (cfg.left?.spring && cfg.right?.spring && cfg.boxes.length === 2) warnings.push('Molas dos dois lados numa válvula de 2 posições: repousa na posição da direita.');
  return { ...(error ? { error } : {}), warnings };
}
