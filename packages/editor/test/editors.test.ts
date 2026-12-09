import { commands, type ComponentObject, type ConnectObject, createComponent, createPage, findObject, nextIdent } from '@sf/document';
import { describe, expect, it } from 'vitest';
import { type ComponentItem, cylinderEditor, editorConfigOf, PageEditor, parameterFields, valveEditor } from '../src/index.ts';

const VALVE = 'Pneu.DirectionalValve.FivePins';
const CYLINDER = 'Pneu.Actuator.CYL_CONF';
const FILTER = 'Pneu.Supply.AirFilter'; // A (0, 12) oeste, B (36, 12) leste

function editor(): PageEditor {
  const ed = new PageEditor(createPage());
  ed.setView({ zoom: 1, x: 0, y: 0 });
  return ed;
}

function place(ed: PageEditor, classId: string, x1: number, y1: number): string {
  const ident = nextIdent(ed.state.page.objects, 'O');
  ed.apply('Inserir', (p) => commands.addObject(p, createComponent(classId, { ident, x1, y1 })));
  return ident;
}

const item = (ed: PageEditor, id: string) => ed.state.scene.components.get(id) as ComponentItem;
const object = (ed: PageEditor, id: string) => findObject(ed.state.page.objects, id) as ComponentObject;
const pins = (ed: PageEditor, id: string) => item(ed, id).connectors.filter((c) => c.wired).map((c) => c.name);
const connects = (ed: PageEditor) => ed.state.page.objects.filter((o): o is ConnectObject => o.kind === 'connect');

describe('editor de válvula (5.7)', () => {
  it('corpos prontos com as designações das vias', () => {
    const bodies = valveEditor.valveBodies('pneumatic', 5);
    expect(bodies[0]?.label).toBe('1→2, 4→5');
    expect(bodies.map((b) => b.label)).toContain('Todas bloqueadas');
    expect(valveEditor.valveBodies('hydraulic', 4)[0]?.label).toBe('P→A, B→T');
    expect(valveEditor.bodyKey([['C2', 'C3'], ['C1', 'C4']])).toBe(valveEditor.bodyKey([['C1', 'C4'], ['C2', 'C3']]));
    for (let n = 2; n <= 8; n++) for (const b of valveEditor.valveBodies('hydraulic', n)) expect(b.pairs.flat().every((c) => Number(c.slice(1)) <= n)).toBe(true);
  });

  it('acionamentos manuais, limpeza e problemas', () => {
    const side = valveEditor.withManual({ spring: true }, 'pedal');
    expect(side).toEqual({ spring: true, manual: 'push', manualStyle: 'pedal' });
    expect(valveEditor.manualOf(side)).toBe('pedal');
    expect(valveEditor.manualOf(valveEditor.withManual(side, ''))).toBe('');
    const cfg = { boxes: [[['C1', 'C2']], [['C2', 'C3']]] as [string, string][][], left: { solenoid: true, manual: undefined }, right: { spring: true }, posNoInit: 1 };
    expect(valveEditor.normalizeValve(cfg)).toEqual({ boxes: cfg.boxes, left: { solenoid: true }, right: { spring: true } });
    expect(valveEditor.restPosition(cfg)).toBe(2);
    expect(valveEditor.valveIssues('pneumatic', 3, { boxes: [[]] }).error).toBeDefined();
    expect(valveEditor.valveIssues('hydraulic', 4, { ...cfg, left: { pilot: 'airSpringInternal' } }).error).toBeDefined();
    expect(valveEditor.valveIssues('pneumatic', 2, { ...cfg, left: { pilot: 'external' } }).error).toBeDefined();
    expect(valveEditor.valveIssues('pneumatic', 3, { boxes: cfg.boxes }).warnings).toHaveLength(1);
    expect(valveEditor.pilotOptions('hydraulic', 2).map((o) => o.value)).toEqual(['', 'internal']);
  });

  it('apalpador e escape do piloto', () => {
    const plunger = valveEditor.withMechanical({ solenoid: true }, 'plunger');
    expect(plunger).toEqual({ solenoid: true, mechanical: 'both', mechanicalStyle: 'plunger' });
    expect(valveEditor.mechanicalOf(plunger)).toBe('plunger');
    expect(valveEditor.withMechanical(plunger, 'forward')).toEqual({ solenoid: true, mechanical: 'forward' });
    const boxes = [[['C1', 'C2']], [['C2', 'C3']]] as [string, string][][];
    // Sem servocomando o escape some; com ele, o canalizado cria o conector.
    expect(valveEditor.normalizeValve({ boxes, left: { solenoid: true, pilotExhaust: 'ducted' } }).left).toEqual({ solenoid: true });
    const ed = editor();
    const v = place(ed, VALVE, 60, 60);
    ed.applyComponentProperties([v], { config: { boxes: [[['C1', 'C4'], ['C2', 'C3']], [['C1', 'C2'], ['C4', 'C5']]], left: { solenoid: true, pilot: 'internal', pilotExhaust: 'ducted' }, right: { spring: true } } });
    expect(pins(ed, v)).toContain('PLX');
  });

  it('a configuração muda o símbolo, o tamanho e exclui linhas de conectores que somem', () => {
    const ed = editor();
    const v = place(ed, VALVE, 60, 60);
    const f = place(ed, FILTER, 300, 60);
    const before = valveEditor.readValve(VALVE, editorConfigOf(object(ed, v)));
    expect(pins(ed, v)).toEqual(['C1', 'C2', 'C3', 'C4', 'C5']);
    const piloted = { ...before, left: { pneumatic: true } };
    ed.applyComponentProperties([v], { config: piloted });
    expect(editorConfigOf(object(ed, v))).toEqual(piloted);
    expect(pins(ed, v)).toContain('PL');
    expect(object(ed, v).width).toBe(item(ed, v).bounds.w);
    ed.apply('Ligar', (p) => commands.addConnect(p, `${v}.PL`, `${f}.A`));
    ed.apply('Ligar', (p) => commands.addConnect(p, `${v}.C2`, `${f}.B`));
    expect(connects(ed)).toHaveLength(2);
    ed.applyComponentProperties([v], { config: { ...before, left: { solenoid: true, manual: 'push' } } });
    expect(pins(ed, v)).not.toContain('PL');
    expect(connects(ed).map((c) => c.con1)).toEqual([`${v}.C2`]);
    ed.undo();
    expect(connects(ed)).toHaveLength(2);
  });
});

describe('editor de cilindro (5.7)', () => {
  it('lê e grava a montagem pelos parâmetros booleanos', () => {
    const ed = editor();
    const c = place(ed, CYLINDER, 60, 60);
    expect(cylinderEditor.readCylinder(object(ed, c))).toEqual({ action: 'double', spring: 'none', rod: 'right', coupling: 'carriage', damping: 'none', adjustable: false, magnet: false, drawn: 0 });
    expect(cylinderEditor.cylinderIssue({ ...cylinderEditor.readCylinder(object(ed, c)), action: 'single' })).toBeDefined();
    expect(parameterFields([object(ed, c)]).some((f) => f.ident === 'rod_left' || f.ident === 'connector_left')).toBe(false);
  });

  it('simples ação com mola exclui a linha da via que some; posição e ímã só no desenho', () => {
    const ed = editor();
    const c = place(ed, CYLINDER, 60, 60);
    const f = place(ed, FILTER, 60, 200);
    ed.apply('Ligar', (p) => commands.addConnect(p, `${c}.B`, `${f}.B`));
    const setup = { ...cylinderEditor.readCylinder(object(ed, c)), action: 'single' as const, spring: 'right' as const, rod: 'through' as const, damping: 'both' as const, adjustable: true, magnet: true, drawn: 0.5 };
    const { params, config } = cylinderEditor.cylinderWrite(setup);
    ed.applyComponentProperties([c], { params, config });
    expect(pins(ed, c)).toEqual(['M', 'A']);
    expect(connects(ed)).toHaveLength(0);
    expect(cylinderEditor.readCylinder(object(ed, c))).toEqual(setup);
    expect(item(ed, c).symbol.rest.PIC_x).toBe(0.5);
    expect(object(ed, c).width).toBe(item(ed, c).bounds.w);
  });

  it('haste só à esquerda e sem haste com acoplamento magnético', () => {
    const ed = editor();
    const c = place(ed, CYLINDER, 60, 60);
    const base = cylinderEditor.readCylinder(object(ed, c));
    for (const setup of [{ ...base, rod: 'left' as const }, { ...base, rod: 'none' as const, coupling: 'magnetic' as const }]) {
      const { params, config } = cylinderEditor.cylinderWrite(setup);
      ed.applyComponentProperties([c], { params, config });
      expect(cylinderEditor.readCylinder(object(ed, c))).toEqual(setup);
    }
    // O acoplamento só vale sem haste.
    const { config } = cylinderEditor.cylinderWrite({ ...base, rod: 'right', coupling: 'magnetic' });
    expect(config.rodless).toBeUndefined();
  });
});
