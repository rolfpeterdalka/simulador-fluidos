import { commands, createComponent, createPage, loadPage, nextIdent, pageToXml } from '@sf/document';
import { describe, expect, it } from 'vitest';
import {
  componentQuantities,
  DEFAULT_QUANTITIES,
  type FrameReader,
  formatQuantity,
  nextMode,
  outputQuantity,
  PageEditor,
  QUANTITY_DEF,
  type QuantityKey,
  quantityLabels,
  type QuantitySettings,
} from '../src/index.ts';

const def = (k: QuantityKey) => QUANTITY_DEF.get(k) as NonNullable<ReturnType<typeof QUANTITY_DEF.get>>;
const with_ = (patch: Partial<Record<QuantityKey, Partial<QuantitySettings[QuantityKey]>>>): QuantitySettings => {
  const out = { ...DEFAULT_QUANTITIES } as Record<QuantityKey, QuantitySettings[QuantityKey]>;
  for (const [k, v] of Object.entries(patch) as [QuantityKey, Partial<QuantitySettings[QuantityKey]>][]) out[k] = { ...out[k], ...v };
  return out;
};

describe('valores de grandezas (8.7)', () => {
  it('formata na unidade escolhida, com "> 0" e "< 0" para valores pequenos que não são ruído', () => {
    const p = DEFAULT_QUANTITIES.pressure;
    expect(formatQuantity(6e5, def('pressure'), p)).toBe('6,00 bar');
    expect(formatQuantity(6e5, def('pressure'), { ...p, showUnit: false })).toBe('6,00');
    expect(formatQuantity(200, def('pressure'), p)).toBe('> 0 bar');
    expect(formatQuantity(-200, def('pressure'), p)).toBe('< 0 bar');
    expect(formatQuantity(0.3, def('pressure'), p)).toBe('0,00 bar');
    // Vazão pneumática em kg/s; 1 l/min (normal) = 2,155e-5 kg/s.
    expect(formatQuantity(2.1549402e-5, def('flow'), DEFAULT_QUANTITIES.flow, 'pneumatic')).toBe('1,0 l/min');
    expect(formatQuantity(-1e-4 / 60, def('flow'), DEFAULT_QUANTITIES.flow, 'hydraulic')).toBe('-0,1 l/min');
    expect(formatQuantity(0.7, def('digital'), DEFAULT_QUANTITIES.digital)).toBe('1');
    expect(formatQuantity(2.4e-11, def('current'), DEFAULT_QUANTITIES.current)).toBe('0,000 A');
  });

  it('a tecla alterna nenhum, individual e todos', () => {
    expect([nextMode('none'), nextMode('individual'), nextMode('all')]).toEqual(['individual', 'all', 'none']);
  });

  it('grandezas do componente pelas unidades das saídas da classe', () => {
    expect(outputQuantity({ unit: 'm/s' }, 'none')).toBe('velocity');
    expect(outputQuantity({ unit: '1/min' }, 'none')).toBe('rotation');
    expect(outputQuantity({ unit: 'mm' }, 'none')).toBeUndefined();
    expect(componentQuantities('Pneu.Actuator.CYL_CONF')).toEqual([
      { key: 'velocity', output: 'v' },
      { key: 'acceleration', output: 'a' },
      { key: 'force', output: 'F' },
    ]);
  });

  it('valores junto aos conectores: todos, ou só os marcados no conector', () => {
    const ed = new PageEditor(createPage());
    const r = nextIdent(ed.state.page.objects, 'O');
    ed.apply('Inserir', (p) => commands.addObject(p, createComponent('ET.Basic.Resistor', { ident: r, x1: 100, y1: 100 })));
    const read: FrameReader = {
      values: () => undefined,
      port: (_, c) => (c === 'p' ? { effort: 24, flow: 0.1 } : { effort: 0, flow: -0.1 }),
      pAtm: 1e5,
    };
    const all = quantityLabels(ed.state.scene, with_({ voltage: { mode: 'all' } }), read);
    expect(all.map((l) => l.text).sort()).toEqual(['0,00 V', '24,00 V']);
    expect(quantityLabels(ed.state.scene, with_({ current: { mode: 'individual' } }), read)).toEqual([]);
    ed.applyConnectorProperties(r, 'p', { showValues: ['current'] });
    const one = quantityLabels(ed.state.scene, with_({ current: { mode: 'individual' }, voltage: { mode: 'all' } }), read);
    expect(one.filter((l) => l.key === 'current').map((l) => l.text)).toEqual(['0,100 A']);
    // A corrente vem depois da tensão no mesmo conector: segunda linha da pilha.
    expect(one.find((l) => l.key === 'current')?.row).toBe(1);
  });

  it('as grandezas marcadas no conector vão para o arquivo e voltam', () => {
    const ed = new PageEditor(createPage());
    ed.apply('Inserir', (p) => commands.addObject(p, createComponent('ET.Basic.Resistor', { ident: 'O1', x1: 100, y1: 100 })));
    ed.applyConnectorProperties('O1', 'n', { showValues: ['voltage', 'current'] });
    const xml = pageToXml(ed.state.page);
    expect(xml).toContain('show-values="voltage current"');
    const back = loadPage(xml).page.objects.find((o) => o.kind === 'component');
    expect(back?.kind === 'component' && back.connectors.find((c) => c.ident === 'n')?.showValues).toEqual(['voltage', 'current']);
  });
});
