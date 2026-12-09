/** Página de teste com componentes de todos os grupos do Anexo A e dados desconhecidos. */
import { allEntries } from '@sf/catalog';
import { createComponent } from '../src/model/component.ts';
import { createPage } from '../src/model/page.ts';
import type { CircuitPage, ComponentObject } from '../src/model/types.ts';
import { el } from '../src/xml/tree.ts';

export const GROUPS = ['Pneu', 'Hyd', 'ET', 'Digital', 'Mech', 'Grafcet', 'Automotive', 'Animations'] as const;

export function firstOfGroup(group: string): string {
  const c = allEntries().find((e) => e.group === group && e.variant === 0);
  if (!c) throw new Error(`grupo vazio: ${group}`);
  return c.id;
}

export function samplePage(): CircuitPage {
  const page = createPage();
  page.rootExtra = [['future-root', 'y']];
  let n = 1;
  for (const g of GROUPS) {
    page.objects.push(createComponent(firstOfGroup(g), { ident: `O${n}`, x1: 24 * n, y1: 48, width: 24, height: 36, layerRef: '1' }));
    n++;
  }
  const supply = createComponent('Pneu.Supply.AirSupply', { ident: 'O20', x1: 6, y1: 6, symbolRef: 'S1' });
  supply.rotation = 90;
  supply.scaleX = -1;
  supply.extra = [['future-attr', 'x']];
  supply.extraChildren = [el('future-child', [['k', 'v']])];
  supply.dki = { designation: { value: '0Z1', auto: true }, description: 'Fonte de ar' };
  supply.userData = [{ name: '~DKISupplier', value: 'Fornecedor' }];
  supply.classificationType = 'ABC-123';
  supply.outputs = [{ ident: 'p', unit: 'bar' }];
  supply.states = [{ ident: 'mode', value: '1' }];
  page.objects.push(supply);
  page.objects.push(
    {
      kind: 'line',
      ident: 'O21',
      objectRef: 'Pneu.Supply.LongLine',
      parameters: [{ ident: 'error_mode', value: '0' }],
      consts: [{ ident: 'L', value: '0.5', unit: 'm' }],
      outputs: [],
      connectors: [],
      states: [],
      userData: [{ name: 'Comprimento', value: '0.5 m', userIdent: 'u1' }],
      extraChildren: [],
      extra: [],
    },
    { kind: 'connect', ident: 'O20.1_O1.1', con1: 'O20.1', con2: 'J1.1', lineRef: 'O21', points: [{ x: 0, y: 0 }, { x: 12, y: 0 }, { x: 12, y: -30 }], tubeList: true, extra: [['future-c', '1']] },
    { kind: 'connect', con1: 'J1.1', con2: 'O1.1', points: [{ x: 0, y: 0 }], extra: [] },
    { kind: 'junction', ident: 'J1', x1: 100, y1: 200, domain: 'pneumatic', extra: [] },
    {
      kind: 'group',
      ident: 'O30',
      x1: 0,
      y1: 0,
      width: 60,
      height: 60,
      children: [{ kind: 'text-box', ident: 'O31', x1: 1, y1: 2, width: 30, height: 6, value: 'Olá', isLink: false, visible: true, content: [{ text: 'Texto & "aspas"' }], extra: [] }],
      extra: [],
    },
    { kind: 'raw', element: el('future-widget', [['ident', 'O40'], ['color', '#FF112233']], [el('detail', [['a', '1']])]) },
  );
  page.failureConfigurations.push({
    title: 'E1',
    intactColor: '#FF90EE90',
    defectColor: '#FFFFFF00',
    repairMode: 'specific-failure',
    displayFalseDiagDuration: 5,
    components: [{ ident: 'O20', failureCase: 4, consts: [{ ident: 'GLeak_err', value: '1', unit: 'l/(min.bar)' }], extra: [], extraChildren: [] }],
    extra: [],
    extraChildren: [],
  });
  page.symbols.push(el('symbol', [['ident', 'S1'], ['width', '24'], ['height', '24']], [el('symbol-layer', [['ident', 'StaticLayer']], [el('line', [['x1', '0'], ['y1', '0'], ['x2', '24']])])]));
  page.sectionExtra['circuit-objects'] = { attrs: [['future-section-attr', '1']], children: [] };
  page.extraSections.push(el('section', [['type', 'future-section']], [el('item', [['v', '1']])]));
  return page;
}

export function component(page: CircuitPage, ident: string): ComponentObject {
  const o = page.objects.find((x) => x.kind === 'component' && x.ident === ident);
  if (!o || o.kind !== 'component') throw new Error(`sem componente ${ident}`);
  return o;
}
