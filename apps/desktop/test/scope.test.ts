import { type ComponentObject, createComponent, createPage } from '@sf/document';
import { PageEditor } from '@sf/editor';
import { ProbeRing } from '@sf/sim';
import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { Store } from '../src/app/store.ts';
import { drawScreen, divisions, formatSI, intensity, sweepOf } from '../src/scope/screen.ts';
import { channelColumns, ScopeController } from '../src/scope/scopes.ts';
import { colorNumber, colorOf, nearestStep, readSettings, type ScopeSettings, settingsRecipe, TIME_STEPS, VOLT_STEPS } from '../src/scope/settings.ts';
import type { SimulationController } from '../src/sim/controller.ts';
import type { SimulationSession } from '../src/sim/session.ts';

const SCOPE = 'ET.Sensor.Oscilloscope';

function scope(ident: string, change: (c: ComponentObject) => void = () => {}): ComponentObject {
  const c = createComponent(SCOPE, { ident, x1: 0, y1: 0 });
  change(c);
  return c;
}

/** Senoide de 1 kHz e 5 V, um ponto a cada 10 µs de 0 a 5 ms; a segunda coluna é o cosseno. */
function sineRing(): ProbeRing {
  const ring = new ProbeRing(['O1.v', 'O2.v']);
  const rows: number[] = [];
  for (let i = 0; i <= 500; i++) {
    const t = i / 100000;
    rows.push(t, 5 * Math.sin(2 * Math.PI * 1000 * t), 5 * Math.cos(2 * Math.PI * 1000 * t));
  }
  ring.append(Float64Array.from(rows), 501, 3);
  return ring;
}

/** Contexto 2D que aceita qualquer chamada. */
const fakeContext = () =>
  new Proxy({} as Record<string | symbol, unknown>, {
    get: (t, k) => (k in t ? t[k] : () => {}),
    set: (t, k, v) => {
      t[k] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;

describe('ajustes do osciloscópio (9.4)', () => {
  it('padrões do Anexo A: tela de 0,1 s, 10 V/div, disparo na subida; cores com o vermelho no byte baixo', () => {
    const s = readSettings(scope('O1'));
    expect(s.timebase).toBe(0.1);
    expect(s.offset).toBe(0);
    expect(s.trigger).toBe(true);
    expect(s.rising).toBe(true);
    expect(s.level).toBe(0);
    expect([s.sum, s.xy, s.xyz]).toEqual([false, false, false]);
    expect(s.channels.map((c) => [c.shown, c.perDiv, c.offset, c.color, c.source])).toEqual([
      [true, 10, 0, '#ffffff', ''],
      [true, 10, 0, '#32cd32', ''],
      [true, 10, 0, '#ffff00', ''],
      [true, 10, 0, '#0000ff', ''],
    ]);
    expect([s.background, s.sumColor, s.xyColor, s.xyzColor]).toEqual(['#000000', '#ff0000', '#ffa500', '#00ffff']);
    expect(colorNumber('#ffa500')).toBe(42495);
    expect(colorOf(colorNumber('#123456'))).toBe('#123456');
  });

  it('gravam de volta só o que mudou, como o diálogo de propriedades', () => {
    const o = scope('O1');
    const before = readSettings(o);
    expect(settingsRecipe(o, before, before)).toBeUndefined();
    const after: ScopeSettings = {
      ...before,
      timebase: 0.002,
      rising: false,
      background: '#102030',
      channels: before.channels.map((c, k) => (k === 1 ? { ...c, source: 'Sc2', perDiv: 0.5, invert: true } : c)),
    };
    const recipe = settingsRecipe(o, before, after);
    expect(recipe).toBeDefined();
    const ed = new PageEditor(produce(createPage(), (d) => void d.objects.push(o)));
    ed.apply('Osciloscópio', recipe as NonNullable<typeof recipe>);
    const saved = ed.state.page.objects.find((x) => 'ident' in x && x.ident === 'O1') as ComponentObject;
    expect(readSettings(saved)).toEqual(after);
    const changed = saved.consts.filter((c) => o.consts.find((x) => x.ident === c.ident)?.value !== c.value);
    expect(changed.map((c) => [c.ident, c.value, c.unit])).toEqual([
      ['range_x', '0.002', 's'],
      ['range_y2', '0.5', 'V'],
    ]);
    expect(saved.parameters.filter((p) => ['CH2', 'trigger_mode', 'invert_ch2', 'color_bg'].includes(p.ident)).map((p) => [p.ident, p.value])).toEqual(
      expect.arrayContaining([
        ['CH2', 'Sc2'],
        ['trigger_mode', 'Falling'],
        ['invert_ch2', 'true'],
        ['color_bg', String(colorNumber('#102030'))],
      ]),
    );
  });

  it('passos 1-2-5 dos botões', () => {
    expect([TIME_STEPS[0], TIME_STEPS.at(-1)]).toEqual([1e-6, 10]);
    expect(TIME_STEPS.slice(0, 4)).toEqual([1e-6, 2e-6, 5e-6, 1e-5]);
    expect([VOLT_STEPS[0], VOLT_STEPS.at(-1)]).toEqual([0.001, 200]);
    expect(TIME_STEPS[nearestStep(TIME_STEPS, 0.1 / 10)]).toBe(0.01);
    expect(VOLT_STEPS[nearestStep(VOLT_STEPS, 3.3)]).toBe(5);
  });
});

describe('tela do osciloscópio (9.4)', () => {
  const base = readSettings(scope('O1'));
  const s = (patch: Partial<ScopeSettings>): ScopeSettings => ({ ...base, timebase: 0.002, level: 2.5, ...patch });

  it('disparo: o cruzamento mais recente com a tela inteira depois dele, à distância da posição horizontal', () => {
    const ring = sineRing();
    const up = sweepOf(ring, 0, s({})) ?? { t0: 0, t1: 0 };
    expect(up.trigger).toBeCloseTo(0.002 + 1 / 12000, 6);
    expect(up.t0).toBe(up.trigger);
    expect(up.t1).toBeCloseTo((up.trigger ?? 0) + 0.002, 12);
    const shifted = sweepOf(ring, 0, s({ offset: 0.0005 }));
    expect(shifted?.trigger).toBeCloseTo(0.003 + 1 / 12000, 6);
    expect(shifted?.t0).toBeCloseTo(0.003 + 1 / 12000 - 0.0005, 6);
    expect(sweepOf(ring, 0, s({ rising: false }))?.trigger).toBeCloseTo(0.002 + 5 / 12000, 6);
    // Sem disparo ou sem cruzamento, rola: os últimos `timebase` segundos.
    expect(sweepOf(ring, 0, s({ trigger: false }))).toEqual({ t0: 0.005 - 0.002, t1: 0.005 });
    expect(sweepOf(ring, 0, s({ level: 7 }))?.trigger).toBeUndefined();
    expect(sweepOf(new ProbeRing(['x']), 0, s({}))).toBeUndefined();
  });

  it('valor em divisões: inverter, acoplamento CA e posição; intensidade do XYZ', () => {
    const c = { ...(base.channels[0] as ScopeSettings['channels'][number]), perDiv: 2, offset: 1 };
    expect(divisions(5, c)).toBe(3);
    expect(divisions(5, { ...c, invert: true })).toBe(-2);
    expect(divisions(5, c, 1)).toBe(2.5);
    expect([intensity(0), intensity(2), intensity(-2), intensity(1)]).toEqual([0.5, 1, 0, 0.75]);
  });

  it('desenha e diz o estado da varredura', () => {
    const ring = sineRing();
    const g = fakeContext();
    expect(drawScreen(g, 400, 320, { settings: s({}), columns: [0, 1] })).toBe('waiting');
    expect(drawScreen(g, 400, 320, { settings: s({}), ring, columns: [0, 1, undefined, undefined] })).toBe('triggered');
    expect(drawScreen(g, 400, 320, { settings: s({ level: 9, sum: true }), ring, columns: [0, 1] })).toBe('searching');
    expect(drawScreen(g, 400, 320, { settings: s({ trigger: false, xy: true, xyz: true }), ring, columns: [0, 1, 0] })).toBe('roll');
  });

  it('números com prefixo SI', () => {
    expect([formatSI(0.0002, 's'), formatSI(2.5, 'V'), formatSI(0, 'V'), formatSI(-0.5, 'V'), formatSI(1e-6, 's'), formatSI(10, 's')]).toEqual([
      '200 µs',
      '2,5 V',
      '0 V',
      '-500 mV',
      '1 µs',
      '10 s',
    ]);
  });
});

describe('painéis abertos (9.4)', () => {
  function setup() {
    const ed = new PageEditor(
      produce(createPage(), (d) => {
        d.objects.push(scope('O1'));
        d.objects.push(
          scope('O2', (c) => {
            c.dki = { ...c.dki, designation: { value: 'Saída' } };
          }),
        );
        d.objects.push(scope('O3'));
      }),
    );
    const probes: (number | undefined)[] = [];
    const session = {
      pages: [ed],
      setProbe: (i: number | undefined) => probes.push(i),
      probeColumn: (_: PageEditor, ident: string) => ({ O1: 0, O2: 1, O3: 2 })[ident],
    } as unknown as SimulationSession;
    const sessions = new Store<ReadonlyMap<PageEditor, SimulationSession>>(new Map([[ed, session]]));
    const scopes = new ScopeController({ sessions } as unknown as SimulationController);
    return { ed, session, sessions, scopes, probes };
  }

  it('a sonda segue o menor passo pedido (base de tempo / 500) e desliga sem painel', () => {
    const { ed, session, scopes, probes } = setup();
    scopes.open(session, ed, 'O1');
    scopes.open(session, ed, 'O3');
    scopes.open(session, ed, 'O1');
    expect(scopes.windows.state.map((w) => w.ident)).toEqual(['O3', 'O1']);
    const [o3, o1] = scopes.windows.state as [NonNullable<(typeof scopes.windows.state)[number]>, NonNullable<(typeof scopes.windows.state)[number]>];
    scopes.update(o3.key, { ...o3.settings, timebase: 0.005 });
    expect(probes).toEqual([0.1 / 500, 0.1 / 500, 0.005 / 500]);
    scopes.close(o3.key);
    expect(probes.at(-1)).toBe(0.1 / 500);
    const o3saved = ed.state.page.objects.find((o) => 'ident' in o && o.ident === 'O3') as ComponentObject;
    expect(o3saved.consts.find((c) => c.ident === 'range_x')?.value).toBe('0.005');
    expect(ed.history.undoLabel).toBe('Osciloscópio');
    scopes.close(o1.key);
    expect(probes.at(-1)).toBeUndefined();
  });

  it('canais 2 a 4 pela identificação (ou ident) de outro osciloscópio, sem diferenciar maiúsculas', () => {
    const { ed, session } = setup();
    const settings = readSettings(scope('O1'));
    const channels = settings.channels.map((c, k) => ({ ...c, source: ['', 'saída', 'o3', 'X9'][k] as string }));
    expect(channelColumns(session, { editor: ed, ident: 'O1', settings: { ...settings, channels } })).toEqual([0, 1, 2, undefined]);
  });

  it('a simulação que termina fecha os painéis dela', () => {
    const { ed, session, sessions, scopes, probes } = setup();
    scopes.open(session, ed, 'O2');
    sessions.set(new Map());
    expect(scopes.windows.state).toEqual([]);
    expect(probes.at(-1)).toBeUndefined();
  });
});
