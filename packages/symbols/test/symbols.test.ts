import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { modelClassOf } from '@sf/catalog';
import { type ComponentSpec, loadCore } from '@sf/sim';
import { connectorPoint, drawSymbol, M, standardSymbols, Sym, type SymbolContext, type SymbolDef, WIRED } from '../src/index.ts';

const wasmPath = createRequire(import.meta.url).resolve('@sf/sim/wasm/sf_core.wasm');
const core = await loadCore(readFileSync(wasmPath));
const registry = standardSymbols();

/** Tipo de conector esperado para cada domínio de conector de fluxo do núcleo. */
const PORT_TYPE: Record<string, string> = {
  pneumatic: 'pneumatic',
  hydraulic: 'hydraulic',
  electric: 'electric',
  position: 'mechanical',
  rotational: 'rotational',
};

/** Sinal analógico por rótulo (D125): rótulo elétrico comum ou proporcional. */
const SIGNAL_LABELS = ['electric-label', 'prop-electric-label'];

function names(spec: ComponentSpec): string[] {
  return [...spec.ports.map((p) => p.name), ...spec.signals.map((s) => s.name)].sort();
}

function check(sym: SymbolDef, spec: ComponentSpec, where: string): void {
  expect(sym.connectors.map((c) => c.name).sort(), where).toEqual(names(spec));
  // Tamanho em múltiplos de M: girar e espelhar mantém os conectores na grade.
  expect(sym.width % M === 0 && sym.height % M === 0, `${where}: tamanho ${sym.width} x ${sym.height} fora da grade`).toBe(true);
  for (const p of spec.ports) {
    const c = sym.connectors.find((x) => x.name === p.name);
    if (p.domain === 'signal') expect(SIGNAL_LABELS, `${where}: tipo de ${p.name}`).toContain(c?.type);
    // Codificador de deslocamento: posição lida pelo rótulo da marca da régua (D126).
    else if (p.domain === 'position' && c?.type === 'mechanical-label') expect(c.type).toBe('mechanical-label');
    else expect(c?.type, `${where}: tipo de ${p.name}`).toBe(PORT_TYPE[p.domain]);
  }
  for (const s of spec.signals) {
    const c = sym.connectors.find((x) => x.name === s.name);
    expect(c && !['pneumatic', 'hydraulic'].includes(c.type), `${where}: sinal ${s.name}`).toBe(true);
  }
  for (const c of sym.connectors) {
    if (!WIRED.has(c.type)) continue;
    const at = connectorPoint(sym, c);
    expect(Number.isInteger(at.x / M) && Number.isInteger(at.y / M), `${where}: ${c.name} fora da grade (${at.x}, ${at.y})`).toBe(true);
    expect(at.x >= 0 && at.x <= sym.width && at.y >= 0 && at.y <= sym.height, `${where}: ${c.name} fora do retângulo`).toBe(true);
  }
}

function symbolOf(ctx: SymbolContext): SymbolDef {
  const sym = registry.create(ctx);
  if (!sym) throw new Error(`sem símbolo: ${ctx.classId}`);
  return sym;
}

/**
 * Classes só de modelo de linha (5.5, D100): sem símbolo no catálogo, vão no objeto `<line>`; o fio
 * elétrico só entra como linha ideal com falha (11.1, D107).
 */
const catalogClasses = createRequire(import.meta.url)('../../../catalog/classes.json') as { classes: { id: string; symbols: unknown[] }[] };
const LINE_MODELS = new Set(catalogClasses.classes.filter((c) => /^((Pneu|Hyd)\.Supply\.|ET\.Basic\.Wire$)/.test(c.id) && c.symbols.length === 0).map((c) => c.id));
const classes = core.classes().filter((c) => !c.startsWith('Generic.') && !LINE_MODELS.has(c));

describe('símbolos das classes do núcleo', () => {
  it('toda classe implementada tem símbolo', () => {
    expect(classes.filter((c) => !registry.has(c))).toEqual([]);
  });

  it.each(classes.filter((c) => !c.includes('DirectionalValve.')))('%s: conectores iguais aos do modelo e na grade', (classId) => {
    check(symbolOf({ classId, params: {} }), core.describe({ id: 'X', class: classId }), classId);
  });

  const valveConfigs: [string, unknown][] = [
    ['Pneu.DirectionalValve.FivePins', { boxes: [[['C1', 'C4'], ['C2', 'C3']], [['C1', 'C2'], ['C4', 'C5']]], left: { pneumatic: true }, right: { pneumatic: true } }],
    ['Pneu.DirectionalValve.FivePins', { boxes: [[['C1', 'C4'], ['C2', 'C3']], [], [['C1', 'C2'], ['C4', 'C5']]], left: { solenoid: true, spring: true, manual: 'push' }, right: { solenoid: true, spring: true, pilot: 'external' } }],
    ['Pneu.DirectionalValve.ThreePins', { boxes: [[['C1', 'C2']], [['C2', 'C3']]], left: { mechanical: 'forward', pilot: 'airSpringExternal' }, right: { spring: true } }],
    ['Pneu.DirectionalValve.TwoPins', { boxes: [[['C1', 'C2']], []], left: { manual: 'detent' }, right: { pilot: 'airSpringExternal' } }],
    ['Pneu.DirectionalValve.EightPins', { boxes: [[['C3', 'C4']], [['C3', 'C2'], ['C5', 'C6']]], left: { solenoid: true, pilot: 'internal' }, right: { spring: true } }],
    ['Hyd.DirectionalValve.FourPins', { boxes: [[['C1', 'C4'], ['C2', 'C3']], [], [['C1', 'C2'], ['C4', 'C3']]], left: { pneumatic: true, spring: true }, right: { solenoid: true, pilot: 'external', spring: true } }],
    ['Hyd.DirectionalValve.SevenPins', { boxes: [[['C1', 'C2']], [['C2', 'C7']]], left: { mechanical: 'both' }, right: { spring: true } }],
  ];
  it.each(valveConfigs)('%s com configuração: conectores do modelo', (classId, config) => {
    check(symbolOf({ classId, params: {}, config }), core.describe({ id: 'V', class: classId, config }), `${classId} ${JSON.stringify(config)}`);
  });

  it('válvulas sem configuração usam a inicial, a mesma do núcleo', () => {
    for (const classId of classes.filter((c) => c.includes('.DirectionalValve.'))) {
      const sym = symbolOf({ classId, params: {} });
      const n = sym.connectors.filter((c) => /^C\d$/.test(c.name)).length;
      expect(n, classId).toBeGreaterThanOrEqual(2);
    }
  });

  const cylinders: Record<string, boolean>[] = [
    { connector_left: true, connector_right: false, spring_right: true },
    { connector_left: false, connector_right: true, spring_left: true, rod_left: true, rod_right: false },
    { rod_left: true, rod_right: true, damping_left: true, damping_right: true },
  ];
  it.each(cylinders)('cilindro com %o: conectores do modelo', (flags) => {
    for (const classId of ['Pneu.Actuator.CYL_CONF', 'Hyd.Actuator.CYL_CONF']) {
      const params = Object.fromEntries(Object.entries(flags).map(([k, v]) => [k, String(v)]));
      const coreParams = Object.fromEntries(Object.entries(flags).map(([k, v]) => [k, v ? 1 : 0]));
      check(symbolOf({ classId, params }), core.describe({ id: 'Z', class: classId, params: coreParams }), `${classId} ${JSON.stringify(flags)}`);
    }
  });

  it('os nomes próprios das classes mascaradas chegam ao núcleo e ao símbolo (D129)', () => {
    const require = createRequire(import.meta.url);
    const own = require('../../../catalog/own-ids.json') as { ids: Record<string, string[]> };
    const known = new Set(core.classes());
    for (const name of Object.values(own.ids).flat()) {
      const { classId, variant } = modelClassOf(name);
      expect(known.has(classId), name).toBe(true);
      expect(registry.create({ classId, params: {}, variant }), name).toBeDefined();
    }
    // Bloco de segurança: a variante B é a 3/2, com outro desenho.
    const a = registry.create({ classId: 'Pneu.ValveGroup.ControlBlock_…', params: {} });
    const b = registry.create({ classId: 'Pneu.ValveGroup.ControlBlock_…', params: {}, variant: 1 });
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(b));
    check(b as SymbolDef, core.describe({ id: 'B', class: 'Pneu.ValveGroup.ControlBlock_…', options: { variant: '1' } }), 'ControlBlock variante 1');
  });

  it('símbolos do catálogo sem modelo no núcleo ficam fora do registro', () => {
    const require = createRequire(import.meta.url);
    const catalog = require('../../../catalog/classes.json') as { classes: { id: string }[] };
    const known = new Set(catalog.classes.map((c) => c.id));
    // As classes de documentação (D143) são próprias, fora do Anexo A.
    expect(registry.classIds().filter((id) => !known.has(id) && !id.startsWith('Cad.'))).toEqual([]);
  });
});

describe('designações internas dos conectores (5.6)', () => {
  it('os textos iguais à designação de um conector ficam marcados', () => {
    const def = new Sym(24, 24).line(0, 0, 6, 0).text(3, 3, '1', 5).text(12, 12, 'TON', 4).pin('C1', 'pneumatic', 0, 0, 'w', '1').done();
    const texts = def.layers.flatMap((l) => l.shapes).filter((s) => s.kind === 'text');
    expect(texts.map((t) => (t.kind === 'text' ? `${t.text}:${t.role ?? ''}` : ''))).toEqual(['1:designation', 'TON:']);
  });

  it('os símbolos da biblioteca marcam as designações das vias', () => {
    const reg = standardSymbols();
    const def = reg.create({ classId: 'Pneu.ShutoffValve.CheckValve01', params: {} }) as SymbolDef;
    const roles = def.layers.flatMap((l) => l.shapes).filter((s) => s.kind === 'text' && s.role === 'designation');
    expect(roles.length).toBeGreaterThan(0);
  });
});

describe('designações internas na exibição', () => {
  const draw = (opts: Parameters<typeof drawSymbol>[2]) => {
    const texts: string[] = [];
    const g = new Proxy(
      {},
      {
        get: (_, k) => (k === 'fillText' ? (t: string) => texts.push(t) : k === 'measureText' ? () => ({ width: 1 }) : () => undefined),
        set: () => true,
      },
    ) as unknown as CanvasRenderingContext2D;
    const text = (t: string, role?: 'designation') => ({ kind: 'text' as const, x: 0, y: 0, text: t, size: 4, ...(role ? { role } : {}) });
    const def: SymbolDef = { width: 10, height: 10, layers: [{ id: 'L', shapes: [text('I0', 'designation'), text('13', 'designation'), text('Q0')] }], connectors: [], displays: [], rest: {} };
    drawSymbol(g, def, opts);
    return texts;
  };

  it('renumera só as designações dos conectores e esconde as escolhidas', () => {
    const plus = (t: string) => t.replace(/^([IQ])(\d+)$/, (_, p: string, n: string) => `${p}${Number(n) + 1}`);
    expect(draw({ relabel: plus })).toEqual(['I1', '13', 'Q0']);
    expect(draw({ hideDesignation: (t) => /^\d+$/.test(t) })).toEqual(['I0', 'Q0']);
    expect(draw({ designations: false })).toEqual(['Q0']);
  });
});
