import { commands, type ComponentObject, createComponent, createPage, findObject, nextIdent } from '@sf/document';
import { describe, expect, it } from 'vitest';
import { actuationOf, type ComponentItem, PageEditor, valveEditor } from '../src/index.ts';
import { toScreen } from '../src/viewport.ts';

const VALVE = 'Pneu.DirectionalValve.FivePins';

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

const object = (ed: PageEditor, id: string) => findObject(ed.state.page.objects, id) as ComponentObject;
const item = (ed: PageEditor, id: string) => ed.state.scene.components.get(id) as ComponentItem;
/** Ponto da janela no centro do componente, deslocado `dx` (fração da largura). */
function screenOf(ed: PageEditor, id: string, dx = 0) {
  const b = item(ed, id).bounds;
  return toScreen(ed.state.view, { x: b.x + b.w * (0.5 + dx), y: b.y + b.h / 2 });
}

describe('acionamento em simulação (8.5)', () => {
  it('pela classe: pulsante, com trava, seletor e controles deslizantes', () => {
    const of = (classId: string) => actuationOf(createComponent(classId, { ident: 'O1', x1: 0, y1: 0 }));
    expect(of('ET.Switch.MakeSwitchManualNoDetent')).toEqual({ kind: 'momentary', param: 'actuated' });
    expect(of('ET.Switch.MakeSwitchManualDetent')).toEqual({ kind: 'latching', param: 'actuated' });
    // Automotivos pela faixa de `pos` do Anexo A (D135).
    expect(of('Automotive.Switch.LightSwitch')).toEqual({ kind: 'selector', param: 'pos', positions: 3, first: 0 });
    expect(of('Automotive.Switch.Switch5Positions1_5')).toEqual({ kind: 'selector', param: 'pos', positions: 5 });
    expect(of('Automotive.Switch.WiperSwitch')).toEqual({ kind: 'selector', param: 'pos', positions: 4, first: 1, labels: ['0', 'J', '1', '2'] });
    expect(of('Automotive.Switch.SwitchConfigurable')).toEqual({ kind: 'selector', param: 'pos', positions: 2, first: 1, labels: ['1', '2'] });
    expect(of('Automotive.Animations.Car')).toEqual({ kind: 'sliders', params: ['startEngine', 'driveMode', 'acceleratorPedal', 'brakePedal'] });
    expect(of('Automotive.Sensor.Hallsensor')).toEqual({ kind: 'sliders', params: ['rpm_in', 'phi_in'] });
    expect(of('Animations.ConveyorModule')).toEqual({ kind: 'momentary', param: 'mouseDown' });
    expect(of('ET.Basic.Potentiometer')).toEqual({ kind: 'sliders', params: ['position'] });
    expect(of('ET.Sensor.IndicatorLight')).toBeUndefined();
    expect(of('ET.Switch.CircuitBreakerSimple')).toEqual({ kind: 'momentary', param: 'lever' });
    expect(of('ET.Switch.RCD_4Lines')).toEqual({ kind: 'momentary', param: 'lever' });
    expect(of('ET.Switch.MotorProtectionRelay')).toEqual({ kind: 'momentary', param: 'actuated' });
    expect(of('ET.Switch.SeriesSwitch')).toEqual({ kind: 'selector', param: 'pos', positions: 4 });
    expect(of('Digital.Electric_IO.HEX_switch')).toEqual({ kind: 'selector', param: 'byte', positions: 16, first: 0, labels: [...'0123456789ABCDEF'] });
    expect(of('Pneu.Supply.StartupValve')).toEqual({ kind: 'selector', param: 'posNo', positions: 2 });
    expect(of('Pneu.Vacuum.VacuumSuctionCupFS4')).toEqual({ kind: 'latching', param: 'attached' });
    expect(of('Pneu.DirectionalValveNC.ThreeTwo02')).toEqual({ kind: 'selector', param: 'posNo', positions: 2 });
    expect(of('Pneu.….…_J')).toEqual({ kind: 'selector', param: 'posNoWanted', positions: 2, first: 0, labels: ['Sem pedido', 'Acionar'] });
    expect(of('ET.Switch.RotaryCamSwitch5x')).toEqual({ kind: 'selector', param: 'pos', positions: 3 });
    expect(of('ET.Protection.PlugAndSocket')).toEqual({ kind: 'latching', param: 'pluggedIn' });
    expect(actuationOf(createComponent('ET.Sensor.Stopwatch', { ident: 'O1', x1: 0, y1: 0 }), 'right')).toEqual({ kind: 'momentary', param: 'resetWatchMan' });
    expect(of('ET.Sensor.Stopwatch')).toEqual({ kind: 'momentary', param: 'startOrStopWatchMan' });
    expect(of('ET.Actuator.EngineTestBench')).toEqual({ kind: 'latching', param: 'isOn' });
    expect(of('ET.IO.MultiIO_In')).toEqual({ kind: 'latching', param: 'mode' });
    expect(of('ET.Controller.SoftstarterSupply')).toEqual({ kind: 'latching', param: 'actuated' });
    expect(of('ET.Sensor.PseudoPressureSwitch')).toEqual({ kind: 'sliders', params: ['p_in'] });
    expect(of('Hyd.Proportional.DirectionalValve63WithHandLever')).toEqual({ kind: 'sliders', params: ['xStep'] });
    expect(of('Hyd.PressureValve.PilotValvesJoystick')).toEqual({ kind: 'sliders', params: ['adjustmentLeft', 'adjustmentRight'] });
  });

  it('válvula configurável: o lado clicado escolhe o acionamento manual', () => {
    const ed = editor();
    const v = place(ed, VALVE, 60, 60);
    const base = valveEditor.readValve(VALVE, undefined);
    ed.applyComponentProperties([v], { config: { ...base, left: { manual: 'push' }, right: { manual: 'detent' } } });
    expect(actuationOf(object(ed, v), 'left')).toEqual({ kind: 'momentary', param: 'handL' });
    expect(actuationOf(object(ed, v), 'right')).toEqual({ kind: 'latching', param: 'handR' });
    ed.applyComponentProperties([v], { config: { ...base, left: { solenoid: true }, right: { manual: 'push', spring: true } } });
    // Só o lado direito tem acionamento manual: qualquer clique vale para ele.
    expect(actuationOf(object(ed, v), 'left')).toEqual({ kind: 'momentary', param: 'handR' });
    ed.applyComponentProperties([v], { config: { ...base, left: { solenoid: true }, right: { spring: true } } });
    expect(actuationOf(object(ed, v))).toBeUndefined();
  });

  it('modo de simulação: sem seleção nem edição; o alvo do clique vem do componente', () => {
    const ed = editor();
    const s = place(ed, 'ET.Switch.MakeSwitchManualNoDetent', 100, 100);
    const lamp = place(ed, 'ET.Sensor.IndicatorLight', 300, 100);
    ed.setSelection([s]);
    ed.setSimulating(true);
    expect(ed.simulating).toBe(true);
    expect(ed.state.selection.size).toBe(0);
    const at = screenOf(ed, s);
    expect(ed.simulationTarget(at)).toEqual({ ident: s, actuation: { kind: 'momentary', param: 'actuated' } });
    expect(ed.simulationTarget(screenOf(ed, lamp))).toBeUndefined();
    // O clique não seleciona nem arrasta; o cursor marca o acionável.
    ed.pointerDown({ screen: at, button: 0, shift: false, ctrl: false, alt: false });
    ed.pointerMove({ screen: { x: at.x + 40, y: at.y }, button: 0, shift: false, ctrl: false, alt: false });
    ed.pointerUp({ screen: { x: at.x + 40, y: at.y }, button: 0, shift: false, ctrl: false, alt: false });
    expect(ed.state.selection.size).toBe(0);
    expect(item(ed, s).bounds.x).toBe(100);
    ed.pointerMove({ screen: at, button: 0, shift: false, ctrl: false, alt: false });
    expect(ed.state.cursor).toBe('pointer');
    ed.setSimulating(false);
    ed.pointerDown({ screen: at, button: 0, shift: false, ctrl: false, alt: false });
    ed.pointerUp({ screen: at, button: 0, shift: false, ctrl: false, alt: false });
    expect([...ed.state.selection]).toEqual([s]);
  });
});
