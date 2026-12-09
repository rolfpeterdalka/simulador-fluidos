import { describe, expect, it } from 'vitest';
import { CROSS_REF_SAMPLE, crossRefText, defaultCrossRefs } from '../src/settings/cross-references.ts';
import { folderMap, defaultFolders } from '../src/settings/folders.ts';
import { defaultAppearance, gridUnits } from '../src/settings/appearance.ts';
import { defaultSettings, mergeSettings, resetSettingsPage, type Settings } from '../src/settings/settings.ts';
import { appearancePaint } from '../src/documents/appearance-paint.ts';

describe('páginas das opções da 4.5 (4.8)', () => {
  it('referências cruzadas: componentes com prefixo e sufixo; vazios ficam de fora', () => {
    const s = defaultCrossRefs();
    expect(crossRefText(s, CROSS_REF_SAMPLE)).toBe('/3.4');
    s.c3 = { prefix: ' (', content: 'designation', suffix: ')' };
    expect(crossRefText(s, { pageNumber: '7', designation: '-K2' })).toBe('/7 (-K2)');
  });

  it('pastas por extensão, grade em unidades e gravação das páginas novas', () => {
    const f = { ...defaultFolders(), projects: 'C:\Projetos', circuits: '' };
    expect(folderMap(f)).toEqual({ sfdp: 'C:\Projetos' });
    expect(gridUnits(defaultAppearance())).toBe(6);
    expect(gridUnits({ ...defaultAppearance(), gridWidth: 0.1, gridUnit: 'in' })).toBeCloseTo(10.16);
    const saved = { ...defaultSettings(), texts: { ...defaultSettings().texts, text: { font: 'Verdana', size: 4 } }, projectAppearance: { ...defaultSettings().projectAppearance, lineJumps: true }, crossRefs: { ...defaultCrossRefs(), c2: { prefix: '-', content: 'row', suffix: '' } } };
    const back = mergeSettings(defaultSettings(), JSON.parse(JSON.stringify(saved))) as Settings;
    expect(back.texts.text).toEqual({ font: 'Verdana', size: 4 });
    expect(back.projectAppearance.lineJumps).toBe(true);
    expect(back.crossRefs.c2.content).toBe('row');
    expect(resetSettingsPage(back, 'texts').texts.text.size).toBe(3);
  });

  it('opções de desenho: moldura, numeração das portas e fontes', () => {
    const s = defaultSettings();
    const off = appearancePaint(s);
    expect(off.designationFrames).toBeUndefined();
    expect(off.relabel).toBeUndefined();
    const on = appearancePaint({ ...s, appearance: { ...s.appearance, electricFrame: true, gridStyle: 'lines' }, projectAppearance: { ...s.projectAppearance, digitalFromOne: true } });
    expect(on.designationFrames).toEqual({ fluid: false, electric: true });
    expect(on.gridStyle).toBe('lines');
    const relabel = on.relabel?.({ object: { objectRef: 'Digital.Logo.Logobox' } } as never);
    expect(relabel?.('I0')).toBe('I1');
    expect(relabel?.('Q15')).toBe('Q16');
    expect(relabel?.('L+')).toBe('L+');
    expect(on.relabel?.({ object: { objectRef: 'ET.PLC.GrafcetIO_FS4' } } as never)).toBeUndefined();
    expect(on.connectorFont).toEqual({ font: 'Arial', height: 7 });
  });
});
