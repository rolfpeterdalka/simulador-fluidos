import { describe, expect, it } from 'vitest';
import {
  allowsIntact,
  createPage,
  cssColor,
  emptyConfiguration,
  initialFailureChoice,
  loadPage,
  pageToXml,
  repairModeOf,
  resultSeconds,
  rgbOf,
  suppressesLineAnimation,
  uniqueTitle,
} from '../src/index.ts';

describe('configurações de falha (11.2, 19.3)', () => {
  it('gravam e leem as opções da seção e os atributos do formato próprio', () => {
    const page = createPage();
    page.failureSettings = { locked: true, allowIntact: false, defaultConfiguration: 'E1', passwordHash: 'ab12', showList: true };
    page.failureConfigurations.push({
      ...emptyConfiguration('E1'),
      description: 'Cilindro não avança',
      comment: 'só para o professor',
      suppressLineAnimation: false,
      listUnnamed: true,
      repairMode: 'replace-component',
      displayFalseDiagDuration: -1,
      components: [{ ident: 'O3', failureCase: 4, consts: [{ ident: 'Fv_err', value: '100000', unit: 'N.s/m', extra: [] }], extra: [], extraChildren: [] }],
    });
    const xml = pageToXml(page);
    expect(xml).toContain('locked="true"');
    expect(xml).toContain('password-hash="ab12"');
    const back = loadPage(xml).page;
    expect(back.failureSettings).toEqual(page.failureSettings);
    const f = back.failureConfigurations[0];
    expect(f).toMatchObject({ title: 'E1', description: 'Cilindro não avança', comment: 'só para o professor', suppressLineAnimation: false, listUnnamed: true });
    expect(repairModeOf(f!)).toBe('replace-component');
    expect(resultSeconds(f!)).toBe(-1);
    expect(f?.components[0]).toMatchObject({ ident: 'O3', failureCase: 4, consts: [{ ident: 'Fv_err', value: '100000', unit: 'N.s/m' }] });
  });

  it('lê o exemplo do formato e guarda atributos desconhecidos da seção', () => {
    const xml = pageToXml(createPage()).replace(
      '<section type="failure-models"/>',
      '<section type="failure-models" foo="1"><failure-configuration title="E1" intact-col="#FF90EE90" defect-col="#FFFFFF00" repair-mode="specific-failure" display-false-diag-duration="5"><component-failure ident="O15146" failure-case="4"><const ident="GLeak_err" value="1" unit="l/(min.bar)"/></component-failure></failure-configuration></section>',
    );
    expect(xml).toContain('foo="1"');
    const page = loadPage(xml).page;
    const f = page.failureConfigurations[0]!;
    expect(page.failureSettings).toBeUndefined();
    expect(suppressesLineAnimation(f)).toBe(true);
    expect(resultSeconds(f)).toBe(5);
    expect(cssColor(f.intactColor, 'x')).toBe('rgba(144, 238, 144, 1)');
    expect(rgbOf(f.defectColor, '#000000')).toBe('#ffff00');
    expect(pageToXml(page)).toContain('foo="1"');
  });

  it('escolhe a configuração inicial e títulos livres', () => {
    const page = createPage();
    expect(initialFailureChoice(page)).toBe('');
    expect(allowsIntact(page)).toBe(true);
    page.failureConfigurations.push(emptyConfiguration('E1'), emptyConfiguration('E2'));
    expect(initialFailureChoice(page)).toBe('E1');
    expect(allowsIntact(page)).toBe(false);
    page.failureSettings = { allowIntact: true };
    expect(initialFailureChoice(page)).toBe('');
    page.failureSettings = { defaultConfiguration: 'E2' };
    expect(initialFailureChoice(page)).toBe('E2');
    expect(uniqueTitle(page.failureConfigurations, 'E1')).toBe('E1 2');
  });
});
